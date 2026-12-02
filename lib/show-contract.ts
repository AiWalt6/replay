import {z} from 'zod';
import {newScene,type Production} from './production';

export const showContractSchema=z.object({
 version:z.literal(1),
 productionId:z.string().uuid(),
 name:z.string().trim().min(1).max(80),
 minutes:z.number().int().min(5).max(120),
 outputs:z.tuple([z.literal('landscape'),z.literal('portrait')]),
 recording:z.literal('private-manual'),
 publishing:z.literal(false),
 branding:z.literal('current-production'),
 guests:z.literal('manual-consent-required'),
 highlights:z.literal(5),
 provenance:z.literal('local-fixture-not-inference'),
}).strict();
export type ShowContract=z.infer<typeof showContractSchema>;

export function fixtureShowContract(productionId:string,name:string):ShowContract{
 return showContractSchema.parse({version:1,productionId,name,minutes:45,outputs:['landscape','portrait'],
  recording:'private-manual',publishing:false,branding:'current-production',guests:'manual-consent-required',
  highlights:5,provenance:'local-fixture-not-inference'});
}

// Compilation stages new scenes; it never replaces the active scene or starts capture.
export function compileShowContract(input:unknown,production:Production):Production{
 const contract=showContractSchema.parse(input);
 if(contract.productionId!==production.id)throw Error('The plan belongs to another production.');
 if(production.scenes.length>27)throw Error('This plan needs three free scene slots.');
 const scenes=['Podcast opening','Podcast conversation','Podcast closing'].map((name,i)=>{
  const scene=newScene(name);
  return {...scene,title:contract.name,lower:production.scenes.find(s=>s.id===production.active)?.lower||'REPLAY / STUDIO SESSION',
   source:i===1?'camera' as const:'title' as const};
 });
 return {...production,dual:true,scenes:[...production.scenes,...scenes],
  rundown:[...(production.rundown||[]),...scenes.map((scene,i)=>({id:crypto.randomUUID(),name:scene.name,
   sceneId:scene.id,seconds:[120,contract.minutes*60-240,120][i],notes:'Local fixture plan. Manual cue and take; guest consent required.'}))]};
}
