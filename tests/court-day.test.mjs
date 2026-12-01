import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState, applyOperation, hydratePeople, today, addDays, validateMove} from '../src/booking-core.mjs';
import {sessionCapacity, staffOf, matchCrewAt} from '../src/court-rules.mjs';

const date=today();
const demo=()=>applyOperation(initialState({demo:false}),{type:'seedDemo',date}).state;
const at=(state,court,start=540)=>state.allocations.find(a=>a.date===date&&a.start===start&&a.resourceId===court);
const unit=(a,court,start=a.start,b=null)=>({type:'moveUnit',id:a.id,resourceId:court,date,start,swapId:b?.id});
const setFormat=(a,format)=>({type:'setSessionFormat',id:a.id,format});
const create=(state,court,start,end,names,options={})=>applyOperation(state,{type:'createSession',session:{resourceId:court,date,start,end,names,...options}});
const dayCrew=(state,time)=>matchCrewAt(state.allocations,date,time);

test('fixed courts keep their positions while a whole unit moves and two occupied courts exchange everything',()=>{
 const before=demo(),a=at(before,'T1'),b=at(before,'T2');
 const moved=applyOperation(before,unit(a,'T4')).state;
 assert.deepEqual(moved.settings.resources,before.settings.resources);
 assert.deepEqual(at(moved,'T4'),{...a,resourceId:'T4'});assert.equal(at(moved,'T1'),undefined);
 const swapped=applyOperation(moved,unit(a,'T2',b.start,b)).state;
 assert.deepEqual(at(swapped,'T2'),{...a,resourceId:'T2'});
 assert.deepEqual(at(swapped,'T4'),{...b,resourceId:'T4'});
 assert.deepEqual(swapped.bookings,before.bookings);
});

test('moves use the whole duration and a failed swap preserves both groups and their revision',()=>{
 let state=initialState({demo:false});
 const a=create(state,'T1',540,660,'Ada\nLeo',{title:'Morning'});state=a.state;
 const b=create(state,'T3',720,780,'Sam');state=b.state;
 state=create(state,'T3',780,840,'Finn').state;
 const snapshot=structuredClone(state);
 assert.throws(()=>applyOperation(state,unit(a.result.allocation,'T3',720,b.result.allocation)),{code:'court_conflict'});
 assert.deepEqual(state,snapshot);
 const free=applyOperation(state,unit(a.result.allocation,'T3',600)).state;
 assert.equal(at(free,'T3',600).end,720);
});

test('court coaching, match singles and doubles, fitness and sand use distinct limits',()=>{
 const s=demo();
 for(const [id,limit] of [['T1',2],['M1',2],['M2',4],['FIT',5],['SAND',2]]){
  const slot=at(s,id),b=s.bookings.find(b=>b.id===slot.bookingId);
  assert.equal(sessionCapacity(s.settings.resources.find(r=>r.id===id),b,slot),limit);assert.equal(slot.participants,limit);
 }
 const t=at(s,'T1'),m=at(s,'M2');
 const double=applyOperation(s,setFormat(t,'doubles')).state;
 const p=at(s,'T2').attendees[0];
 const partial=applyOperation(double,{type:'transferPlayer',playerId:p,sourceId:at(s,'T2').id,targetId:t.id}).state;
 assert.equal(at(partial,'T1').participants,3);assert.equal(at(partial,'T1',900).format,'singles');
 assert.throws(()=>applyOperation(partial,setFormat(t,'singles')),{code:'capacity_conflict'});
 assert.throws(()=>applyOperation(s,unit(m,'SAND',540,at(s,'SAND'))),{code:'capacity_conflict'});
 const sand=at(s,'SAND'),training=at(s,'T1');
 const exchange=applyOperation(s,unit(training,'SAND',540,sand)).state;
 assert.equal(at(exchange,'SAND').kind,'sand');assert.equal(at(exchange,'T1').kind,'training');
 assert.deepEqual(at(exchange,'SAND').attendees,training.attendees);
 assert.equal(at(exchange,'T1').coachId,sand.coachId);
 assert.throws(()=>create(s,'FIT',660,720,'1\n2\n3\n4\n5\n6'),{code:'capacity_conflict'});
 assert.throws(()=>create(s,'SAND',660,720,'1\n2\n3'),{code:'capacity_conflict'});
});

test('five simultaneous match courts share both coaches and an exchange updates the whole morning',()=>{
 let s=demo();const pair=dayCrew(s,540);
 for(const r of ['M3','M4','M5'])s=create(s,r,540,630,'').state;
 for(const id of ['M1','M2','M3','M4','M5'])assert.deepEqual(staffOf(at(s,id)),pair);
 const practice=at(s,'T1'),match=at(s,'M1');
 const op={type:'assignCoach',sourceId:practice.id,coachId:practice.coachId,targetId:match.id,replaceCoachId:pair[1]};
 const swapped=applyOperation(s,op).state;
 assert.deepEqual(dayCrew(swapped,540),[pair[0],practice.coachId]);
 assert.equal(at(swapped,'T1').coachId,pair[1]);
 for(const id of ['M1','M2','M3','M4','M5'])assert.deepEqual(staffOf(at(swapped,id)),dayCrew(swapped,540));
 assert.deepEqual(dayCrew(swapped,900),pair);
 assert.throws(()=>applyOperation(s,{...op,replaceCoachId:null}),{code:'match_team_full'});
 assert.throws(()=>create(s,'T3',540,630,'',{coachId:pair[1]}),{code:'coach_conflict'});
});

