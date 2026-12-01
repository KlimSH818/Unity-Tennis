import {Hono} from 'hono';
import {openAdminPreview} from '../../public/preview-config.mjs';
import {getCookie} from 'hono/cookie';
import {bodyLimit} from 'hono/body-limit';
import {getStore} from '@netlify/blobs';
import {applyOperation,publicState} from '../../public/booking-core.mjs';

const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','video/mp4':'mp4','video/webm':'webm'};
export function createApp({withState,verifyAdmin,mediaStore=()=>getStore({name:'academy-media',consistency:'strong'})}){
 const app=new Hono();
 app.use('/api/*',async(c,next)=>{c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');await next();});
 app.use('/api/*',bodyLimit({maxSize:21*1024*1024,onError:c=>c.json({error:'file_too_large'},413)}));
 app.use('/api/*',async(c,next)=>{
  if(c.req.method!=='GET'&&c.req.header('origin')&&c.req.header('origin')!==new URL(c.req.url).origin)return c.json({error:'forbidden'},403);
  await next();
 });
 const admin=async(c,next)=>{if(!await verifyAdmin(c))return c.json({error:'unauthorized'},401);await next();};
 app.get('/api/auth',admin,c=>c.json({admin:true}));
 app.get('/api/academy',async c=>{
  const full=c.req.query('view')==='admin';
  if(full&&!await verifyAdmin(c))return c.json({error:'unauthorized'},401);
  return c.json(await withState(state=>({state:full?state:publicState(state)})));
 });
 app.post('/api/academy',async c=>{
  if(Number(c.req.header('content-length'))>128*1024)return c.json({error:'request_too_large'},413);
  const raw=await c.req.text();if(raw.length>128*1024)return c.json({error:'request_too_large'},413);
  let op;try{op=JSON.parse(raw);}catch{return c.json({error:'invalid_request'},400);}
  if(!op||typeof op!=='object'||!op.type)return c.json({error:'invalid_request'},400);
  const isAdmin=await verifyAdmin(c);
  if(op.type!=='create'&&!isAdmin)return c.json({error:'unauthorized'},401);
  if(op.type==='create'){
   if(!op.booking||typeof op.booking!=='object')return c.json({error:'invalid_request'},400);
   op.booking={...op.booking,demo:false};
   if(!/^rq_[a-zA-Z0-9-]{12,80}$/.test(op.booking.requestId||''))return c.json({error:'invalid_request'},400);
   if(new Date(op.booking.startDate)>new Date(Date.now()+366*86400000))return c.json({error:'invalid_date'},400);
  }
  const result=await withState(state=>{
   if(op.type!=='create'&&op.expectedRevision!==state.revision){const error=new Error('revision_conflict');error.code='revision_conflict';throw error;}
   const changed=applyOperation(state,op);
   return {...changed,mode:'server'};
  });
  // Public callers receive their own request only, never other customers' records.
  return c.json({...result,state:isAdmin?result.state:publicState(result.state)});
 });
 app.post('/api/media',admin,async c=>{
  const mime=c.req.header('content-type')?.split(';')[0];
  if(!types[mime])return c.json({error:'invalid_media'},400);
  const data=await c.req.arrayBuffer();
  if(!data.byteLength||data.byteLength>20*1024*1024)return c.json({error:'file_too_large'},413);
  const key=crypto.randomUUID()+'.'+types[mime];await mediaStore().set(key,data);
  return c.json({url:'/api/media/'+key},201);
 });
 app.get('/api/media/:key',async c=>{
  const key=c.req.param('key');if(!/^[a-f0-9-]{36}\.(jpg|png|webp|avif|mp4|webm)$/.test(key))return c.notFound();
  const ext=key.split('.').pop(),mime=Object.keys(types).find(t=>types[t]===ext);
  const value=await mediaStore().get(key,{type:'arrayBuffer'});if(!value)return c.notFound();
  c.header('Content-Type',mime);c.header('Cache-Control','public, max-age=31536000, immutable');return c.body(value);
 });
 app.onError((error,c)=>{
  if(error.code){return c.json({error:error.code},error.code==='revision_conflict'?409:400);}
  return c.json({error:'service_unavailable'},503);
 });
 return app;
}
// Validate against Identity itself; never trust decoded browser claims or user metadata.
export async function verifyAdmin(c){
 if(openAdminPreview)return true;
 const token=getCookie(c,'nf_jwt');if(!token)return false;
 try{
  const url=new URL('/.netlify/identity/user',process.env.URL||'https://unity-tennis-mallorca.netlify.app');
  const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)});
  if(!response.ok)return false;
  const user=await response.json();return Array.isArray(user.app_metadata?.roles)&&user.app_metadata.roles.includes('admin');
 }catch{return false;}
}
