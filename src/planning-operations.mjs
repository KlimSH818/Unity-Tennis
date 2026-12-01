/* Admin planning actions share the same conflict checks as ordinary bookings. */
import {assignmentOperation, needsCoach, peopleOperation, personInfo, scheduledBooking, refreshBookingStaff} from './people-core.mjs';
import {courtFormat, destinationFormat, isTennis, matchCrewAt, overlaps, sessionCapacity, staffOf, writeStaff} from './court-rules.mjs';
export const DEMO_BATCH='court-day-v3';
export const previousDemo='planner-v2';
const samples=[
 {kind:'training',title:'Academy A',people:['Mia Weber','Leo Fischer'],coach:0},
 {kind:'training',title:'Academy B',people:['Lina Becker','Tom Wagner'],coach:1},
 {kind:'match',title:'Match A',people:['Clara Neumann','Felix Wolf'],coach:2},
 {kind:'match',title:'Match B',format:'doubles',people:['Amira Costa','Jonas Berg','Sofia Martin','Ben Sommer'],coach:2},
 {kind:'fitness',title:'Core',people:['Ella König','Max Winter','Lucia Santos','Finn Adler','Emma Keller'],coach:4},
 {kind:'sand',title:'Footwork',people:['Noah Rossi','Lou Vidal'],coach:5}
];
export const demoNames=samples.flatMap(g=>g.people);
export const demoStaff=['Alex Meyer','Sofia García','Luca Costa','Nina Weber','Eli Vidal','Lea Ruiz'];
export function planningOperation(state,op,h){
 const {normalizeBooking,makeRoster,quote,validateMove,detachBookingPeople,uid,today,addDays,time,fail}=h;
 const addSession=(input,{demo=false,booking:sharedBooking=null,person=null}={})=>{
  const resource=state.settings.resources.find(r=>r.id===input.resourceId&&r.active);
  if(!resource)fail('wrong_resource_type');
  const date=String(input.date||''),start=Number(input.start),end=Number(input.end);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today()||addDays(date,0)!==date)fail('invalid_date');
  if(!Number.isFinite(start)||!Number.isFinite(end)||start%30||end%30||end<=start||start<state.settings.open||end>state.settings.close||end-start>240||end-start<(resource.kind==='fitness'?30:60))fail('invalid_window');
  const names=typeof input.names==='string'?input.names.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[];
  const format=isTennis(resource.kind)?(input.format==='doubles'?'doubles':'singles'):undefined;
  if(names.length>sessionCapacity(resource,{}, {format})||names.some(n=>n.length>100))fail('capacity_conflict');
  let booking=sharedBooking;
  if(!booking){
   booking=normalizeBooking({name:input.title||resource.name,groupName:input.title||resource.name,email:'',party:'group',plan:resource.kind==='fitness'?'gym':'court',startDate:date,participants:Math.max(1,names.length),rosterText:names.join('\n'),hours:(end-start)/60,format:format||'drills',level:'club',surface:resource.surface,coach:input.coachId||'auto',windowStart:time(state.settings.open),windowEnd:time(state.settings.close),preferredTime:time(start),consent:true,demo},state,{allowStudio:true,allowInternal:true});
   booking.internal=true;booking.participants=names.length;booking.roster=makeRoster(booking,names.join('\n'));
   booking.quote=quote(booking,state.settings);booking.status='confirmed';booking.warnings=[];
   state.bookings.push(booking);
  }
  const attendees=person?[]:booking.roster.map(p=>p.id);
  const slot={id:uid('slot'),bookingId:booking.id,date,start,end,kind:resource.kind,resourceId:resource.id,...(format?{format}:{}),coachId:input.coachId||null,...(input.supportCoachId?{supportCoachId:input.supportCoachId}:{}),coachPending:!input.coachId&&(!person||needsCoach(booking,resource.kind)),group:0,attendees,participants:attendees.length,trainingGoal:'strength'};
  if(resource.kind==='match'&&!input.supportCoachId){
   const active=new Set(state.bookings.filter(scheduledBooking).map(b=>b.id));
   const parallel=state.allocations.filter(a=>active.has(a.bookingId)&&a.kind==='match'&&a.date===date&&a.start<=start&&a.end>=end);
   const team=matchCrewAt(parallel,date,start);
   if(team.length&&(!input.coachId||team.includes(input.coachId)))writeStaff(slot,team);
  }
  if(person){
   // A free-cell drop creates the duty and transfers the person in one revision.
   // Check occupancy after releasing the source in the same transaction.
   if(booking.status==='waiting')booking.status='requested';
   state.allocations.push(slot);
   return peopleOperation(state,assignmentOperation(person,slot.id),{validateMove,fail});
  }
  validateMove(state,slot,{});state.allocations.push(slot);
  booking.leadCoachId=slot.coachId||null;
  if(!slot.coachId){booking.warnings=['coach_assignment_needed'];booking.status='requested';}
  return {booking,allocation:slot};
 };
 if(op.type==='createSession')return addSession(op.session||{},{demo:op.session?.demo===true});
 if(op.type==='placePerson'){
  const {person,resourceId,date,start}=op;
  if(!person?.id||!['player','coach'].includes(person.kind))fail('player_not_found');
  const source=person.sourceId&&state.allocations.find(a=>a.id===person.sourceId);
  if(person.sourceId&&!source)fail('slot_not_found');
  const home=person.kind==='player'?personInfo(state,person.id)?.booking:null;
  if(person.kind==='player'&&(!home||['declined','cancelled'].includes(home.status)))fail('player_not_found');
  const duration=source?source.end-source.start:60;
  const sourceBooking=source&&state.bookings.find(b=>b.id===source.bookingId);
  return addSession({resourceId,date,start,end:Number(start)+duration,title:home?.groupName||sourceBooking?.groupName,format:courtFormat(source,sourceBooking||home)},{person,booking:home,demo:Boolean(home?.demo||sourceBooking?.demo)});
 }
 if(op.type==='moveUnit'||op.type==='setSessionFormat'){
  const bookings=new Map(state.bookings.map(b=>[b.id,b]));
  const live=state.allocations.filter(a=>scheduledBooking(bookings.get(a.bookingId)));
  const slot=live.find(a=>a.id===op.id);if(!slot)fail('slot_not_found');
  if(op.type==='setSessionFormat'){
   if(!isTennis(slot.kind)||!['singles','doubles'].includes(op.format))fail('wrong_resource_type');
   slot.format=op.format;validateMove(state,slot,{});return {allocation:slot};
  }
  const other=op.swapId?live.find(a=>a.id===op.swapId):null;
  if(op.swapId&&!other)fail('slot_not_found');
  if(other===slot)return {allocation:slot};
  const position=s=>({resourceId:s.resourceId,date:s.date,start:s.start});
  const origin=position(slot),destination={resourceId:op.resourceId,date:op.date,start:Number(op.start)};
  if(other && (other.resourceId!==destination.resourceId||other.date!==destination.date||other.start!==destination.start))fail('revision_conflict');
  const changes=other?[[slot,destination],[other,origin]]:[[slot,destination]];
  const changed=new Set(changes.map(([s])=>s));
  const handoffs=[];
  for(const [s,to] of changes){
   const court=state.settings.resources.find(r=>r.active&&r.id===to.resourceId);
   if(!court)fail('wrong_resource_type');
   const duration=s.end-s.start;
   if(s.kind==='match'&&court.kind!=='match')handoffs.push({slot:s,previous:{...s}});
   if(isTennis(court.kind))s.format=destinationFormat(s,bookings.get(s.bookingId),court.kind);
   Object.assign(s,to,{end:to.start+duration,kind:court.kind});
   if(s.participants>sessionCapacity(court,bookings.get(s.bookingId),s))fail('capacity_conflict');
  }
  // When a shared pair leaves a match, the lead travels with the players.
  // The second supervisor continues covering the courts at the old time.
  for(const {slot:s,previous} of handoffs){
   const members=staffOf(previous),choice=op.travelCoach?.unitId===s.id?op.travelCoach.coachId:null;
   if(choice&&!members.includes(choice))fail('revision_conflict');
   const lead=choice||members[0],second=members.find(id=>id!==lead);
   if(!second)continue;
   const covered=live.filter(a=>a!==s&&a.kind==='match'&&overlaps(a,previous)&&staffOf(a).includes(second));
   if(!covered.length&&!choice)fail('one_coach_only');
   writeStaff(s,[lead]);
   for(const a of covered.filter(a=>overlaps(a,s)&&staffOf(a).includes(lead))){
    writeStaff(a,staffOf(a).filter(id=>id!==lead));changed.add(a);
   }
  }
  if(op.matchChoice){
   const entering=changes.map(([s])=>s).find(s=>s.id===op.matchChoice.unitId&&s.kind==='match');
   if(!entering)fail('revision_conflict');
   const peers=live.filter(s=>s!==entering&&s.kind==='match'&&overlaps(s,entering));
   const minute=Number(op.matchChoice.minute);
   if(!Number.isInteger(minute)||minute<entering.start||minute>=entering.end)fail('revision_conflict');
   const team=matchCrewAt(peers,entering.date,minute);
   if(team.length!==2||!entering.coachId)fail('revision_conflict');
   if(op.matchChoice.keep===true)writeStaff(entering,team);
   else{
    const replace=op.matchChoice.replace,lead=entering.coachId;
    if(!team.includes(replace)||team.includes(lead))fail('revision_conflict');
    for(const peer of peers.filter(a=>staffOf(a).includes(replace))){
     writeStaff(peer,staffOf(peer).map(id=>id===replace?lead:id));changed.add(peer);
    }
    writeStaff(entering,[lead,...team.filter(id=>id!==replace)]);
   }
  }
  for(const s of changed)validateMove(state,s,{});
  const hosts=new Set([...changed].flatMap(s=>[s.bookingId,...s.attendees.map(id=>personInfo(state,id)?.booking.id)]));
  refreshBookingStaff(state,state.bookings.filter(b=>hosts.has(b.id)));
  return {allocation:slot,swapped:other?.id||null};
 }
 if(op.type!=='seedDemo')fail('unknown_operation');
 const anchor=String(op.date||today());
 if(!/^\d{4}-\d{2}-\d{2}$/.test(anchor)||anchor<today()||anchor>addDays(today(),60)||addDays(anchor,0)!==anchor)fail('invalid_date');
 if(op.reset===true){
  // Remove only this demo set; visiting non-demo players keep their allocations.
  for(const b of state.bookings.filter(b=>b.demo&&[DEMO_BATCH,previousDemo].includes(b.demoBatch)))detachBookingPeople(state,b);
  state.bookings=state.bookings.filter(b=>!(b.demo&&[DEMO_BATCH,previousDemo].includes(b.demoBatch)));
 }
 const loaded=state.bookings.find(b=>b.demo&&b.demoBatch===DEMO_BATCH);
 if(loaded)return {demo:true,alreadyLoaded:true,date:loaded.demoAnchor};
 const coachIds=demoStaff.map((name,i)=>{
  const id='demo-coach-'+i;
  if(!state.settings.coaches.some(c=>c.id===id)){
   if(state.settings.coaches.length>=30)fail('invalid_coaches');
   state.settings.coaches.push({id,name:'DEMO · '+name,skills:['training','match','fitness','sand'],strengths:['technique','tactics','fitness'],languages:['en','de','es'],levels:['beginner','club','competition','performance'],days:[0,1,2,3,4,5,6],start:state.settings.open,end:state.settings.close,active:true,demo:true});
  }
  return id;
 });
 const chosen=new Set();let created=0,skipped=0;
 for(const [group,sample] of samples.entries()){
  const {kind,title,people}=sample,format=sample.format||'singles';
  const resource=state.settings.resources.find(r=>r.active&&r.kind===kind&&sessionCapacity(r,{}, {format})>=people.length&&!chosen.has(r.id));
  if(!resource){skipped+=14;continue;}
  chosen.add(resource.id);
  const booking=normalizeBooking({name:'DEMO · '+title,groupName:'DEMO · '+title,email:'demo@example.invalid',party:'group',plan:kind==='fitness'?'gym':'court',startDate:anchor,participants:people.length,rosterText:people.join('\n'),hours:1.5,format,level:'club',surface:resource.surface,coach:coachIds[sample.coach],windowStart:time(state.settings.open),windowEnd:time(state.settings.close),consent:true,demo:true},state,{allowStudio:true,allowInternal:true});
  // Stable booking IDs make a reset replace the same database rows on both hosts.
  booking.id='demo-court-day-'+group;
  if(state.bookings.some(b=>b.id===booking.id))fail('demo_conflict');
  booking.roster=makeRoster(booking,people.join('\n'));
  Object.assign(booking,{internal:true,demoBatch:DEMO_BATCH,demoAnchor:anchor,status:'confirmed',warnings:[],reference:'DEMO-'+anchor.replaceAll('-','')+'-'+(group+1)});
  booking.quote=quote(booking,state.settings);state.bookings.push(booking);
  for(let day=0;day<7;day++)for(const [block,start] of [[0,540],[1,900]]){
   const coach=coachIds[kind==='training'&&block===1?1-sample.coach:sample.coach];
   try{addSession({resourceId:resource.id,date:addDays(anchor,day),start,end:start+90,format,coachId:coach,supportCoachId:kind==='match'?coachIds[3]:null},{demo:true,booking});created++;}
   catch(error){if(!['court_conflict','coach_conflict','player_conflict','capacity_conflict','academy_capacity','invalid_window','match_team_full'].includes(error.code))throw error;skipped++;}
  }
  if(!state.allocations.some(a=>a.bookingId===booking.id))booking.status='waiting';
 }
 refreshBookingStaff(state,state.bookings.filter(b=>b.demoBatch===DEMO_BATCH));
 return {demo:true,created,skipped,date:anchor};
}
