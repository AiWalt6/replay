import {execFile} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

const run=promisify(execFile);
export function whisperTranscriber(model){
 let busy=false;
 return async audio=>{
  if(busy)throw Error('Local transcription already running');
  busy=true;
  let directory;
  try{
   directory=await mkdtemp(path.join(tmpdir(),'replay-whisper-'));
   const input=path.join(directory,'input.wav'),output=path.join(directory,'result');
   await writeFile(input,audio);
   await run('whisper-cli',['-m',model,'-f',input,'-l','en','-ml','100','-sow','-oj','-of',output,'-np'],{timeout:300000});
   const data=JSON.parse(await readFile(output+'.json','utf8'));
   return {cues:data.transcription.map(({offsets,text},i)=>({id:'whisper-'+i,start:offsets.from/1000,end:offsets.to/1000,text:text.trim()})).filter(c=>c.text&&c.end>c.start)};
  }finally{busy=false;if(directory)await rm(directory,{recursive:true})}
 };
}
