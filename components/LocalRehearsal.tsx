'use client';
import './LocalRehearsal.css';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {compileShowContract,showContractSchema} from '../lib/show-contract';
import type {Production} from '../lib/production';
import {z} from 'zod';

const approvalSchema=z.object({id:z.string(),tool:z.string(),args:z.object({contract:z.string().optional(),mediaId:z.string().optional()}),
 expiresAt:z.number(),result:z.object({ok:z.boolean(),error:z.string().optional(),data:z.object({contract:showContractSchema.optional(),id:z.string().optional()}).optional()}).optional()});
type Approval=z.infer<typeof approvalSchema>;
const responseSchema=z.object({approval:approvalSchema.optional(),rejected:z.boolean().optional()});
const mediaSchema=z.object({id:z.string(),title:z.string(),data:z.object({type:z.string().optional()})});
const jobSchema=z.object({id:z.string(),state:z.string(),error:z.string().optional()});
type Media=z.infer<typeof mediaSchema>;
type Job=z.infer<typeof jobSchema>;
async function request<T>(schema:z.ZodType<T>,url:string,body?:unknown):Promise<T>{
 const response=await fetch(url,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Error(z.object({error:z.string()}).parse(data).error);
 return schema.parse(data);
}
const call=(body:unknown)=>request(responseSchema,'/__local/rehearsal',body);
export default function LocalRehearsal({production,locked,apply}:{production:Production;locked:boolean;apply:(value:Production)=>void}){
 const [approval,setApproval]=useState<Approval|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [media,setMedia]=useState<Media[]>([]),[mediaId,setMediaId]=useState(''),[job,setJob]=useState<Job|null>(null);
 const [analyzedMedia,setAnalyzedMedia]=useState('');
 const [report,setReport]=useState<{duration:number;count:number}|null>(null);
 const snapshot=useRef<Production|null>(null);
 const current=useRef(production),block=useRef(locked);
 useLayoutEffect(()=>{current.current=production;block.current=locked},[production,locked]);
 async function propose(action:'plan'|'analyze'){
  setBusy(true);setMessage('');setApproval(null);
  snapshot.current=production;
  try{
   const data=await call({action,...(action==='plan'?{productionId:production.id,name:production.name}:{mediaId})});
   if(!data.approval)throw Error('Q returned no approval proposal.');
   setApproval(data.approval);
  }catch(error){setMessage((error as Error).message)}finally{setBusy(false)}
 }
 async function decide(approve:boolean){
  if(!approval)return;
  setBusy(true);setMessage('');
  try{
   if(approve&&approval.tool==='studio_prepare_rehearsal'&&(block.current||snapshot.current!==current.current))
    throw Error('Studio changed or is locked. Generate a fresh plan before approving.');
   const data=await call({action:'decide',id:approval.id,approve});
   setApproval(null);
   if(!approve){setMessage('Proposal rejected. Nothing was applied.');return}
   const result=data.approval?.result;
   if(!result?.ok)throw Error(result?.error||'The approved action did not complete.');
   if(result.data?.contract){
    if(block.current||snapshot.current!==current.current)throw Error('Studio changed during approval. Draft was not applied; prepare a new plan.');
    apply(compileShowContract(result.data.contract,current.current));
    setMessage('Approved draft added: three scenes and dual output. Program is unchanged. Enable devices, run preflight and record manually. No guests were invited.');
   }else if(result.data?.id){setAnalyzedMedia(approval.args.mediaId||'');setJob({id:result.data.id,state:'queued'});setReport(null);setMessage(__REPLAY_LOCAL_OPEN_MODELS__?'Private local model analysis queued. Review suggested cuts before export.':'Private analysis queued. Speech and highlight responses are SYNTHETIC, not an assessment of your recording.')}
   else throw Error('The action returned no supported result.');
  }catch(error){setMessage((error as Error).message)}finally{setBusy(false)}
 }
 async function refreshMedia(){
  try{
   const data=await request(z.object({records:z.array(mediaSchema)}),'/api/records?kind=media&paged=1');
   setMedia(data.records.filter(row=>row.data.type?.startsWith('video/')));
  }catch(error){setMessage((error as Error).message)}
 }
 const jobId=job?.id,jobState=job?.state;
 useEffect(()=>{
  if(!jobId||!jobState||!['queued','running'].includes(jobState))return;
  let live=true;
  async function poll(){
   try{
    const data=await request(z.object({jobs:z.array(jobSchema)}),'/api/media-jobs');
    const latest=data.jobs.find(row=>row.id===jobId);
    if(!latest)throw Error('Job is outside the current history page. Check Background processing in Media Library.');
    if(!live)return;
    if(latest.state==='completed'){
     const result=await request(z.object({data:z.object({duration:z.number().finite().positive(),highlights:z.array(z.unknown())})}),'/api/highlights?id='+encodeURIComponent(latest.id));
     if(live)setReport({duration:result.data.duration,count:result.data.highlights.length});
    }
    if(live)setJob(latest);
   }catch(error){if(live)setMessage((error as Error).message)}
  }
  const timer=setInterval(poll,2000);void poll();return()=>{live=false;clearInterval(timer)};
 },[jobId,jobState]);
 const contract=approval?.args.contract?showContractSchema.parse(JSON.parse(approval.args.contract)):null;
 return <details className="local-rehearsal" data-testid="local-rehearsal">
  <summary><strong>{__REPLAY_LOCAL_OPEN_MODELS__?'LOCAL MODEL MODE - Q private rehearsal':'LOCAL FIXTURE MODE - Q private rehearsal'}</strong></summary>
  <p>{__REPLAY_LOCAL_OPEN_MODELS__?'Use an English spoken recording. Whisper recognizes speech when no saved subtitles exist; Qwen suggests ranked moments. Both run locally. The podcast plan is still a fixed fixture.':'Real Studio controls, local storage and FFmpeg. Q planning, speech and highlight ranking below are synthetic fixtures, not AI inference. No provider credentials or publishing destinations are configured.'}</p>
  <p>Approvals use the existing Q policy engine. Pending approvals reset on server restart; hash-chained audit evidence persists locally.</p>
  <button className="smallbutton" disabled={locked||busy||!!approval} onClick={()=>propose('plan')}>Prepare 45-minute podcast fixture</button>
  {contract&&<div><h3>Proposed Show Contract v1</h3><p>{contract.name} · {contract.minutes} minutes · landscape + portrait · current branding · private manual recording.</p><p>Append three scenes, preserve the current program. Guest consent/invites, camera/mic access and recording require manual controls. Five synthetic highlight candidates are a pipeline test, not a quality claim.</p></div>}
  {approval&&<div role="group" aria-label="Approve local rehearsal action"><p>Approval required: <code>{approval.tool}</code>{approval.args.mediaId&&<> · source {approval.args.mediaId}</>} · expires {new Date(approval.expiresAt).toLocaleTimeString()}</p><button className="smallbutton" disabled={busy||locked} onClick={()=>decide(true)}>Approve exact action</button><button className="smallbutton" disabled={busy} onClick={()=>decide(false)}>Reject</button></div>}
  <hr/><p>Record a short private take with the existing Studio controls and save it to the library. Then refresh this list.</p>
  <button className="smallbutton" disabled={busy} onClick={refreshMedia}>Refresh private recordings</button>
  <label>Recording to analyze<select aria-label="Rehearsal recording" value={mediaId} onChange={event=>setMediaId(event.target.value)}><option value="">Choose a saved video</option>{media.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
  <button className="smallbutton" disabled={!mediaId||busy||!!approval} onClick={()=>propose('analyze')}>{__REPLAY_LOCAL_OPEN_MODELS__?'Propose local model analysis':'Propose fixture analysis'}</button>
  {job&&<p role="status">Analysis: {job.state}{job.error?' - '+job.error:''}</p>}
  {report&&<div><p>Verified source duration: {report.duration.toFixed(2)} seconds. {__REPLAY_LOCAL_OPEN_MODELS__?`Model suggestions: ${report.count}. Scores are editorial suggestions, not predicted views.`:`Synthetic candidates: ${report.count}/5. Inference calls/tokens: 0.`} No audience metrics were collected.</p><a href={'/app/clips?media='+encodeURIComponent(analyzedMedia)+'&highlights='+encodeURIComponent(job!.id)}>Review, edit and export private clip drafts</a></div>}
  <p><a href="/__local/rehearsal" target="_blank" rel="noreferrer">Inspect hash-chained Q audit JSON</a></p>
  {message&&<p role="status">{message}</p>}
 </details>;
}
