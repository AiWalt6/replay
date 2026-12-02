import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import type {Plugin} from 'vite';
import {z} from 'zod';
import {localControlPlane} from './control-plane';
import {verifyChain,type AuditEntry} from '../../services/replay-agent/src/audit';
import {HttpError} from '../../lib/request-utils';

const requestSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('plan'),productionId:z.string().uuid(),name:z.string().trim().min(1).max(80)}).strict(),
 z.object({action:z.literal('analyze'),mediaId:z.string().min(1).max(100)}).strict(),
 z.object({action:z.literal('decide'),id:z.string().regex(/^apr_[0-9a-f-]{36}$/),approve:z.boolean()}).strict(),
]);
export function localRehearsalPlugin(enabled:boolean,openModels=false):Plugin{
 return {name:'replay-local-rehearsal',apply:'serve',async configureServer(server){
  if(!enabled)return;
  const directory=path.resolve('.qa/local');await mkdir(directory,{recursive:true});
  const auditPath=path.join(directory,'q-audit.jsonl');
  const api=async(mediaId:string,requestId:string,signal:AbortSignal)=>{
   const response=await fetch('http://127.0.0.1:5173/api/media-jobs',{method:'POST',
    headers:{origin:'http://127.0.0.1:5173',cookie:'__sites_local_auth=1','Content-Type':'application/json'},
    signal,body:JSON.stringify({action:'create',kind:'highlights',mediaId,requestId})});
   const data=z.object({id:z.string().optional(),error:z.string().optional()}).parse(await response.json());
   if(!response.ok)throw Error(data.error||'Analysis request failed.');
   if(!data.id)throw Error('Analysis returned no job ID.');
   return {id:data.id};
  };
  const plane=localControlPlane(auditPath,api);
  server.middlewares.use(async(req,res,next)=>{
   if((req.url||'').split('?')[0]!=='/__local/rehearsal'){next();return}
   try{
    const origin='http://127.0.0.1:5173';
    if(req.headers.host!=='127.0.0.1:5173'||!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||''))throw new HttpError('Loopback only.',403);
    if(req.headers['oai-authenticated-user-id']!=='local_seedy')throw new HttpError('Sign in to the local development account first.',401);
    let data:unknown;
    if(req.method==='GET'){
     let text='';
     try{text=await readFile(auditPath,'utf8')}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
     const entries:AuditEntry[]=text.trim()?text.trim().split('\n').map(line=>JSON.parse(line)):[];
     data={fixture:!openModels,model:openModels?'Local Whisper base.en + Qwen2.5-1.5B-Instruct':'LOCAL FIXTURE - no inference',entries,chainError:verifyChain(entries),
      limitation:'Approvals and conversations reset when the dev server restarts. Audit and media persist locally.'};
    }else if(req.method==='POST'){
     if(req.headers.origin!==origin)throw new HttpError('Invalid origin.',403);
     if(!req.headers['content-type']?.startsWith('application/json'))throw new HttpError('Send JSON.',415);
     let size=0;const chunks:Buffer[]=[];
     for await(const chunk of req){size+=chunk.length;if(size>8000)throw new HttpError('Request too large.',413);chunks.push(chunk)}
     let body:unknown;
     try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new HttpError('Invalid JSON.')}
     const input=requestSchema.parse(body);
     if(input.action==='decide'){
      const approval=await plane.store.get(input.id);
      if(!approval||approval.principal.id!==plane.principal.id)throw new HttpError('Approval not found.',404);
      await plane.approvals.decide(input.id,plane.principal,input.approve);
      await plane.audit.append({type:'approval.decided',tenantId:plane.principal.tenantId,sessionId:approval.sessionId,
       principalId:plane.principal.id,detail:{approvalId:input.id,approve:input.approve}});
      if(input.approve)data={approval:await plane.runtime.executeApproved(input.id,plane.principal,AbortSignal.timeout(15000))};
      else{
       data={rejected:true};
      }
     }else{
      const turn=await plane.runtime.runTurn({principal:plane.principal,text:JSON.stringify(input)},AbortSignal.timeout(15000));
      const approval=turn.pendingApprovals[0]?await plane.store.get(turn.pendingApprovals[0]):undefined;
      data={turn,approval};
     }
    }else throw new HttpError('Method not allowed.',405);
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));
   }catch(error){
    const status=error instanceof z.ZodError?400:error instanceof Error&&'status' in error&&typeof error.status==='number'?error.status:500;
    server.config.logger.error('Local rehearsal request failed: '+(error instanceof Error?error.message:String(error)));
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({error:status===500?'Local rehearsal failed; inspect the local server log.':error instanceof Error?error.message:'Invalid request.'}));
   }
  });
 }};
}
