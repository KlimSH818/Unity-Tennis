import {env} from 'cloudflare:workers';
import {initialState,applyOperation,publicState,hydratePeople} from '../src/booking-core.mjs';
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function load(){
 if(!env.DB)throw new Error('database_unavailable');
 let row=await env.DB.prepare('SELECT data, revision FROM academy_state WHERE key = ?').bind('main').first<{data:string,revision:number}>();
 if(!row){const seed=initialState();await env.DB.prepare('INSERT OR IGNORE INTO academy_state (key, data, revision) VALUES (?, ?, ?)').bind('main',JSON.stringify(seed),0).run();row=await env.DB.prepare('SELECT data, revision FROM academy_state WHERE key = ?').bind('main').first<{data:string,revision:number}>();}
 if(!row)throw new Error('database_unavailable');return {state:hydratePeople(JSON.parse(row.data)),revision:row.revision};
}
export async function getAcademy(request:Request){try{const {state}=await load();return json(new URL(request.url).searchParams.get('view')==='admin'?{state,mode:'server'}:{state:publicState(state),mode:'server'});}catch{return json({error:'database_unavailable'},503);}}
export async function mutateAcademy(request:Request){
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'origin_mismatch'},403);
 if(Number(request.headers.get('content-length')||0)>150000)return json({error:'request_too_large'},413);
 let op;try{const text=await request.text();if(text.length>150000)return json({error:'request_too_large'},413);op=JSON.parse(text);}catch{return json({error:'invalid_json'},400);}
 try{
  for(let attempt=0;attempt<4;attempt++){
   const {state,revision}=await load();
   // Admin edits use a revision guard; booking requests are retried against fresh capacity.
   if(op.expectedRevision!==undefined&&op.type!=='create'&&op.expectedRevision!==revision)return json({error:'revision_conflict'},409);
   const changed=applyOperation(state,op);
   const result=await env.DB!.prepare('UPDATE academy_state SET data = ?, revision = ? WHERE key = ? AND revision = ?').bind(JSON.stringify(changed.state),changed.state.revision,'main',revision).run();
   if(result.meta.changes===1)return json({result:changed.result,state:op.type==='create'?publicState(changed.state):changed.state,mode:'server'},op.type==='create'?201:200);
  }
  return json({error:'revision_conflict'},409);
 }catch(error){return json({error:(error as {code?:string}).code||'save_failed'},400);}
}
