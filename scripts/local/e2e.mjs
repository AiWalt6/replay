import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../..',import.meta.url)));
const base='http://127.0.0.1:5173',cookie='__sites_local_auth=1';
const real=process.argv.includes('--open-models');
const checks=[];
async function api(url,body,expected=200,headers={}){
 const response=await fetch(base+url,{method:body===undefined?'GET':'POST',
  headers:{cookie,origin:base,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
  ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});
 const text=await response.text();
 assert.equal(response.status,expected,text);
 if(!response.headers.get('content-type')?.includes('application/json')){
  assert.notEqual(expected,200,'Successful API responses must be JSON');
  return text;
 }
 return JSON.parse(text);
}
const status=await api('/__local/rehearsal');
assert.equal(status.fixture,!real,'Wrong local analysis mode for this test');
assert.equal(status.chainError,null);
await api('/__local/rehearsal',undefined,401,{cookie:''});
await api('/__local/rehearsal',{action:'plan',productionId:crypto.randomUUID(),name:'Denied'},403,{origin:'https://untrusted.invalid'});
checks.push('local authentication and same-origin enforcement');
const plan=await api('/__local/rehearsal',{action:'plan',productionId:crypto.randomUUID(),name:'[E2E FIXTURE] Private podcast'});
assert.equal(plan.approval.status,'pending');
const decision=await api('/__local/rehearsal',{action:'decide',id:plan.approval.id,approve:true});
assert.equal(decision.approval.result.ok,true);
assert.equal(decision.approval.result.data.contract.publishing,false);
await api('/__local/rehearsal',{action:'decide',id:plan.approval.id,approve:true},409);
checks.push('existing Q exact-argument approval and duplicate refusal');
await mkdir('.qa/local',{recursive:true});
const temporary=await mkdtemp('.qa/local/e2e-');
try{
 const source=path.resolve(temporary,'source.mp4');
 const audio=path.resolve(temporary,'narration.aiff');
 if(real)execFileSync('say',['-v','Samantha','-r','150','-o',audio,'Welcome to our greenhouse report. On Monday we discovered the tomato plants were wilting, even though the soil looked wet. The sensor was sitting under a leaking pipe. Moving the sensor to the roots fixed the measurements. Our second experiment compared two watering schedules. Watering early in the morning saved thirty percent more water without reducing the harvest. For the next trial we will repeat the experiment for a month.']);
 execFileSync('ffmpeg',['-y','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=12'+(real?'':':duration=12'),
  ...(real?['-i',audio]:['-f','lavfi','-i','sine=frequency=440:duration=12']),'-c:v','libx264','-c:a','aac','-shortest',source]);
 const form=new FormData();form.append('file',new File([await readFile(source)],real?'Greenhouse - narrated model test.mp4':'[E2E FIXTURE] podcast.mp4',{type:'video/mp4'}));
 const uploaded=await fetch(base+'/api/media',{method:'POST',headers:{cookie,origin:base},body:form});
 assert.equal(uploaded.status,201);const media=await uploaded.json();
 checks.push('real FFmpeg source uploaded through authenticated media API to local R2');
 const analysis=await api('/__local/rehearsal',{action:'analyze',mediaId:media.id});
 const approved=await api('/__local/rehearsal',{action:'decide',id:analysis.approval.id,approve:true});
 assert.equal(approved.approval.result.ok,true,JSON.stringify(approved));
 const analysisId=approved.approval.result.data.id;
 async function wait(id){
  const until=Date.now()+120000;
  while(Date.now()<until){
   const {jobs}=await api('/api/media-jobs'),job=jobs.find(row=>row.id===id);
   assert.ok(job,'Job must be present in current history');
   if(job.state==='completed')return job;
   assert.ok(['queued','running'].includes(job.state),JSON.stringify(job));
   await new Promise(resolve=>setTimeout(resolve,750));
  }
  throw Error('Timed out waiting for local media worker '+id);
 }
 await wait(analysisId);
 const review=await api('/api/highlights?id='+analysisId);
 if(real){
  assert.match(review.data.model,/Qwen/);
  const words=review.data.cues.map(c=>c.text).join(' ');
  assert.match(words,/sensor/i);assert.match(words,/water/i);
  assert.ok(review.data.highlights.length>0,'Expected at least one usable suggestion on the narrated sample');
  assert.ok(review.data.highlights.every((h,i,a)=>h.start>=0&&h.end>h.start&&h.end<=review.data.duration+.05&&h.reason&&(!i||a[i-1].score>=h.score)));
  checks.push('Whisper recognizes narration keywords; Qwen returns scored, bounded and explained suggestions');
 }else{
 assert.equal(review.data.highlights.length,5);
 assert.ok(review.data.cues.every(c=>c.text.includes('SYNTHETIC TRANSCRIPT')));
 assert.ok(review.data.highlights.every(h=>h.title.includes('FIXTURE')&&h.end<=review.data.duration));
 checks.push('approved durable analysis job, real audio extraction, five bounded synthetic candidates and saved transcript evidence');
 }
 const edited=review.data.highlights.map((h,i)=>i===0?{...h,title:real?h.title+' (test cut)':'[E2E FIXTURE] Reviewed moment'}:h);
 const saved=await api('/api/highlights',{action:'save',id:analysisId,revision:review.revision,highlights:edited});
 await api('/api/highlights',{action:'save',id:analysisId,revision:review.revision,highlights:edited},409);
 const render={action:'render',id:analysisId,revision:saved.revision,highlightId:edited[0].id,vertical:true,fit:'contain',burn:true};
 const rendered=await api('/api/highlights',render);
 assert.equal((await api('/api/highlights',render)).id,rendered.id);
 const exportJob=await wait(rendered.id);
 const clipResponse=await fetch(base+'/api/media?id='+exportJob.output,{headers:{cookie}});
 assert.ok([200,206].includes(clipResponse.status));
 const bytes=new Uint8Array(await clipResponse.arrayBuffer());
 if(clipResponse.status===206)assert.equal(clipResponse.headers.get('content-range'),`bytes 0-${bytes.length-1}/${bytes.length}`,'Download must include the complete clip');
 const clip=path.resolve(real?'.qa/local/model-portrait.mp4':'.qa/local/e2e-portrait.mp4');await writeFile(clip,bytes);
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',clip],{encoding:'utf8'}));
 const video=probe.streams.find(stream=>stream.codec_type==='video');
 assert.equal(video.width,720);assert.equal(video.height,1280);
 assert.ok(probe.streams.some(stream=>stream.codec_type==='audio'));
 const duration=Number(probe.format.duration),expected=edited[0].end-edited[0].start;
 assert.ok(Math.abs(duration-expected)<.3,`Clip duration ${duration}, expected ${expected}`);
 checks.push('editorial revision conflict, idempotent export, actual captioned portrait H.264/AAC clip with verified duration/dimensions');
 const audit=await api('/__local/rehearsal');assert.equal(audit.chainError,null);
 assert.ok(audit.entries.some(entry=>entry.type==='approval.executed'&&entry.detail?.approvalId===analysis.approval.id&&entry.detail.ok));
 checks.push('persisted Q approval execution evidence and retained hash-chain verification');
 const report={at:new Date().toISOString(),mode:real?'LOCAL OPEN MODELS':'LOCAL FIXTURE - no real model or speech inference',checks,
  source:{mediaId:media.id,seconds:review.data.duration,origin:real?'Locally synthesized narration over a test pattern, not microphone capture':'FFmpeg test pattern and sine audio, not camera capture'},
  analysis:{jobId:analysisId,candidates:review.data.highlights.length,transcript:real?review.data.cues:'synthetic, not recognized speech',...(real?{suggestions:review.data.highlights}:{}),reviewUrl:base+'/app/clips?media='+media.id+'&highlights='+analysisId},
  export:{jobId:rendered.id,mediaId:exportJob.output,file:clip,seconds:duration,width:video.width,height:video.height,audio:true},
  model:real?{speech:'Whisper base.en',ranking:review.data.model}:{inferenceCalls:0,tokens:0},audienceMetrics:null,
  limitations:['Script approves test actions automatically. Human editorial acceptance is not tested by this script.',
   'Not a live broadcast, model-quality evaluation, 45-minute run or 72-hour professional acceptance test.']};
 await writeFile(real?'.qa/local/model-report.json':'.qa/local/e2e-report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}finally{await rm(temporary,{recursive:true})}
