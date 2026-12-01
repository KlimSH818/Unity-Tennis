import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyOperation,hydratePeople,sessionsForBooking,publicState,today,addDays,weekday} from '../src/booking-core.mjs';

let date=addDays(today(),7);while(weekday(date)!==1)date=addDays(date,1);
const input={name:'Test group',email:'test@example.invalid',plan:'court',party:'group',participants:2,startDate:date,days:1,weeks:1,hours:1,format:'drills',level:'club',surface:'clay',ball:'yellow',coach:'none',windowStart:'09:00',windowEnd:'10:00',preferredTime:'09:00',consent:true};
const empty=()=>initialState({demo:false});
const create=(state,patch={})=>applyOperation(state,{type:'create',booking:{...input,...patch}});
function pair(patch={}){
 // Start with two doubles courts. The transfer tests need vacancies on each court.
 const options=patch.participants===4?{...patch,format:'doubles'}:patch;
 const first=create(empty(),options),second=create(first.state,options);
 let state=second.state;
 for(const slot of state.allocations)state=applyOperation(state,{type:'setSessionFormat',id:slot.id,format:'doubles'}).state;
 const [a,b]=state.allocations;return {state,a,b};
}

test('legacy records gain deterministic identities without resetting existing bookings',()=>{
 const r=create(empty(),{participants:8,rosterText:'Ada\nLeo'}),legacy=structuredClone(r.state);
 for(const b of legacy.bookings)delete b.roster;for(const a of legacy.allocations)delete a.attendees;delete legacy.peopleVersion;
 const first=hydratePeople(structuredClone(legacy)),second=hydratePeople(structuredClone(legacy));
 assert.equal(first.version,1);assert.equal(first.revision,legacy.revision);assert.deepEqual(first,second);
 assert.equal(first.bookings[0].roster.length,8);assert.equal(new Set(first.allocations.flatMap(a=>a.attendees)).size,8);
});
test('individuals move between bookings and retain their home booking and identity',()=>{
 const {state,a,b}=pair(),playerId=a.attendees[0],moved=applyOperation(state,{type:'transferPlayer',playerId,sourceId:a.id,targetId:b.id}).state;
 assert.equal(moved.allocations.find(s=>s.id===a.id).participants,1);
 assert.equal(moved.allocations.find(s=>s.id===b.id).participants,3);
 assert(moved.bookings[0].roster.some(p=>p.id===playerId));assert(sessionsForBooking(moved,state.bookings[0].id).some(s=>s.id===b.id));
 assert.deepEqual(state.allocations.find(s=>s.id===a.id).attendees,a.attendees);
});
test('full courts allow a two-way player swap but reject an extra player atomically',()=>{
 const {state,a,b}=pair({participants:4}),playerId=a.attendees[0],swapPlayerId=b.attendees[0],snapshot=JSON.stringify(state);
 assert.throws(()=>applyOperation(state,{type:'transferPlayer',playerId,sourceId:a.id,targetId:b.id}),{code:'capacity_conflict'});
 assert.equal(JSON.stringify(state),snapshot);
 const swapped=applyOperation(state,{type:'transferPlayer',playerId,sourceId:a.id,targetId:b.id,swapPlayerId}).state;
 assert(swapped.allocations.find(s=>s.id===a.id).attendees.includes(swapPlayerId));assert(swapped.allocations.find(s=>s.id===b.id).attendees.includes(playerId));
 assert(swapped.allocations.every(s=>s.participants===4));
});
test('a player cannot be added to a session overlapping another one of their sessions',()=>{
 const {state,a,b}=pair(),other=structuredClone(a);other.id='second-duty';other.resourceId='T3';other.coachId=null;state.allocations.push(other);
 assert.throws(()=>applyOperation(state,{type:'transferPlayer',playerId:a.attendees[0],sourceId:a.id,targetId:b.id}),{code:'player_conflict'});
});
test('incompatible ball groups are rejected and no participants are lost',()=>{
 const first=create(empty()),second=create(first.state,{ball:'green'}),[a,b]=second.state.allocations;
 assert.throws(()=>applyOperation(second.state,{type:'transferPlayer',playerId:a.attendees[0],sourceId:a.id,targetId:b.id,swapPlayerId:b.attendees[0]}),{code:'ball_conflict'});
 assert.equal(second.state.allocations[0].participants,2);
});
test('coaches swap duties in one transaction, including pool assignments',()=>{
 const first=create(empty(),{coach:'vini'}),second=create(first.state,{coach:'matias'}),[a,b]=second.state.allocations;
 const op={type:'assignCoach',coachId:a.coachId,sourceId:a.id,targetId:b.id},swapped=applyOperation(second.state,op).state;
 assert.equal(swapped.allocations.find(s=>s.id===a.id).coachId,b.coachId);assert.equal(swapped.allocations.find(s=>s.id===b.id).coachId,a.coachId);
 const pool=applyOperation(second.state,{...op,sourceId:null}).state;assert.deepEqual(pool.allocations.map(s=>s.coachId),swapped.allocations.map(s=>s.coachId));
});
test('an uncovered coaching duty becomes visible and cannot be confirmed',()=>{
 const r=create(empty(),{coach:'vini'}),a=r.result.allocations[0],s=applyOperation(r.state,{type:'assignCoach',coachId:a.coachId,sourceId:a.id,targetId:null}).state;
 assert.equal(s.allocations[0].coachPending,true);assert(s.bookings[0].warnings.includes('coach_assignment_needed'));
 assert.throws(()=>applyOperation(s,{type:'status',id:s.bookings[0].id,status:'confirmed'}),{code:'coach_required'});
 const assigned=applyOperation(s,{type:'assignCoach',coachId:'matias',targetId:a.id}).state;
 assert.equal(assigned.allocations[0].coachPending,false);assert(!assigned.bookings[0].warnings.includes('coach_assignment_needed'));
});
test('cancelling a home booking preserves visiting players and removes its people everywhere',()=>{
 const {state,a,b}=pair(),s=applyOperation(state,{type:'transferPlayer',playerId:b.attendees[0],sourceId:b.id,targetId:a.id}).state;
 const cancelled=applyOperation(s,{type:'status',id:a.bookingId,status:'cancelled'}).state,remaining=cancelled.allocations.find(x=>x.id===a.id);
 assert.equal(remaining.bookingId,b.bookingId);assert.deepEqual(remaining.attendees,[b.attendees[0]]);assert.equal(remaining.participants,1);
 assert(!cancelled.allocations.some(s=>s.attendees.some(p=>a.attendees.includes(p))));
});
test('reallocation preserves named identities and visiting players in the original session',()=>{
 const {state,a,b}=pair(),s=applyOperation(state,{type:'transferPlayer',playerId:b.attendees[0],sourceId:b.id,targetId:a.id}).state;
 const named=applyOperation(s,{type:'renameRoster',id:a.bookingId,names:'Ada\nLeo'}).state;
 const moved=applyOperation(named,{type:'reallocate',id:a.bookingId,patch:{windowStart:'11:00',windowEnd:'12:00',preferredTime:'11:00'}}).state;
 assert.deepEqual(moved.bookings[0].roster,named.bookings[0].roster);assert.equal(moved.allocations.find(s=>s.id===a.id).bookingId,b.bookingId);
 assert.equal(moved.allocations.find(s=>s.bookingId===a.bookingId).start,660);
});
test('standalone studio sessions require no tennis or email and support 30 and 90 minutes',()=>{
 for(const hours of [.5,1.5]){
  const state=empty();state.settings.coaches[0].levels=[];
  const r=applyOperation(state,{type:'createStudio',booking:{...input,email:'',plan:'gym',hours,coach:'vini',strictCoach:true,rosterText:'Ada\nLeo',trainingGoal:'strength',windowEnd:'12:00'}});
  assert.equal(r.result.booking.status,'requested');assert.equal(r.result.booking.plan,'gym');assert.equal(r.result.booking.email,'');assert.equal(r.result.booking.quote.unpriced,true);
  assert(r.result.allocations.every(s=>s.kind==='fitness'));assert.equal(r.result.allocations[0].end-r.result.allocations[0].start,hours*60);
  assert.equal(r.result.allocations[0].trainingGoal,'strength');assert.equal(r.result.allocations[0].coachId,'vini');
 }
});
test('studio sessions reject tennis-only coaches and support explicit independent exercise',()=>{
 const state=empty();state.settings.coaches[1].skills=['training','match'];
 const blocked=applyOperation(state,{type:'createStudio',booking:{...input,email:'',coach:'matias',strictCoach:true}});
 assert.equal(blocked.result.booking.status,'waiting');assert.equal(blocked.state.allocations.length,0);
 const solo=applyOperation(state,{type:'createStudio',booking:{...input,email:'',coach:'none'}});
 assert.equal(solo.result.booking.status,'requested');assert.equal(solo.result.allocations[0].coachId,null);
});
test('studio allocation respects combined room capacity, even with separate coaches',()=>{
 const state=empty();state.settings.resources.find(r=>r.kind==='fitness').capacity=2;
 const first=applyOperation(state,{type:'createStudio',booking:{...input,email:'',coach:'none'}});
 const second=applyOperation(first.state,{type:'createStudio',booking:{...input,email:'',coach:'none'}});
 assert.equal(second.result.booking.status,'waiting');assert.equal(second.state.allocations.length,1);
});
test('adding strength training reuses tennis people, focus, coach and selected duration',()=>{
 const r=create(empty(),{windowStart:'08:00',windowEnd:'19:00'}),added=applyOperation(r.state,{type:'addFitness',bookingId:r.result.booking.id,date,participants:2,start:720,hours:1.5,coach:'vini',trainingGoal:'mobility'});
 assert.equal(added.result.allocation.end-added.result.allocation.start,90);assert.equal(added.result.allocation.trainingGoal,'mobility');assert.equal(added.result.allocation.coachId,'vini');
 assert.deepEqual(added.result.allocation.attendees,r.result.booking.roster.map(p=>p.id));
});
test('renaming people never changes assignment IDs and public availability redacts their names',()=>{
 const r=create(empty()),ids=r.result.booking.roster.map(p=>p.id),named=applyOperation(r.state,{type:'renameRoster',id:r.result.booking.id,names:'Private Ada\nPrivate Leo'}).state;
 assert.deepEqual(named.bookings[0].roster.map(p=>p.id),ids);assert.deepEqual(named.allocations[0].attendees,ids);
 const pub=JSON.stringify(publicState(named));assert(!pub.includes('Private Ada'));assert(!pub.includes(ids[0]));
 assert.throws(()=>applyOperation(named,{type:'renameRoster',id:r.result.booking.id,names:'a\nb\nc'}),{code:'invalid_roster'});
});
