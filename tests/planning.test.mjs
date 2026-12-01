import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyOperation,today,addDays,validateMove,publicState} from '../src/booking-core.mjs';
const date=today();
const empty=()=>initialState({demo:false});
const demo=(state=empty(),extra={})=>applyOperation(state,{type:'seedDemo',date,...extra});

test('demo planner gives seven days of real assignments, named players and interchangeable coaches',()=>{
 const {state,result}=demo();
 assert.equal(result.created,84);assert.equal(result.skipped,0);
 assert.equal(state.bookings.length,6);assert.equal(state.bookings.flatMap(b=>b.roster).length,17);
 assert.equal(state.settings.coaches.filter(c=>c.id.startsWith('demo-coach-')).length,6);
 for(let d=0;d<7;d++)assert.equal(state.allocations.filter(a=>a.date===addDays(date,d)).length,12);
 for(const a of state.allocations)assert.doesNotThrow(()=>validateMove(state,a,{}));
 assert(state.bookings.every(b=>b.demo&&b.reference.startsWith('DEMO-')));
 const publicText=JSON.stringify(publicState(state));assert(!publicText.includes('Mia Weber'));assert(!publicText.includes('demo@example.invalid'));
});
test('demo reload is idempotent and reset preserves other bookings, media and resources',()=>{
 let state=empty();state.media.logo={url:'/assets/logo.png'};
 state=applyOperation(state,{type:'createSession',session:{title:'Existing lesson',resourceId:'T5',date,start:660,end:720,coachId:'vini',names:'Real test person'}}).state;
 const existing=state.bookings[0].id,original=structuredClone(state.bookings[0]);
 state=demo(state).state;const once=structuredClone(state);
 const repeated=demo(state);assert.equal(repeated.result.alreadyLoaded,true);assert.equal(repeated.state.allocations.length,once.allocations.length);
 const reset=demo(repeated.state,{reset:true}).state;
 assert.deepEqual(reset.bookings.find(b=>b.id===existing),original);
 assert.deepEqual(reset.media,once.media);assert.equal(reset.bookings.length,7);assert.equal(reset.allocations.length,85);
 assert.equal(reset.settings.coaches.length,8);
 assert.deepEqual(reset.bookings.filter(b=>b.demo).map(b=>b.id),once.bookings.filter(b=>b.demo).map(b=>b.id));
 const tomorrow=demo(reset,{date:addDays(date,1)});assert.equal(tomorrow.result.alreadyLoaded,true);assert.equal(tomorrow.state.bookings.length,7);
 const newWeek=demo(reset,{date:addDays(date,1),reset:true}).state;
 assert.equal(newWeek.bookings.length,7);assert.deepEqual(newWeek.bookings.filter(b=>b.demo).map(b=>b.id),once.bookings.filter(b=>b.demo).map(b=>b.id));
});
test('players swap between full demo courts with stable IDs and without being lost',()=>{
 const state=demo().state;
 const [a,b]=state.allocations.filter(a=>a.date===date&&a.start===540&&a.kind==='training');
 const playerId=a.attendees[0],swapPlayerId=b.attendees[0];
 assert.throws(()=>applyOperation(state,{type:'transferPlayer',playerId,sourceId:a.id,targetId:b.id}),{code:'capacity_conflict'});
 const result=applyOperation(state,{type:'transferPlayer',playerId,sourceId:a.id,targetId:b.id,swapPlayerId});
 assert.equal(result.result.action,'player_swap');
 assert(result.state.allocations.find(s=>s.id===a.id).attendees.includes(swapPlayerId));
 assert(result.state.allocations.find(s=>s.id===b.id).attendees.includes(playerId));
 assert.deepEqual(result.state.bookings.map(b=>b.roster),state.bookings.map(b=>b.roster));
 assert.equal(result.state.allocations.flatMap(a=>a.attendees).length,state.allocations.flatMap(a=>a.attendees).length);
});
test('a direct coach selection swaps overlapping duties and does not change other time blocks',()=>{
 const state=demo().state;
 const [a,b]=state.allocations.filter(a=>a.date===date&&a.start===540&&a.kind==='training');
 const result=applyOperation(state,{type:'assignCoach',coachId:b.coachId,targetId:a.id});
 assert.equal(result.result.action,'coach_swap');
 assert.equal(result.state.allocations.find(s=>s.id===a.id).coachId,b.coachId);
 assert.equal(result.state.allocations.find(s=>s.id===b.id).coachId,a.coachId);
 assert.deepEqual(result.state.allocations.filter(s=>s.start!==540||s.date!==date),state.allocations.filter(s=>s.start!==540||s.date!==date));
});
test('empty manual sessions need no contact and stay available after their last player moves out',()=>{
 let state=demo().state;
 const created=applyOperation(state,{type:'createSession',session:{title:'New test court group',resourceId:'T3',date,start:540,end:630,names:''}});
 const target=created.result.allocation;assert.equal(target.participants,0);assert.equal(created.result.booking.email,'');assert.equal(target.coachPending,true);
 state=created.state;const source=state.allocations.find(a=>a.resourceId==='T1'&&a.date===date&&a.start===540),playerId=source.attendees[0];
 state=applyOperation(state,{type:'transferPlayer',playerId,sourceId:source.id,targetId:target.id}).state;
 assert.equal(state.allocations.find(a=>a.id===target.id).participants,1);
 state=applyOperation(state,{type:'transferPlayer',playerId,sourceId:target.id,targetId:source.id}).state;
 assert.equal(state.allocations.find(a=>a.id===target.id).participants,0);
});
test('manual creation rejects time, capacity and coach conflicts atomically',()=>{
 const state=demo().state,before=JSON.stringify(state);
 const session={title:'Conflicting lesson',resourceId:'T1',date,start:540,end:630,coachId:'demo-coach-0',names:'Test One'};
 assert.throws(()=>applyOperation(state,{type:'createSession',session}),{code:'court_conflict'});
 assert.throws(()=>applyOperation(state,{type:'createSession',session:{...session,resourceId:'T3'}}),{code:'coach_conflict'});
 assert.throws(()=>applyOperation(state,{type:'createSession',session:{...session,resourceId:'T3',coachId:null,names:'1\n2\n3\n4\n5'}}),{code:'capacity_conflict'});
 assert.throws(()=>applyOperation(state,{type:'createSession',session:{...session,resourceId:'T3',coachId:null,start:541}}),{code:'invalid_window'});
 assert.equal(JSON.stringify(state),before);
});
test('a newly added court is immediately usable and a gym session supports 30 minutes',()=>{
 let state=empty();state.settings.resources.find(r=>r.id==='T5').active=false;const newCourt={id:'new-court',name:'Training West',kind:'training',surface:'hard',capacity:4,active:true};
 state=applyOperation(state,{type:'settings',settings:{...state.settings,resources:[...state.settings.resources,newCourt]}}).state;
 const court=applyOperation(state,{type:'createSession',session:{title:'New hard court lesson',resourceId:newCourt.id,date,start:540,end:600,names:'Alex\nEmma'}});
 assert.equal(court.result.allocation.resourceId,newCourt.id);assert.equal(court.result.allocation.participants,2);
 const gym=applyOperation(court.state,{type:'createSession',session:{title:'Mobility',resourceId:'FIT',date,start:660,end:690,names:'Sam'}});
 assert.equal(gym.result.allocation.kind,'fitness');assert.equal(gym.result.allocation.end-gym.result.allocation.start,30);
});
test('reset keeps a non-demo player who has moved into a demo-owned session',()=>{
 let state=demo().state;
 const real=applyOperation(state,{type:'createSession',session:{title:'Keep my lesson',resourceId:'T4',date,start:540,end:630,names:'Keep This Person'}});
 state=real.state;const person=real.result.allocation.attendees[0],target=state.allocations.find(a=>a.resourceId==='T1'&&a.date===date&&a.start===540);
 // Make room first, then move the independent player into that demo unit.
 state=applyOperation(state,{type:'transferPlayer',playerId:target.attendees[0],sourceId:target.id,targetId:null}).state;
 state=applyOperation(state,{type:'transferPlayer',playerId:person,sourceId:real.result.allocation.id,targetId:target.id}).state;
 const reset=demo(state,{reset:true}).state;
 assert(reset.bookings.some(b=>b.id===real.result.booking.id));assert(reset.allocations.some(a=>a.attendees.includes(person)));
});
test('resetting demo data or cancelling another lesson preserves an unrelated empty manual unit',()=>{
 const seeded=demo().state;
 const created=applyOperation(seeded,{type:'createSession',session:{title:'Keep this empty unit',resourceId:'T5',date,start:540,end:630,names:'',demo:true}});
 const emptyId=created.result.allocation.id;
 const reset=demo(created.state,{reset:true}).state;
 assert(reset.allocations.some(a=>a.id===emptyId&&a.participants===0));
 const another=reset.bookings.find(b=>b.demoBatch);
 const cancelled=applyOperation(reset,{type:'status',id:another.id,status:'cancelled'}).state;
 assert(cancelled.allocations.some(a=>a.id===emptyId&&a.participants===0));
});
