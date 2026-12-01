import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {initialState,today,addDays} from '../src/booking-core.mjs';
const compiled=await build({entryPoints:['lib/academy-api.ts'],bundle:true,write:false,platform:'node',format:'esm',plugins:[{name:'test-bindings',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.__UNITY_TEST_ENV;'}));}}]});
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0000_fuzzy_hairball.sql','utf8'));
globalThis.__UNITY_TEST_ENV={
 DB:{
  prepare(sql){
   return {bind(...values){
    const statement=db.prepare(sql);
    return {
     async first(){return statement.get(...values)||null;},
     async run(){const result=statement.run(...values);return {meta:{changes:Number(result.changes)}};}
    };
   }};
  }
 }
};
const api=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
function reset(){db.exec('DELETE FROM academy_state');db.prepare('INSERT INTO academy_state (key,data,revision) VALUES (?,?,?)').run('main',JSON.stringify(initialState({demo:false})),0);}
const booking={name:'API test',email:'api@example.invalid',plan:'court',party:'individual',participants:2,startDate:addDays(today(),10),windowStart:'09:00',windowEnd:'10:00',hours:1,coach:'none',format:'singles',consent:true};
const request=(op,origin='https://unity.example')=>new Request('https://unity.example/api/academy',{method:'POST',headers:{'Content-Type':'application/json','Origin':origin},body:JSON.stringify(op)});
test('simultaneous requests use revision guards and cannot claim the same court',async()=>{reset();const responses=await Promise.all([api.mutateAcademy(request({type:'create',booking})),api.mutateAcademy(request({type:'create',booking}))]);assert(responses.every(r=>r.status===201));const state=JSON.parse(db.prepare('SELECT data FROM academy_state').get().data);assert.equal(state.bookings.length,2);assert.equal(state.revision,2);assert.notEqual(state.allocations[0].resourceId,state.allocations[1].resourceId);});
test('a stale admin edit returns conflict without changing the stored record',async()=>{reset();const first=await (await api.mutateAcademy(request({type:'create',booking}))).json();const response=await api.mutateAcademy(request({type:'status',id:first.result.booking.id,status:'confirmed',expectedRevision:0}));assert.equal(response.status,409);assert.equal((await response.json()).error,'revision_conflict');const state=JSON.parse(db.prepare('SELECT data FROM academy_state').get().data);assert.equal(state.bookings[0].status,'requested');});
test('public response redacts personal records while the private admin view retains them',async()=>{reset();await api.mutateAcademy(request({type:'create',booking}));const publicText=await (await api.getAcademy(new Request('https://unity.example/api/academy'))).text();assert(!publicText.includes('api@example.invalid'));const admin=await (await api.getAcademy(new Request('https://unity.example/api/academy?view=admin'))).json();assert.equal(admin.state.bookings[0].email,'api@example.invalid');});
test('cross-origin writes and invalid contact requests are rejected',async()=>{reset();assert.equal((await api.mutateAcademy(request({type:'create',booking},'https://other.example'))).status,403);assert.equal((await api.mutateAcademy(request({type:'create',booking:{...booking,email:'bad'}}))).status,400);assert.equal(JSON.parse(db.prepare('SELECT data FROM academy_state').get().data).bookings.length,0);});
test('a network retry is idempotent through the database write path',async()=>{reset();const op={type:'create',booking:{...booking,requestId:'rq_abcdefab-1234-5678-1234-abcdefabcdef'}};const first=await (await api.mutateAcademy(request(op))).json(),second=await (await api.mutateAcademy(request(op))).json();assert.equal(first.result.booking.id,second.result.booking.id);assert.equal(JSON.parse(db.prepare('SELECT data FROM academy_state').get().data).bookings.length,1);});
test('competing people edits retain one consistent assignment and reject the stale revision',async()=>{
 reset();const one=await (await api.mutateAcademy(request({type:'create',booking:{...booking,format:'drills',rosterText:'Private One\nPrivate Two'}}))).json();
 const two=await (await api.mutateAcademy(request({type:'create',booking:{...booking,format:'drills'}}))).json();
 const [source,target]=JSON.parse(db.prepare('SELECT data FROM academy_state').get().data).allocations;
 const format=await (await api.mutateAcademy(request({type:'setSessionFormat',id:target.id,format:'doubles',expectedRevision:two.state.revision}))).json();
 const responses=await Promise.all(one.result.booking.roster.map(p=>api.mutateAcademy(request({type:'transferPlayer',playerId:p.id,sourceId:source.id,targetId:target.id,expectedRevision:format.state.revision}))));
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 const saved=JSON.parse(db.prepare('SELECT data FROM academy_state').get().data);assert.equal(saved.revision,4);
 assert.equal(saved.allocations.find(s=>s.id===target.id).participants,3);assert.equal(saved.allocations.find(s=>s.id===source.id).participants,1);
 assert.equal(new Set(saved.allocations.flatMap(s=>s.attendees)).size,4);
});
test('legacy database records upgrade with stable people IDs across repeated reads',async()=>{
 reset();await api.mutateAcademy(request({type:'create',booking}));
 const legacy=JSON.parse(db.prepare('SELECT data FROM academy_state').get().data);
 for(const b of legacy.bookings)delete b.roster;for(const s of legacy.allocations)delete s.attendees;delete legacy.peopleVersion;
 db.prepare('UPDATE academy_state SET data = ?').run(JSON.stringify(legacy));
 const read=async()=>(await (await api.getAcademy(new Request('https://unity.example/api/academy?view=admin'))).json()).state;
 const first=await read(),second=await read();assert.deepEqual(first.bookings[0].roster,second.bookings[0].roster);assert.equal(first.revision,legacy.revision);
 assert.equal(first.allocations[0].attendees.length,2);assert.equal(first.bookings[0].email,booking.email);
});

test('concurrent drops onto a free court save one complete transfer and no empty duplicate',async()=>{
 reset();
 const created=await (await api.mutateAcademy(request({type:'create',booking}))).json();
 const source=created.result.allocations[0];
 const op={type:'placePerson',date:source.date,start:source.start,resourceId:'T3',expectedRevision:created.state.revision};
 const attempts=source.attendees.map(id=>api.mutateAcademy(request({...op,person:{kind:'player',id,sourceId:source.id}})));
 const responses=await Promise.all(attempts);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 const saved=(await (await api.getAcademy(new Request('https://unity.example/api/academy?view=admin'))).json()).state;
 assert.equal(saved.revision,created.state.revision+1);
 assert.equal(saved.bookings.length,1);
 assert.equal(saved.allocations.length,2);
 assert(saved.allocations.every(a=>a.participants===1));
 assert.deepEqual(saved.allocations.flatMap(a=>a.attendees).sort(),[...source.attendees].sort());
});
