import {spawn,spawnSync} from 'node:child_process';
import {mkdir,writeFile,access} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createFixtureServer} from './fixtures.mjs';
import {whisperTranscriber} from './whisper.mjs';

process.chdir(fileURLToPath(new URL('../..',import.meta.url)));
const real=process.argv.includes('--open-models');
if(real===process.argv.includes('--fixtures'))throw Error('Choose exactly one local mode: --fixtures or --open-models.');
const whisper=path.resolve('.qa/local/models/whisper.bin'),qwen=path.resolve('.qa/local/models/qwen.gguf');
if(real){await access(whisper);await access(qwen)}
if(process.env.NODE_ENV==='production')throw Error('Local rehearsal cannot run in production.');
if(process.platform==='darwin'){
 const prefix=spawnSync('brew',['--prefix','ffmpeg-full'],{encoding:'utf8'});
 if(prefix.status===0)process.env.PATH=path.join(prefix.stdout.trim(),'bin')+path.delimiter+process.env.PATH;
}
for(const name of ['.env','.env.local','.env.development','.env.development.local','.dev.vars','.dev.vars.local']){
 try{await access(name)}catch(error){if(error.code==='ENOENT')continue;throw error}
 throw Error('Local rehearsal refuses existing '+name+' to prevent loading real service credentials. Use a separate clean checkout.');
}
for(const [command,args] of [['python3',['--version']],['ffmpeg',['-version']],['ffprobe',['-version']],...(real?[['whisper-cli',['--help']],['llama-server',['--version']]]:[])]){
 const result=spawnSync(command,args,{stdio:'ignore'});if(result.error||result.status!==0)throw Error('Missing prerequisite: '+command);
}
const filters=spawnSync('ffmpeg',['-hide_banner','-filters'],{encoding:'utf8'});
if(!filters.stdout?.includes(' subtitles '))throw Error('Caption exports need FFmpeg with libass. On macOS: brew install ffmpeg-full.');
await mkdir('.qa/local',{recursive:true});
const config={name:'replay-local',main:path.resolve('worker/index.ts'),compatibility_date:'2026-05-15',
 compatibility_flags:['nodejs_compat'],d1_databases:[{binding:'DB',database_name:'site-creator-d1',
 database_id:'00000000-0000-4000-8000-000000000000',migrations_dir:path.resolve('drizzle')}],r2_buckets:[{binding:'BUCKET',bucket_name:'site-creator-r2'}]};
await writeFile('.qa/local/wrangler.json',JSON.stringify(config));
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,
 WRANGLER_SEND_METRICS:'false',CLOUDFLARE_CF_FETCH_ENABLED:'false',NEXT_TELEMETRY_DISABLED:'1'};
const migration=spawnSync(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js',
 'd1','migrations','apply','DB','--local','--persist-to',path.resolve('.wrangler/state'),'--config','.qa/local/wrangler.json'],
 {env,stdio:'inherit'});
if(migration.error||migration.status!==0)throw Error('Local database migration failed.');
const token=randomBytes(32).toString('hex');
const fixtures=createFixtureServer(token,real?whisperTranscriber(whisper):undefined);
await new Promise((resolve,reject)=>{fixtures.once('error',reject);fixtures.listen(8789,'127.0.0.1',resolve)});
const children=[];
let stopping=false;
function stop(code=0){
 if(stopping)return;stopping=true;
 for(const child of children)child.kill('SIGTERM');
 fixtures.close();
 setTimeout(()=>process.exit(code),1500).unref();
}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
function launch(command,args,extra={}){
 const child=spawn(command,args,{env:{...env,...extra},stdio:'inherit'});children.push(child);
 child.on('error',error=>{console.error(error);stop(1)});
 child.on('exit',code=>{if(!stopping){console.error('Local service exited:',command,code);stop(code||1)}});
 return child;
}
launch(process.execPath,['scripts/run-framework.mjs','dev','--hostname','127.0.0.1'],{
 REPLAY_LOCAL_REHEARSAL:'1',REPLAY_LOCAL_OPEN_MODELS:real?'1':'0',REPLAY_LOCAL_JOB_TOKEN:token});
try{
 if(real){
  launch('llama-server',['--offline','--no-webui','--host','127.0.0.1','--port','8791','-m',qwen,'--alias','qwen-local','-c','16384','-np','1'],{LLAMA_API_KEY:token});
  launch('python3',['services/replay-model/server.py'],{REPLAY_MODEL_TOKEN:token,REPLAY_INFERENCE_URL:'http://127.0.0.1:8791/v1/chat/completions',REPLAY_MODEL_NAME:'qwen-local',REPLAY_INFERENCE_TOKEN:token,REPLAY_LOCAL_OPEN_MODELS:'1'});
 }
 let ready=false;
 for(let i=0;i<120&&!stopping;i++){
  try{const response=await fetch('http://127.0.0.1:5173/api/me',{signal:AbortSignal.timeout(1000)});if(response.ok&&(!real||(await fetch('http://127.0.0.1:8791/health',{signal:AbortSignal.timeout(1000)})).ok)){ready=true;break}}catch{}
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 if(!ready)throw Error('Local Studio did not become ready.');
 launch('python3',['services/media-worker/worker.py'],{REPLAY_SITE_URL:'http://127.0.0.1:5173',
  REPLAY_JOB_TOKEN:token,REPLAY_WORKER_ID:real?'local-open-model-worker':'local-fixture-worker',REPLAY_MODEL_URL:real?'http://127.0.0.1:8090/infer':'http://127.0.0.1:8789/model',
  REPLAY_HIGHLIGHT_MODEL_LABEL:real?'Qwen2.5-1.5B-Instruct Q4_K_M (local)':'Synthetic fixture (not inference)',
  REPLAY_MODEL_TOKEN:token,REPLAY_TRANSCRIBE_URL:'http://127.0.0.1:8789/speech',REPLAY_TRANSCRIBE_TOKEN:token});
 console.log('\nLOCAL ONLY: http://127.0.0.1:5173/signin-with-chatgpt?return_to=/app/studio');
 console.log(real?'Local Whisper English transcription and Qwen highlight inference; Q planning is still a fixture.':'SYNTHETIC speech, highlights and Q planning. Real local database, storage, recording and FFmpeg rendering.');
 console.log('No real provider credentials, external publishing or cloud deployment are configured. Ctrl+C stops all services.\n');
}catch(error){console.error(error);stop(1)}
