import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyOperation,normalizeBooking,allocate,quote,today,addDays,weekday,publicState} from '../src/booking-core.mjs';
let monday=addDays(today(),7);while(weekday(monday)!==1)monday=addDays(monday,1);
const base={name:'Test player',email:'test@example.invalid',plan:'court',party:'individual',participants:2,startDate:monday,days:1,weeks:1,hours:1,format:'singles',level:'club',surface:'clay',ball:'yellow',coach:'none',windowStart:'09:00',windowEnd:'10:00',preferredTime:'09:00',consent:true};
const empty=()=>initialState({demo:false});
const create=(state,patch={})=>applyOperation(state,{type:'create',booking:{...base,...patch}});
test('court quote counts courts, duration and optional coaching',()=>{const s=empty();const b=normalizeBooking({...base,participants:8,format:'doubles',hours:2,coach:'auto',windowEnd:'13:00'},s);assert.equal(quote(b,s.settings).base,128);assert.equal(quote(b,s.settings).coaching,180);assert.equal(quote(b,s.settings).total,308);});
test('requests hold capacity and the sixth fixed-time request waits instead of overbooking',()=>{let s=empty();for(let i=0;i<5;i++){const r=create(s);s=r.state;assert.equal(r.result.booking.status,'requested');}const sixth=create(s);assert.equal(sixth.result.booking.status,'waiting');assert.equal(sixth.state.allocations.length,5);assert.equal(new Set(sixth.state.allocations.map(a=>a.resourceId)).size,5);});
test('week group splits across courts, coaches and fitness without player conflicts',()=>{const r=create(empty(),{plan:'week',participants:8,format:'drills',party:'club',groupName:'Test club',coach:'auto',windowStart:'08:00',windowEnd:'19:00'});assert.equal(r.result.booking.status,'requested');const slots=r.result.allocations;assert.equal(slots.filter(a=>a.kind==='training').length,20);assert.equal(slots.filter(a=>a.kind==='fitness').length,6);assert.equal(new Set(slots.map(a=>a.date)).size,5);for(const a of slots)for(const b of slots)if(a!==b&&a.date===b.date&&a.start<b.end&&b.start<a.end){assert.notEqual(a.coachId,b.coachId);assert.notEqual(a.resourceId,b.resourceId);assert.notEqual(a.group,b.group);}});
test('large club blocks are atomic: a failed full-week allocation leaves no orphan reservations',()=>{const r=create(empty(),{plan:'week',participants:100,format:'drills',party:'club',groupName:'Large team',coach:'auto',windowStart:'08:00',windowEnd:'19:00'});assert.equal(r.result.booking.status,'waiting');assert.equal(r.state.allocations.length,0);});
test('hard surface and required Arabic coach remain waiting when not configured',()=>{for(const patch of [{surface:'hard'},{plan:'match',coach:'auto',language:'ar',strictLanguage:true,windowEnd:'13:00'}]){const r=create(empty(),patch);assert.equal(r.result.booking.status,'waiting');assert.equal(r.state.allocations.length,0);}});
test('preferred language is an honest warning when not required',()=>{const r=create(empty(),{coach:'auto',language:'ru',windowEnd:'13:00'});assert.equal(r.result.booking.status,'requested');assert(r.result.booking.warnings.includes('language_to_confirm'));});
test('invalid doubles, impossible dates and unnamed teams are rejected',()=>{for(const patch of [{participants:3,format:'doubles'},{startDate:'2026-02-31'},{party:'team',groupName:''},{windowStart:'20:00',windowEnd:'08:00'}])assert.throws(()=>create(empty(),patch));});
test('manual moves reject occupied courts',()=>{const first=create(empty()),second=create(first.state),a=second.state.allocations[0],b=second.state.allocations[1];assert.throws(()=>applyOperation(second.state,{type:'move',id:a.id,patch:{...a,resourceId:b.resourceId}}),{code:'court_conflict'});});
test('manual moves reject double-booked coaches even on an empty court',()=>{const first=create(empty(),{coach:'vini',windowEnd:'12:00'}),second=create(first.state,{coach:'matias',windowEnd:'12:00'}),a=second.state.allocations[0],b=second.state.allocations[1];assert.throws(()=>applyOperation(second.state,{type:'move',id:b.id,patch:{...b,resourceId:'T3',start:a.start,end:a.end,coachId:'vini'}}),{code:'coach_conflict'});});
test('manual fitness moves reject overlapping player sessions',()=>{const r=create(empty(),{plan:'week',coach:'auto',format:'drills',windowStart:'08:00',windowEnd:'19:00'}),gym=r.state.allocations.find(a=>a.kind==='fitness'),court=r.state.allocations.find(a=>a.date===gym.date&&a.kind==='training');assert.throws(()=>applyOperation(r.state,{type:'move',id:gym.id,patch:{...gym,start:court.start,end:court.start+60}}),{code:'player_conflict'});});
test('cancellation frees capacity and reactivation requires a fresh conflict check',()=>{const r=create(empty()),id=r.result.booking.id,cancelled=applyOperation(r.state,{type:'status',id,status:'cancelled'});assert.equal(cancelled.state.allocations.length,0);assert.throws(()=>applyOperation(cancelled.state,{type:'status',id,status:'confirmed'}));const next=create(cancelled.state);assert.equal(next.result.booking.status,'requested');});
test('reallocation is transactional and preserves the original on failure',()=>{const r=create(empty(),{coach:'auto',windowEnd:'13:00'});assert.throws(()=>applyOperation(r.state,{type:'reallocate',id:r.result.booking.id,patch:{surface:'hard'}}),{code:'surface_unavailable'});assert.equal(r.state.allocations.length,1);});
test('rules reject changes invalidating existing reservations',()=>{const r=create(empty());const settings=structuredClone(r.state.settings);settings.resources[0].active=false;assert.throws(()=>applyOperation(r.state,{type:'settings',settings}),{code:'settings_affect_reservations'});});
test('admin price changes are used by the next request',()=>{const s=empty(),settings=structuredClone(s.settings);settings.prices.court=48;const changed=applyOperation(s,{type:'settings',settings});assert.equal(create(changed.state).result.booking.quote.total,48);});
test('public availability never contains contact names or emails',()=>{const r=create(empty());const data=JSON.stringify(publicState(r.state));assert(!data.includes('test@example.invalid'));assert(!data.includes('Test player'));assert(!data.includes(r.result.booking.reference));});
test('media edits are global data and unsafe URL schemes are rejected',()=>{const s=empty();assert.throws(()=>applyOperation(s,{type:'media',key:'welcome',url:'javascript:alert(1)'}));const changed=applyOperation(s,{type:'media',key:'welcome',url:'https://example.org/photo.webp',position:'30% 40%'});assert.equal(changed.state.media.welcome.url,'https://example.org/photo.webp');assert.equal(applyOperation(changed.state,{type:'media',key:'welcome',reset:true}).state.media.welcome,undefined);});
test('a late preferred start moves earlier to leave room for fitness',()=>{const r=create(empty(),{plan:'match',coach:'auto',fitness:true,preferredTime:'17:00',windowStart:'08:00',windowEnd:'19:00'});assert.equal(r.result.booking.status,'requested');assert.equal(r.result.allocations.length,2);assert(r.result.allocations.find(a=>a.kind==='fitness').end<=1140);});
test('a retry with the same request id cannot create a duplicate booking',()=>{const booking={...base,requestId:'rq_12345678-1234-1234-1234-123456789abc'},first=applyOperation(empty(),{type:'create',booking}),second=applyOperation(first.state,{type:'create',booking});assert.equal(second.state.bookings.length,1);assert.equal(second.result.booking.id,first.result.booking.id);assert.equal(second.state.revision,first.state.revision);});
test('training goals select complementary coaching strengths',()=>{const r=create(empty(),{plan:'match',coach:'auto',goals:['tactics','mental'],windowEnd:'12:00'});assert.equal(r.result.allocations[0].coachId,'matias');});
test('admin can add an automatically allocated fitness block to an active booking',()=>{const r=create(empty(),{windowStart:'08:00',windowEnd:'19:00'}),added=applyOperation(r.state,{type:'addFitness',bookingId:r.result.booking.id,date:monday,participants:2,start:600});assert.equal(added.result.allocation.kind,'fitness');assert.equal(added.result.allocation.resourceId,'FIT');assert.equal(added.result.allocation.coachId,'vini');assert.equal(added.state.allocations.length,2);});