test('moving match players to a training court preserves their lead and leaves the second coach on match duty',()=>{
 const s=demo(),match=at(s,'M1');
 const moved=applyOperation(s,unit(match,'T3')).state;
 assert.deepEqual(staffOf(at(moved,'T3')),[match.coachId]);
 assert.deepEqual(staffOf(at(moved,'M2')),[match.supportCoachId]);
 assert.deepEqual(at(moved,'T3').attendees,match.attendees);
 for(const row of moved.allocations)validateMove(moved,row,{});
});

test('new training and match courts respect their respective five active court limits',()=>{
 const s=demo();
 for(const [kind,old] of [['training','T5'],['match','M5']]){
  const extra={id:kind+'-new',kind,surface:'hard',capacity:4,active:true,name:'West'};
  const change=resources=>({type:'settings',settings:{...s.settings,resources}});
  assert.throws(()=>applyOperation(s,change([...s.settings.resources,extra])),{code:'court_limit'});
  const replaced=applyOperation(s,change([...s.settings.resources.map(r=>r.id===old?{...r,active:false}:r),extra])).state;
  assert.equal(replaced.settings.resources.filter(r=>r.active&&r.kind===kind).length,5);
 }
});

test('an edited legacy group keeps its names, recognizes its doubles and can reduce an oversized gym one player at a time',()=>{
 let s=demo();delete s.courtDayVersion;
 s.settings.resources=s.settings.resources.filter(r=>r.kind!=='sand');
 s.allocations=s.allocations.filter(r=>r.kind!=='sand');const gym=at(s,'FIT');
 const b=s.bookings.find(b=>b.id===gym.bookingId);b.participants=7;
 b.roster.push({id:'legacy-six',name:'Six'},{id:'legacy-seven',name:'Seven'});gym.attendees.push('legacy-six','legacy-seven');gym.participants=7;
 const match=at(s,'M2');delete match.format;s.bookings.find(b=>b.id===match.bookingId).format='drills';
 const hydrated=hydratePeople(s);assert.equal(at(hydrated,'M2').format,'doubles');assert.equal(at(hydrated,'FIT').participants,7);
 const updated=applyOperation(hydrated,{type:'transferPlayer',playerId:'legacy-six',sourceId:gym.id,targetId:null}).state;
 assert.equal(at(updated,'FIT').participants,6);assert(updated.bookings.some(b=>b.roster.some(p=>p.id==='legacy-six')));
 assert.equal(updated.settings.resources.filter(r=>r.kind==='sand').length,1);
});

test('the same two match coaches can supervise staggered courts while a third overlapping duty is rejected',()=>{
 let s=demo();
 const ids=['demo-coach-0','demo-coach-1','demo-coach-2'];
 for(const [resourceId,start,end,coachId] of [['M1',660,720,ids[0]],['M2',690,750,ids[1]],['M3',720,780,ids[2]]]){
  s=create(s,resourceId,start,end,'',{coachId}).state;
 }
 assert.deepEqual(dayCrew(s,690),ids.slice(0,2));assert.deepEqual(dayCrew(s,720),ids.slice(1));
 assert.throws(()=>create(s,'M4',690,750,'',{coachId:ids[2]}),{code:'match_team_full'});
 const next=applyOperation(s,{...unit(at(s,'T1'),'T3'),date:addDays(date,8)}).state;
 assert(next.allocations.some(x=>x.date===addDays(date,8)&&x.resourceId==='T3'));
});

test('a fully staffed match area accepts an incoming practice group with an explicit coach choice',()=>{
 const s=demo(),a=at(s,'T1'),m=at(s,'M1'),op=unit(a,'M3');
 assert.throws(()=>applyOperation(s,op),{code:'match_team_full'});
 const keep=applyOperation(s,{...op,matchChoice:{unitId:a.id,minute:540,keep:true}}).state;
 assert.deepEqual(staffOf(at(keep,'M3')),staffOf(m));assert.deepEqual(at(keep,'M3').attendees,a.attendees);
 const replaced=applyOperation(s,{...op,matchChoice:{unitId:a.id,minute:540,replace:m.coachId}}).state;
 for(const id of ['M1','M2','M3'])assert.deepEqual(staffOf(at(replaced,id)),[a.coachId,m.supportCoachId]);
 assert.deepEqual(dayCrew(replaced,900),staffOf(m));
});
test('the last shared match can move to a single-coach station with the selected coach',()=>{
 const s=demo(),m=at(s,'M1');
 s.allocations=s.allocations.filter(a=>a.id!==at(s,'M2')?.id);
 const op=unit(m,'T3');assert.throws(()=>applyOperation(s,op),{code:'one_coach_only'});
 const moved=applyOperation(s,{...op,travelCoach:{unitId:m.id,coachId:m.supportCoachId}}).state;
 assert.deepEqual(staffOf(at(moved,'T3')),[m.supportCoachId]);assert.deepEqual(at(moved,'T3').attendees,m.attendees);
});

test('a group of three or four coming from fitness uses doubles on the receiving court',()=>{
 const {state,result}=create(initialState({demo:false}),'FIT',540,630,'One\nTwo\nThree\nFour');
 const moved=applyOperation(state,unit(result.allocation,'T1')).result.allocation;
 assert.equal(moved.format,'doubles');assert.deepEqual(moved.attendees,result.allocation.attendees);
});
