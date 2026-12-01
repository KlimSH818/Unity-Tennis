import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=mkdtempSync(join(import.meta.dirname,'.firebase-stage-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
for (const file of ['booking-core','people-core','court-rules','planning-operations','firebase-room','firebase-plan']){
  const folder=file.startsWith('firebase')?'hosting/firebase/public':'src';
  copyFileSync(new URL('../'+folder+'/'+file+'.mjs',import.meta.url),join(dir,file+'.mjs'));
}
const {RoomStore,validateBoard}=await import(pathToFileURL(join(dir,'firebase-room.mjs')));
const {exampleState,splitSnapshot,publicPlan,bookingReference,applyInboxBooking}=await import(pathToFileURL(join(dir,'firebase-plan.mjs')));
const key='exampleRoom0123456789'.slice(0,20);
function repository() {
 let record={fields:{workspace:{stringValue:'planning-demo'}},updateTime:'1'};
 return async(url,options={})=>{
  const reply=(status,body)=>new Response(JSON.stringify(body),{status});
  if(options.method==='PATCH'){
   if(new URL(url).searchParams.get('currentDocument.updateTime')!==record.updateTime)return reply(409,{error:{status:'ABORTED'}});
   const {fields}=JSON.parse(options.body);
   if(Number(fields.revision.integerValue)!==Number(record.fields.revision?.integerValue||0)+1)return reply(403,{error:{status:'PERMISSION_DENIED'}});
   record={fields,updateTime:String(Number(record.updateTime)+1)};
  }
  return reply(200,record);
 };
}
test('the default guest transport can read, save and reopen a plan with browser fetch',async t=>{
 const db=repository(), requests=[];
 t.mock.method(globalThis,'fetch',function(url,options){
  assert.equal(this,globalThis,'browser fetch requires its global receiver');
  requests.push(options.method||'GET');
  return db(url,options);
 });
 const room=new RoomStore(key), initial=await room.load();
 const session=initial.allocations[0];
 await room.mutate({type:'move',id:session.id,expectedRevision:initial.revision,patch:{
  date:session.date,start:session.start,end:session.end,resourceId:'T4',coachId:session.coachId
 }});
 const reopened=await new RoomStore(key).load();
 assert.equal(reopened.allocations.find(row=>row.id===session.id).resourceId,'T4');
 assert.deepEqual(requests,['GET','PATCH','PATCH','GET']);
});
test('two invitation holders share the same seeded week and stale writes preserve the other edit',async()=>{
 const db=repository(), a=new RoomStore(key,db), b=new RoomStore(key,db);
 const [first,second]=await Promise.all([a.load(),b.load()]);
 assert.deepEqual(second,first);assert.equal(first.allocations.length,84);assert.equal(first.bookings.flatMap(b=>b.roster).length,17);
 const from=first.allocations[0];const op={type:'move',id:from.id,expectedRevision:first.revision,patch:{date:from.date,start:from.start,end:from.end,resourceId:'T4',coachId:from.coachId}};
 await a.mutate(op);
 await assert.rejects(()=>b.mutate({...op,patch:{...op.patch,resourceId:'T5'}}),{code:'revision_conflict'});
 assert.equal((await b.load()).allocations.find(s=>s.id===from.id).resourceId,'T4');
 const changed=await b.mutate({type:'placePerson',expectedRevision:b.state.revision,person:{kind:'player',id:from.attendees[0],sourceId:from.id},resourceId:'T5',start:from.start,date:from.date});
 assert.equal(changed.result.allocation.resourceId,'T5');const synced=await a.load();assert.deepEqual(synced,changed.state);
 const added={id:'Sand-extra',name:'Testplatz',kind:'sand',surface:'sand',capacity:2,active:true};
 await a.mutate({type:'settings',settings:{...synced.settings,resources:[...synced.settings.resources,added]},expectedRevision:synced.revision});
 assert.equal((await b.load()).settings.resources.at(-1).name,'Testplatz');
 await assert.rejects(()=>b.mutate({type:'media',key:'hero'}),{code:'unauthorized'});
});
test('invitation cannot inject media and the public projection omits rosters and contacts',()=>{
 const state=exampleState();assert.throws(()=>validateBoard({...state,media:{logo:{url:'https://example.invalid/'}}}),{code:'invalid_request'});
 const publicView=JSON.stringify(publicPlan(state));assert.ok(!publicView.includes('Mia Weber'));assert.ok(!publicView.includes('demo@example.invalid'));
 const row=state.bookings[0],id='rq_a67a9e42-a6e9-453a-baca-623bfb0d211a';
 const fields={...row,name:'Demo Anfrage',email:'example@example.invalid',plan:'court',party:'individual',participants:1,goals:[],coach:'none',consent:true,rosterText:''};
 const saved=applyInboxBooking(state,fields,id);assert.equal(saved.result.booking.reference,bookingReference(id));
 const again=applyInboxBooking(saved.state,fields,id);assert.equal(again.state.revision,saved.state.revision);
});
test('chunked Firestore snapshots preserve Unicode text across part boundaries',()=>{
 const data={text:'a'.repeat(159990)+'😀'.repeat(180000)};const chunks=splitSnapshot(data);
 assert.deepEqual(JSON.parse(chunks.map(c=>Buffer.from(c).toString()).join('')),data);
 assert.ok(chunks.every(c=>Buffer.byteLength(c)<1024*1024));
});