test('the 20-player academy limit spans courts and the gym and releases at the exact end time',()=>{
 const full=create(empty(),{participants:20,format:'doubles'}).state;
 const gymRequest={type:'createStudio',booking:{...base,plan:'gym',format:'drills',coach:'none',participants:1}};
 const blocked=applyOperation(full,gymRequest);
 assert.equal(blocked.result.booking.status,'waiting');
 assert.equal(blocked.result.allocations.length,0);
 const later=applyOperation(full,{...gymRequest,booking:{...gymRequest.booking,windowEnd:'11:00'}});
 assert.equal(later.result.allocations[0].start,600);
 assert.throws(()=>applyOperation(full,{type:'createSession',session:{
  resourceId:'M1',date:monday,start:540,end:600,title:'Extra practice',names:'Test player'
 }}),{code:'academy_capacity'});
 assert.equal(full.allocations.length,5);
});

test('successive groups count only when present and the twentieth player can train',()=>{
 let state=create(empty(),{participants:16,format:'doubles'}).state;
 state=create(state,{participants:16,format:'doubles',windowStart:'10:00',windowEnd:'11:00'}).state;
 const extra=applyOperation(state,{type:'createStudio',booking:{
  ...base,plan:'gym',format:'drills',coach:'none',hours:2,windowEnd:'11:00',participants:4
 }});
 assert.equal(extra.result.booking.status,'requested');
 assert.equal(extra.result.allocations[0].participants,4);
 assert.equal(extra.result.allocations[0].start,540);
});
