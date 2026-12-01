/* Stable people identities let a person change groups without changing their booking. */
import {courtFormat, isTennis, overlaps, staffOf, writeStaff} from './court-rules.mjs';
export {sessionCapacity} from './court-rules.mjs';
const clean=v=>String(v??'').trim().slice(0,100);
export const scheduledBooking = booking => Boolean(booking) && !['cancelled', 'declined', 'waiting'].includes(booking.status);
export const needsCoach = (booking, kind) => kind === 'fitness'
 ? !(booking.plan === 'gym' && booking.coach === 'none') : booking.coach !== 'none';

export function assignmentOperation(person, targetId, swapPlayerId = null) {
 const sourceId = person.sourceId || null;
 return person.kind === 'coach'
  ? {type: 'assignCoach', coachId: person.id, sourceId, targetId, ...(person.sourceAt!=null?{sourceAt:person.sourceAt}:{})}
  : {type: 'transferPlayer', playerId: person.id, sourceId, targetId, swapPlayerId};
}
export function makeRoster(booking,names,previous=[]){
 const supplied=typeof names==='string'?names.split(/\r?\n/).map(clean).filter(Boolean):null;
 return Array.from({length:booking.participants},(_,index)=>({id:previous[index]?.id||'person_'+booking.id+'_'+index,name:supplied?supplied[index]||'':previous[index]?.name||''}));
}
export function hydratePeople(state){
 if(!Array.isArray(state.bookings))return state;
 if (!state.courtDayVersion) {
  const settings=state.settings;
  if (!settings.resources.some(r=>r.kind==='sand') && !settings.resources.some(r=>r.id==='SAND')) {
   settings.resources.push({id:'SAND',name:'Sand 1',kind:'sand',surface:'sand',capacity:2,active:true});
  }
  const gym=settings.resources.find(r=>r.id==='FIT');
  if(gym && gym.capacity>5)gym.capacity=5;
  settings.fitnessCapacity=Math.min(settings.fitnessCapacity||5,5);
  for(const coach of settings.coaches)if(coach.skills.includes('training')&&!coach.skills.includes('sand'))coach.skills.push('sand');
  state.courtDayVersion=1;
 }
 for(const booking of state.bookings)booking.roster=makeRoster(booking,null,booking.roster||[]);
 const bookings=new Map(state.bookings.map(b=>[b.id,b]));
 for(const allocation of state.allocations){
  if(!Array.isArray(allocation.attendees)){
   const booking=bookings.get(allocation.bookingId);if(!booking)continue;
   const prior=new Map();for(const other of state.allocations)if(other.bookingId===booking.id&&other.date===allocation.date&&other.kind===allocation.kind&&other.group<allocation.group)prior.set(other.group,Math.max(prior.get(other.group)||0,other.participants));
   const offset=[...prior.values()].reduce((a,b)=>a+b,0);
   allocation.attendees=booking.roster.slice(offset,offset+allocation.participants).map(p=>p.id);
   if(allocation.attendees.length!==allocation.participants)allocation.attendees=booking.roster.slice(0,allocation.participants).map(p=>p.id);
  }
  allocation.participants=allocation.attendees.length;
  if(isTennis(allocation.kind)&&!allocation.format)allocation.format=courtFormat(allocation,bookings.get(allocation.bookingId));
 }
 if(!state.peopleVersion){const gym=state.settings.resources.find(r=>r.id==='FIT');if(gym?.name==='Fitness')gym.name='Fitnessstudio';state.peopleVersion=1;}
 return state;
}
export function personInfo(state,id){for(const booking of state.bookings||[]){const index=booking.roster?.findIndex(p=>p.id===id);if(index>=0)return {...booking.roster[index],index,booking};}return null;}
export const sessionsForBooking=(state,id)=>{const ids=new Set(state.bookings.find(b=>b.id===id)?.roster?.map(p=>p.id)||[]);return state.allocations.filter(a=>a.bookingId===id||a.attendees?.some(p=>ids.has(p)));};
export function detachBookingPeople(state,booking){
 const ids=new Set(booking.roster.map(p=>p.id));
 for(const allocation of state.allocations){allocation.attendees=allocation.attendees.filter(id=>!ids.has(id));allocation.participants=allocation.attendees.length;if(allocation.bookingId===booking.id&&allocation.attendees.length){const home=personInfo(state,allocation.attendees[0]);if(home)allocation.bookingId=home.booking.id;}}
 state.allocations=state.allocations.filter(a=>a.participants>0||a.bookingId!==booking.id&&state.bookings.find(b=>b.id===a.bookingId)?.internal===true);
}
export function peopleOperation(state,op,{fail,validateMove}){
 if(op.type==='renameRoster'){
  const booking=state.bookings.find(b=>b.id===op.id);if(!booking)fail('booking_not_found');
  if(typeof op.names!=='string'||op.names.length>12000||op.names.split(/\r?\n/).filter(s=>s.trim()).length>booking.participants)fail('invalid_roster');
  booking.roster=makeRoster(booking,op.names,booking.roster);return {booking};
 }
 const changed=new Set();let result={};
 const activeIds = new Set(state.bookings.filter(scheduledBooking).map(b => b.id));
 const scheduled = state.allocations.filter(a => activeIds.has(a.bookingId));
 const slot=id=>scheduled.find(a=>a.id===id);
 if(op.type==='assignCoach'){
  const target=op.targetId?slot(op.targetId):null,source=op.sourceId?slot(op.sourceId):null;
  const coach=state.settings.coaches.find(c=>c.id===op.coachId&&c.active);if(!coach)fail('coach_unavailable');
  if(op.targetId&&!target||op.sourceId&&!source)fail('slot_not_found');
  if(source && !staffOf(source).includes(coach.id))fail('revision_conflict');
  if(source && target?.id===source.id)return {allocation:source};
  // Match supervision belongs to the block. Change all its courts together.
  const block=(a,minute)=>{
   if(!a)return [];
   if(a.kind!=='match')return [a];
   const at=Number.isInteger(minute)&&a.start<=minute&&minute<a.end?minute:a.start;
   return scheduled.filter(s=>s.kind==='match'&&s.date===a.date&&s.start<=at&&at<s.end);
  };
  const team=rows=>[...new Set(rows.flatMap(staffOf))];
  const to=block(target,op.teamAt),toIds=new Set(to.map(a=>a.id));
  let from=block(source,op.sourceAt);
  if(target && !source){
   const busy=scheduled.filter(a=>!toIds.has(a.id)&&staffOf(a).includes(coach.id)&&overlaps(a,target)&&!(a.kind==='match'&&target.kind==='match'));
   if(busy.length)from=block(busy[0]);
   if(busy.some(a=>!from.includes(a)))fail('coach_conflict');
  }
  const before=team(to);
  if(target&&before.includes(coach.id)){
   if(source&&!to.includes(source))fail('already_assigned');
   return {allocation:target};
  }
  if(!target&&!source)fail('slot_not_found');
  const explicit=op.replaceCoachId;
  if(explicit&&!before.includes(explicit))fail('revision_conflict');
  const replaced=explicit||(target?.kind==='match'?(before.length>=2?null:undefined):before[0]);
  if(target?.kind==='match'&&before.length>=2&&!replaced)fail('match_team_full');
  const update=(rows,ids)=>{for(const a of rows){writeStaff(a,ids);changed.add(a.id);}};
  if(from.length){const ids=team(from).map(id=>id===coach.id?replaced:id).filter(Boolean);update(from,ids);}
  if(target){const ids=replaced?before.map(id=>id===replaced?coach.id:id):[...before,coach.id];update(to,ids);}
  result={allocation:target||source,action:replaced?'coach_swap':'coach_assign'};
 }else if(op.type==='transferPlayer'){
  const person=personInfo(state,op.playerId);if(!person||['cancelled','declined'].includes(person.booking.status))fail('player_not_found');
  const target=op.targetId?slot(op.targetId):null;let source=op.sourceId?slot(op.sourceId):null;
  if(op.targetId&&!target||op.sourceId&&!source)fail('slot_not_found');
  if(source&&!source.attendees.includes(person.id))fail('revision_conflict');
  if(!source&&target){const busy=scheduled.filter(a=>a.id!==target.id&&a.attendees.includes(person.id)&&a.date===target.date&&a.start<target.end&&target.start<a.end);if(busy.length>1)fail('player_conflict');source=busy[0];}
  if(target?.id===source?.id&&target)return {allocation:target};
  if(target?.attendees.includes(person.id)){if(op.sourceId)fail('already_assigned');return {allocation:target};}
  const swapped=op.swapPlayerId&&target?personInfo(state,op.swapPlayerId):null;
  if(op.swapPlayerId&&!swapped||swapped&&!target.attendees.includes(swapped.id))fail('player_not_found');
  if(swapped&&!source)fail('swap_needs_source');
  if(swapped&&source.attendees.includes(swapped.id))fail('already_assigned');
  if(source){source.attendees=source.attendees.filter(id=>id!==person.id);if(swapped)source.attendees.push(swapped.id);source.participants=source.attendees.length;if(swapped)changed.add(source.id);}
  if(target){target.attendees=target.attendees.filter(id=>id!==swapped?.id);target.attendees.push(person.id);target.participants=target.attendees.length;changed.add(target.id);result={allocation:target,action:swapped?'player_swap':'player_move'};if(person.booking.status==='waiting')person.booking.status='requested';}
  else if(!source)fail('slot_not_found');else result={allocation:source};
  state.allocations=state.allocations.filter(a=>a.participants>0||state.bookings.find(b=>b.id===a.bookingId)?.internal===true);
 }else fail('unknown_operation');
 for(const id of changed){const allocation=state.allocations.find(a=>a.id===id);if(allocation)validateMove(state,allocation,{});}
 refreshBookingStaff(state);
 return result;
}

export function refreshBookingStaff(state,bookings=state.bookings){
 for(const booking of bookings){
  const sessions=sessionsForBooking(state,booking.id);
  const first=sessions.filter(s=>s.kind!=='fitness'&&s.coachId).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)[0];
  booking.leadCoachId=first?.coachId||null;
  booking.warnings=(booking.warnings||[]).filter(w=>w!=='coach_assignment_needed');
  if(sessions.some(s=>s.coachPending)){
   booking.warnings.push('coach_assignment_needed');
   if(booking.status==='confirmed')booking.status='requested';
  }
 }
}
