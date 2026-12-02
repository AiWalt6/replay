import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';

export function createFixtureServer(token,transcribe){
 return createServer(async(req,res)=>{
  try{
   const given=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+token);
   if(given.length!==expected.length||!timingSafeEqual(given,expected)){res.writeHead(401).end();return}
   if(req.method!=='POST'||req.headers.origin){res.writeHead(403).end();return}
   let size=0;const chunks=[];
   for await(const chunk of req){size+=chunk.length;if(size>32*1024*1024){res.writeHead(413).end();return}chunks.push(chunk)}
   const body=Buffer.concat(chunks);
   res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
   if(req.url==='/speech'){
    if(body.toString('ascii',0,4)!=='RIFF'||body.toString('ascii',8,12)!=='WAVE')throw Error('Expected WAV audio');
    if(transcribe){res.end(JSON.stringify(await transcribe(body)));return}
    let rate=0,bytes=0;
    for(let offset=12;offset+8<=body.length;){
     const kind=body.toString('ascii',offset,offset+4),length=body.readUInt32LE(offset+4);
     if(kind==='fmt '&&length>=16)rate=body.readUInt32LE(offset+16);
     if(kind==='data'){bytes=Math.min(length,body.length-offset-8);break}
     offset+=8+length+(length%2);
    }
    const duration=bytes/rate;
    if(!Number.isFinite(duration)||duration<.2)throw Error('WAV has no usable duration');
    const count=Math.min(5,Math.floor(duration/2));
    const cues=Array.from({length:count},(_,i)=>({id:'fixture-'+i,start:i*duration/count,
     end:Math.min(duration,(i+1)*duration/count),text:'[SYNTHETIC TRANSCRIPT - NOT RECOGNIZED SPEECH] Rehearsal segment '+(i+1)}));
    res.end(JSON.stringify({cues}));return;
   }
   if(req.url==='/model'&&!transcribe){
    const input=JSON.parse(body);
    if(input.action!=='highlights'||!Array.isArray(input.cues))throw Error('Unsupported fixture action');
    const highlights=input.cues.slice(0,5).map((cue,i)=>({start:cue.start,end:Math.min(cue.end,cue.start+10),
     title:'[FIXTURE] Rehearsal moment '+(i+1),reason:'Synthetic contract output for pipeline testing, not editorial ranking.',score:95-i}));
    res.end(JSON.stringify({highlights}));return;
   }
   res.writeHead(404).end(JSON.stringify({error:'Unknown fixture endpoint'}));
  }catch(error){console.error('Local analysis service failed:',error.message);res.writeHead(transcribe?422:400).end(JSON.stringify({error:transcribe?'Local speech recognition failed':'Invalid fixture input'}))}
 });
}
