import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyOperation,validateMove,today,addDays,weekday} from '../src/booking-core.mjs';
import {timeUnderPointer,grabbedMinutes} from '../src/calendar-planner.mjs';

let day=addDays(today(),7);
while(weekday(day)!==4) day=addDays(day,1);
const seed=()=>initialState({date:day});
const slotAt=(state,court,start)=>state.allocations.find(a=>a.date===day && a.resourceId===court && a.start===start);
const place=(person,sourceId,resourceId,start)=>({type:'placePerson',person:{...person,sourceId},resourceId,start,date:day});

test('a horizontal drag preserves 09:00–11:00 even when grabbed near 10:00 above a later fitness duty',()=>{
 const state=seed(),slot=slotAt(state,'T1',540);
 for(const rowHeight of [36,56,70]) {
  const top=-185.5,opening=state.settings.open;
  const y=top+6.2*rowHeight;
  const pointer=timeUnderPointer(y,top,rowHeight,opening);
  assert.equal(pointer,600);
  const offset=grabbedMinutes(slot.start,slot.end,pointer);
  const start=pointer-offset;
  const moved=applyOperation(state,{type:'move',id:slot.id,patch:{date:day,resourceId:'T3',start,end:start+120,coachId:slot.coachId}});
  assert.equal(moved.result.allocation.start,540);
  assert.equal(moved.result.allocation.end,660);
  assert.equal(moved.state.allocations.length,state.allocations.length);
  assert.deepEqual(moved.result.allocation.attendees,slot.attendees);
  assert.throws(()=>validateMove(state,slot,{resourceId:'T3',start:start+30,end:start+150}),{code:'player_conflict'});
 }
});

test('dropping a player on a free court splits their source group without creating another person or booking',()=>{
 const state=seed(),source=slotAt(state,'T1',540),id=source.attendees[0];
 const moved=applyOperation(state,place({kind:'player',id},source.id,'T3',540));
 const target=moved.result.allocation,after=moved.state;
 assert.equal(after.revision,state.revision+1);
 assert.equal(after.bookings.length,state.bookings.length);
 assert.equal(after.allocations.length,state.allocations.length+1);
 assert.equal(after.allocations.find(a=>a.id===source.id).participants,3);
 assert.equal(after.allocations.find(a=>a.id===source.id).coachId,source.coachId);
 assert.deepEqual(target.attendees,[id]);assert.equal(target.bookingId,source.bookingId);
 assert.equal(target.end,660);assert.equal(target.coachPending,true);
 const rebuilt=applyOperation(after,{type:'transferPlayer',playerId:id,sourceId:target.id,targetId:source.id}).state;
 assert.equal(rebuilt.allocations.length,state.allocations.length);
 assert.deepEqual(rebuilt.bookings.map(b=>b.roster),state.bookings.map(b=>b.roster));
});

test('moving a coach to open time leaves the original group intact, and other duties of that coach stay put',()=>{
 const state=seed(),source=slotAt(state,'T1',540);
 const moved=applyOperation(state,place({kind:'coach',id:source.coachId},source.id,'T4',540));
 const old=moved.state.allocations.find(a=>a.id===source.id);
 assert.equal(old.coachId,null);assert.equal(old.coachPending,true);assert.deepEqual(old.attendees,source.attendees);
 const target=moved.result.allocation;
 assert.equal(target.coachId,source.coachId);assert.equal(target.participants,0);assert.equal(target.coachPending,false);
 assert.equal(target.end,660);assert.equal(target.resourceId,'T4');
 assert.deepEqual(moved.state.allocations.filter(a=>a.id!==target.id&&a.id!==source.id),state.allocations.filter(a=>a.id!==source.id));
});

test('failed free-cell and swap operations preserve all duties and the original revision',()=>{
 const state=seed(),a=slotAt(state,'T1',540),b=slotAt(state,'T2',540),initial=structuredClone(state);
 assert.throws(()=>applyOperation(state,place({kind:'player',id:a.attendees[0]},a.id,'T2',540)),{code:'court_conflict'});
 assert.throws(()=>applyOperation(state,place({kind:'coach',id:a.coachId},a.id,'T3',420)),{code:'coach_conflict'});
 assert.throws(()=>applyOperation(state,place({kind:'coach',id:a.coachId},a.id,'FIT',540)),{code:'coach_conflict'});
 const unassigned=applyOperation(state,{type:'transferPlayer',sourceId:a.id,targetId:null,playerId:a.attendees[0]}).state;
 assert.throws(()=>applyOperation(unassigned,{type:'transferPlayer',targetId:b.id,playerId:a.attendees[0],swapPlayerId:b.attendees[0]}),{code:'swap_needs_source'});
 assert.deepEqual(state,initial);
});

test('an unassigned person can start a one-hour session and a legacy waiting reservation does not block a visible free court',()=>{
 const state=seed(),source=slotAt(state,'T1',540);
 const oldBooking={...state.bookings[0],id:'legacy-wait',status:'waiting'};
 state.bookings.push(oldBooking);
 state.allocations.push({...source,id:'legacy-hold',resourceId:'T3',bookingId:oldBooking.id,attendees:[]});
 assert.doesNotThrow(()=>validateMove(state,source,{resourceId:'T3'}));
 const player=source.attendees[0];
 const moved=applyOperation(state,place({kind:'player',id:player},null,'T3',900));
 assert.equal(moved.result.allocation.end,960);
 assert.deepEqual(moved.result.allocation.attendees,[player]);
 assert.deepEqual(moved.state.allocations.find(a=>a.id===source.id).attendees,source.attendees);
});

test('swapping across time blocks cannot duplicate a person already in the receiving source group',()=>{
 const state=seed(),source=slotAt(state,'T1',540);
 const later=state.allocations.find(a=>a.date===day&&a.kind==='fitness');
 const incoming=source.attendees[0],swapped=source.attendees[1];
 later.attendees=later.attendees.filter(id=>id!==incoming);
 later.participants=later.attendees.length;
 const before=structuredClone(state);
 assert(later.attendees.includes(swapped));
 assert.throws(()=>applyOperation(state,{type:'transferPlayer',playerId:incoming,sourceId:source.id,targetId:later.id,swapPlayerId:swapped}),{code:'already_assigned'});
 assert.deepEqual(state,before);
});
