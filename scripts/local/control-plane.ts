import {createHash,randomUUID} from 'node:crypto';
import {AgentRuntime,MemorySessionStore} from '../../services/replay-agent/src/agent.ts';
import {ApprovalService,MemoryApprovalStore} from '../../services/replay-agent/src/approvals.ts';
import {JsonlAuditLog} from '../../services/replay-agent/src/audit.ts';
import {Metrics} from '../../services/replay-agent/src/metrics.ts';
import {PolicyEngine,DEFAULT_RATES} from '../../services/replay-agent/src/policy.ts';
import {ToolRegistry} from '../../services/replay-agent/src/registry.ts';
import {objectSchema} from '../../services/replay-agent/src/schema.ts';
import type {ModelProvider} from '../../services/replay-agent/src/model/provider.ts';
import type {Principal} from '../../services/replay-agent/src/types.ts';
import {fixtureShowContract,showContractSchema} from '../../lib/show-contract.ts';

export function localControlPlane(auditPath:string,analyze:(mediaId:string,requestId:string,signal:AbortSignal)=>Promise<{id:string}>){
 const store=new MemoryApprovalStore(),approvals=new ApprovalService(store),registry=new ToolRegistry();
 const audit=new JsonlAuditLog(auditPath);
 registry.register({
  name:'studio_prepare_rehearsal',description:'Prepare an inert private podcast draft; never take or record.',
  system:'replay-studio',risk:'irreversible',allowedRoles:['operator'],outputTrust:'trusted',timeoutMs:5000,
  input:objectSchema({contract:{type:'string',minLength:1,maxLength:4000}},['contract']),
  async run(args){return {ok:true,data:{contract:showContractSchema.parse(JSON.parse(String(args.contract))),draftOnly:true}}},
 });
 registry.register({
  name:'studio_analyze_rehearsal',description:'Queue private highlight analysis of one authorized recording.',
  system:'replay-studio',risk:'irreversible',allowedRoles:['operator'],outputTrust:'trusted',timeoutMs:10000,noAutoRetry:true,
  input:objectSchema({mediaId:{type:'string',minLength:1,maxLength:100}},['mediaId']),
  async run(args,ctx){
   const requestId=createHash('sha256').update(ctx.sessionId+'\0'+String(args.mediaId)).digest('hex');
   return {ok:true,data:await analyze(String(args.mediaId),requestId,ctx.signal)};
  },
 });
 const model:ModelProvider={
  name:'LOCAL FIXTURE - no LLM inference',
  async complete(request){
   if(request.messages.at(-1)?.role==='tool')return {text:'Fixture proposal only. Review and approve the exact action.',toolCalls:[]};
   const last=request.messages.findLast(m=>m.role==='user');
   if(!last)throw Error('Missing local rehearsal request.');
   const input=JSON.parse(last.content);
   const name=input.action==='plan'?'studio_prepare_rehearsal':'studio_analyze_rehearsal';
   const args=input.action==='plan'?{contract:JSON.stringify(fixtureShowContract(input.productionId,input.name))}:{mediaId:input.mediaId};
   return {text:'LOCAL FIXTURE: not a language-model interpretation.',toolCalls:[{id:randomUUID(),name,arguments:JSON.stringify(args)}]};
  },
 };
 const runtime=new AgentRuntime({registry,approvals,audit,model,metrics:new Metrics(),sessions:new MemorySessionStore(),
  policy:new PolicyEngine({enabledSystems:new Set(['replay-studio']),writesPaused:false,ratePerMinute:DEFAULT_RATES}),
  systems:new Set(['replay-studio']),fetch:async()=>{throw Error('Network access is not available to the fixture model.')}});
 const principal:Principal={id:'local_seedy',tenantId:'local-rehearsal',role:'operator'};
 return {runtime,approvals,store,audit,principal};
}
