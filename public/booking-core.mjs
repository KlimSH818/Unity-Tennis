import {courtKinds, staffOf, fitsMatchTeam, overlaps} from './court-rules.mjs';
/* The same allocation rules run in the browser preview and on the server. */
import {makeRoster,hydratePeople,personInfo,sessionsForBooking,detachBookingPeople,peopleOperation,scheduledBooking,sessionCapacity,needsCoach} from './people-core.mjs';
import {planningOperation} from './planning-operations.mjs';
export {hydratePeople,personInfo,sessionsForBooking};
export const VERSION=1;
export const MAX_PLAYERS_ON_SITE=20;
export const uid=(prefix='id')=>prefix+'_'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));
export const copy=value=>JSON.parse(JSON.stringify(value));
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const addDays=(date,days)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
export const weekday=date=>new Date(date+'T12:00:00Z').getUTCDay();
export const mins=time=>{const [h,m]=String(time).split(':').map(Number);return h*60+m;};
export const time=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
const clean=(v,max=200)=>String(v??'').trim().slice(0,max);
const fail=(code,message)=>{const error=new Error(message||code);error.code=code;throw error;};
export function initialState({demo=true,date=today()}={}){
 const state={version:VERSION,revision:0,bookings:[],allocations:[],media:{},audit:[],settings:{timezone:'Europe/Madrid',open:420,close:1260,slot:30,prices:{court:32,match:95,week:590,coach:45,currency:'EUR',provisional:true},fitnessCapacity:5,coaches:[
  {id:'vini',name:'Vinicius de Oliveira',skills:['training','match','fitness'],strengths:['technique','serve','fitness'],languages:['en','es'],levels:['beginner','club','competition','performance'],days:[1,2,3,4,5,6],start:480,end:1140,active:true},
  {id:'matias',name:'Matías Cáceres',skills:['training','match'],strengths:['tactics','mental','match'],languages:['en','es'],levels:['beginner','club','competition','performance'],days:[1,2,3,4,5,6],start:480,end:1140,active:true}
 ],resources:[...Array.from({length:5},(_,i)=>({id:'T'+(i+1),name:'T'+(i+1),kind:'training',surface:'clay',capacity:4,active:true})),...Array.from({length:5},(_,i)=>({id:'M'+(i+1),name:'M'+(i+1),kind:'match',surface:'clay',capacity:4,active:true})),{id:'FIT',name:'Fitness',kind:'fitness',surface:'indoor',capacity:5,active:true}]}};
 if(demo){
  const samples=[{name:'DEMO · TC Küstenwind',groupName:'TC Küstenwind · U16',party:'team',participants:8,plan:'week',level:'competition',startDate:date,windowStart:'08:00',windowEnd:'19:00',goals:['tactics'],fitness:true,coach:'auto'},
   {name:'DEMO · Match Group',groupName:'Match Group',party:'group',participants:4,plan:'match',level:'club',startDate:date,windowStart:'10:00',windowEnd:'18:00',goals:['match'],fitness:false,coach:'auto'},
   {name:'DEMO · Open Court',party:'individual',participants:2,plan:'court',level:'club',startDate:date,preferredTime:'17:00',windowStart:'16:00',windowEnd:'20:00',hours:1,goals:['practice'],fitness:false,coach:'none'}];
  samples.forEach((sample,i)=>{const booking=normalizeBooking({...sample,email:'demo@example.invalid',format:i===2?'singles':'doubles',ball:'yellow',surface:'clay',language:'en',days:1,weeks:1,consent:true,demo:true},state,{allowPast:true});booking.demo=true;booking.id='demo-'+i;booking.reference='DEMO-'+(i+1);booking.quote=quote(booking,state.settings);const assigned=allocate(state,booking);booking.status=assigned.ok?'confirmed':'waiting';booking.warnings=assigned.warnings;booking.leadCoachId=assigned.allocations.find(a=>a.kind!=='fitness'&&a.coachId)?.coachId||null;state.bookings.push(booking);if(assigned.ok)state.allocations.push(...assigned.allocations);});
 }
 return hydratePeople(state);
}
export function normalizeBooking(input,state,{allowPast=false,allowStudio=false,allowInternal=false,existing=null}={}){
 const plan=['court','match','week',...(allowStudio?['gym']:[])].includes(input.plan)?input.plan:fail('invalid_plan');
 const date=clean(input.startDate,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+'T12:00:00Z'))||addDays(date,0)!==date)fail('invalid_date');
 if(!allowPast&&date<today())fail('past_date');
 const name=clean(input.name,120),email=clean(input.email,254);if(!name||!((plan==='gym'||allowInternal)&&!email)&&!/^\S+@\S+\.\S+$/.test(email))fail('invalid_contact');
 const participants=Number(input.participants);if(!Number.isInteger(participants)||participants<1||participants>100)fail('invalid_participants');
 const start=mins(input.windowStart||'08:00'),end=mins(input.windowEnd||'19:00');if(!Number.isFinite(start)||!Number.isFinite(end)||start<state.settings.open||end>state.settings.close||end-start<(plan==='gym'?30:60)||start%30||end%30)fail('invalid_window');
 const format=['singles','doubles','drills'].includes(input.format)?input.format:'drills';if(!allowInternal&&format==='doubles'&&participants<4)fail('doubles_needs_four');
 const hours=Number(input.hours||1),days=Number(input.days||1),weeks=Number(input.weeks||1);if(![...(plan==='gym'?[.5]:[]),1,1.5,2,2.5,3,3.5,4].includes(hours)||!Number.isInteger(days)||days<1||days>7||!Number.isInteger(weeks)||weeks<1||weeks>4)fail('invalid_duration');
 if(input.consent!==true&&input.consent!=='accepted')fail('consent_required');
 if(['club','team'].includes(input.party)&&!clean(input.groupName,120))fail('missing_group_name');
 const booking={id:existing?.id||uid('bk'),requestId:/^rq_[a-zA-Z0-9-]{12,80}$/.test(input.requestId||'')?input.requestId:null,reference:'UT-'+Math.random().toString(36).slice(2,8).toUpperCase(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),name,email,phone:clean(input.phone,50),party:['individual','group','team','club'].includes(input.party)?input.party:'individual',groupName:clean(input.groupName,120),participants,plan,startDate:date,days,weeks,hours,format,level:['beginner','club','competition','performance'].includes(input.level)?input.level:'club',ageBand:['u10','u14','u18','adult','mixed'].includes(input.ageBand)?input.ageBand:'adult',rating:clean(input.rating,70),hand:['right','left','mixed'].includes(input.hand)?input.hand:'mixed',surface:['clay','hard','any'].includes(input.surface)?input.surface:'clay',ball:['red','orange','green','yellow'].includes(input.ball)?input.ball:'yellow',goals:Array.isArray(input.goals)?input.goals.filter(g=>['technique','tactics','serve','fitness','mental','match','practice'].includes(g)):[],language:['en','de','es','ar','ru','any'].includes(input.language)?input.language:'any',strictLanguage:input.strictLanguage===true,coach:input.coach==='none'&&['court','gym'].includes(plan)?'none':state.settings.coaches.some(c=>c.id===input.coach)?input.coach:'auto',strictCoach:input.strictCoach===true,preferredResource:state.settings.resources.some(r=>r.id===input.preferredResource)?input.preferredResource:'auto',preferredTime:/^\d{2}:\d{2}$/.test(input.preferredTime||'')?input.preferredTime:'09:00',windowStart:time(start),windowEnd:time(end),fitness:plan==='week'||input.fitness===true,notes:clean(input.notes,2000),consent:true,locale:['en','de','es','ar','ru'].includes(input.locale)?input.locale:'en',demo:input.demo===true};
 if(typeof input.rosterText==='string'&&input.rosterText.split(/\r?\n/).filter(s=>s.trim()).length>participants)fail('invalid_roster');
 booking.roster=makeRoster(booking,input.rosterText,existing?.roster||[]);booking.trainingGoal=['strength','conditioning','mobility'].includes(input.trainingGoal)?input.trainingGoal:'strength';return booking;
}
export function quote(booking,settings){
 if(booking.plan==='gym')return {base:0,coaching:0,total:0,currency:'EUR',provisional:true,unpriced:true,courts:0,units:booking.participants};
 const p=settings.prices,perCourt=booking.format==='doubles'?4:2,courts=Math.ceil(booking.participants/perCourt);
 const base=booking.plan==='court'?p.court*booking.hours*courts*booking.days:booking.plan==='match'?p.match*booking.participants*booking.days:p.week*booking.participants*booking.weeks;
 const coaching=booking.plan==='court'&&booking.coach!=='none'?p.coach*booking.hours*courts*booking.days:0;
 return {base,coaching,total:Math.round((base+coaching)*100)/100,currency:p.currency,provisional:true,courts,units:booking.plan==='court'?booking.hours*courts*booking.days:booking.participants*(booking.plan==='week'?booking.weeks:booking.days)};
}
const activeAllocations=state=>state.allocations.filter(a=>scheduledBooking(state.bookings.find(b=>b.id===a.bookingId)));
function fitsCapacity(slot,allocations,count,limit,resourceId=null){
 const sessions=allocations.filter(a=>a.date===slot.date&&overlap(a,slot)&&(!resourceId||a.resourceId===resourceId));
 // Occupancy can only increase when a session starts. Adjacent sessions do not overlap.
 const starts=new Set([slot.start,...sessions.map(a=>Math.max(a.start,slot.start))]);
 for(const point of starts){
  const occupied=sessions.reduce((sum,a)=>sum+(a.start<=point&&point<a.end?a.participants:0),0);
  if(occupied+count>limit)return false;
 }
 return true;
}
function resourceFree(resource,slot,allocations,count){
 if(resource.kind==='fitness'){
  const staffed=slot.coachId||slot.staffed;
  if(staffed && allocations.some(a=>a.resourceId===resource.id&&a.coachId&&overlaps(a,slot)))return false;
  return fitsCapacity(slot,allocations,count,Math.min(resource.capacity,5),resource.id);
 }
 return !allocations.some(a=>a.date===slot.date&&a.resourceId===resource.id&&overlap(a,slot));
}
function canSchedule(resource,slot,allocations,count){
 return resourceFree(resource,slot,allocations,count)&&fitsCapacity(slot,allocations,count,MAX_PLAYERS_ON_SITE);
}
function coachFree(coach,slot,allocations){return coach.active&&coach.days.includes(weekday(slot.date))&&slot.start>=coach.start&&slot.end<=coach.end&&!allocations.some(a=>staffOf(a).includes(coach.id)&&overlaps(a,slot)&&!(slot.kind==='match'&&a.kind==='match'))&&fitsMatchTeam(slot,allocations,[coach.id]);}
function groupFree(bookingId,group,slot,allocations){return !allocations.some(a=>a.date===slot.date&&overlap(a,slot)&&(Array.isArray(slot.attendees)&&Array.isArray(a.attendees)?slot.attendees.some(id=>a.attendees.includes(id)):a.bookingId===bookingId&&(a.kind==='fitness'||slot.kind==='fitness'||a.group===group)));}
export function allocate(state,booking){
 if(booking.plan==='gym')return allocateStudio(state,booking);
 const all=activeAllocations(state).filter(a=>a.bookingId!==booking.id),generated=[],warnings=[];
 const maxPeople=booking.format==='doubles'?4:2;
 const groups=Array.from({length:Math.ceil(booking.participants/maxPeople)},(_,i)=>Math.min(maxPeople,booking.participants-i*maxPeople));
 const dates=[];if(booking.plan==='week'){let date=booking.startDate;while(dates.length<5*booking.weeks&&dates.length<20){if([1,2,3,4,5].includes(weekday(date)))dates.push(date);date=addDays(date,1);}}else for(let i=0;i<booking.days;i++)dates.push(addDays(booking.startDate,i));
 const kind=booking.plan==='match'?'match':booking.plan==='week'?'training':state.settings.resources.find(r=>r.id===booking.preferredResource)?.kind==='match'?'match':'training';
 const resources=state.settings.resources.filter(r=>r.active&&r.kind===kind&&(booking.surface==='any'||r.surface===booking.surface)).sort((a,b)=>(a.id===booking.preferredResource?-1:b.id===booking.preferredResource?1:a.id.localeCompare(b.id)));
 const duration=booking.plan==='court'?booking.hours*60:120;
 const coaches=state.settings.coaches.filter(c=>c.active&&c.skills.includes(kind)&&c.levels.includes(booking.level)&&(!booking.strictLanguage||c.languages.includes(booking.language))&&(!booking.strictCoach||booking.coach==='auto'||c.id===booking.coach)).sort((a,b)=>(a.id===booking.coach?-100:0)-(b.id===booking.coach?-100:0)+(a.languages.includes(booking.language)?-10:0)-(b.languages.includes(booking.language)?-10:0)-3*(a.strengths||[]).filter(g=>booking.goals.includes(g)).length+3*(b.strengths||[]).filter(g=>booking.goals.includes(g)).length);
 if(!resources.length)return {ok:false,allocations:[],warnings:['surface_unavailable']};
 const starts=[];for(let s=mins(booking.windowStart);s+duration<=mins(booking.windowEnd);s+=30)starts.push(s);starts.sort((a,b)=>Math.abs(a-mins(booking.preferredTime))-Math.abs(b-mins(booking.preferredTime))||a-b);
 for(const date of dates){
  const fitnessDay=booking.fitness&&(booking.plan!=='week'||[0,2,4].includes(dates.indexOf(date)%5));
  let tennisLatestEnd=mins(booking.windowEnd);
  // Reserve enough room for fitness before preferring a late court time.
  if(fitnessDay){
   const gyms=state.settings.resources.filter(r=>r.active&&r.kind==='fitness'),capacity=Math.min(MAX_PLAYERS_ON_SITE,Math.min(5,Math.max(...gyms.map(r=>r.capacity),1))),chunks=[];
   for(let n=booking.participants;n>0;n-=capacity)chunks.push(Math.min(n,capacity));
   let feasible=false;
   for(let candidate=mins(booking.windowEnd)-chunks.length*60;candidate>=mins(booking.windowStart)+duration;candidate-=30){
    const trial=[];let valid=true;
    for(let group=0;group<chunks.length;group++){const slot={date,start:candidate+group*60,end:candidate+(group+1)*60,kind:'fitness'},taken=[...all,...generated,...trial],resource=gyms.find(r=>canSchedule(r,{...slot,staffed:true},taken,chunks[group])),coach=state.settings.coaches.find(c=>c.skills.includes('fitness')&&coachFree(c,slot,taken));if(!resource||!coach){valid=false;break;}trial.push({...slot,resourceId:resource.id,coachId:coach.id,participants:chunks[group]});}
    if(valid){feasible=true;tennisLatestEnd=candidate;break;}
   }
   if(!feasible)return {ok:false,allocations:[],warnings:['fitness_unavailable']};
  }
  for(let group=0;group<groups.length;group++){
   let found=null;
   for(const start of starts){
    const attendees=booking.roster.slice(group*maxPeople,group*maxPeople+groups[group]).map(p=>p.id);const slot={date,start,end:start+duration,kind,attendees};if(slot.end>tennisLatestEnd)continue;const taken=[...all,...generated];if(!groupFree(booking.id,group,slot,taken))continue;
    const coach=booking.coach==='none'?null:coaches.find(c=>coachFree(c,slot,taken));if(booking.coach!=='none'&&!coach)continue;
    const resource=resources.find(r=>r.capacity>=groups[group]&&canSchedule(r,slot,taken,groups[group]));if(!resource)continue;
    found={id:uid('slot'),bookingId:booking.id,date,start,end:start+duration,resourceId:resource.id,coachId:coach?.id||null,kind,format:booking.format==='doubles'?'doubles':'singles',group,attendees,participants:groups[group]};
    if(kind==='match'&&coach){
     const partner=coaches.find(c=>c.id!==coach.id&&coachFree(c,slot,taken)&&fitsMatchTeam(slot,taken,[coach.id,c.id]));
     if(partner)found.supportCoachId=partner.id;
    }
    break;
   }
   if(!found)return {ok:false,allocations:[],warnings:[booking.coach!=='none'&&!coaches.length?'coach_unavailable':'no_capacity']};
   generated.push(found);
  }
  if(fitnessDay){
   const fitness=state.settings.resources.filter(r=>r.active&&r.kind==='fitness');const chunks=[];const cap=Math.min(MAX_PLAYERS_ON_SITE,Math.min(5,Math.max(...fitness.map(r=>r.capacity),1)));for(let n=booking.participants;n>0;n-=cap)chunks.push(Math.min(n,cap));
   for(let group=0;group<chunks.length;group++){
    let found=null;const daily=generated.filter(a=>a.date===date),earliest=Math.max(...daily.map(a=>a.end),mins(booking.windowStart));
    for(let start=earliest;start+60<=mins(booking.windowEnd);start+=30){const attendees=booking.roster.slice(group*cap,group*cap+chunks[group]).map(p=>p.id);const slot={date,start,end:start+60,kind:'fitness',attendees},taken=[...all,...generated];if(!groupFree(booking.id,group,slot,taken))continue;const resource=fitness.find(r=>canSchedule(r,{...slot,staffed:true},taken,chunks[group]));if(!resource)continue;const coach=state.settings.coaches.find(c=>c.skills.includes('fitness')&&coachFree(c,slot,taken));if(!coach)continue;found={id:uid('slot'),bookingId:booking.id,date,start,end:start+60,resourceId:resource.id,coachId:coach.id,kind:'fitness',group,attendees,participants:chunks[group]};break;}
    if(!found)return {ok:false,allocations:[],warnings:['fitness_unavailable']};generated.push(found);
   }
  }
 }
 if(booking.coach!=='auto'&&booking.coach!=='none'&&generated.some(a=>a.kind!=='fitness'&&a.coachId!==booking.coach))warnings.push('coach_alternative');
 if(booking.language!=='any'&&generated.some(a=>a.coachId&&!state.settings.coaches.find(c=>c.id===a.coachId)?.languages.includes(booking.language)))warnings.push('language_to_confirm');
 return {ok:true,allocations:generated,warnings};
}
function allocateStudio(state,booking){
 const existing=activeAllocations(state).filter(a=>a.bookingId!==booking.id),generated=[];
 const studios=state.settings.resources.filter(r=>r.active&&r.kind==='fitness');
 if(!studios.length)return {ok:false,allocations:[],warnings:['fitness_unavailable']};
 const capacity=Math.min(MAX_PLAYERS_ON_SITE,Math.min(5,Math.max(...studios.map(r=>r.capacity)))),duration=booking.hours*60;
 const coaches=state.settings.coaches.filter(c=>c.active&&c.skills.includes('fitness')&&(!booking.strictCoach||booking.coach==='auto'||c.id===booking.coach)).sort((a,b)=>(a.id===booking.coach?-1:0)-(b.id===booking.coach?-1:0));
 for(let day=0;day<booking.days;day++)for(let offset=0;offset<booking.participants;offset+=capacity){
  const count=Math.min(capacity,booking.participants-offset),attendees=booking.roster.slice(offset,offset+count).map(p=>p.id),starts=[];
  for(let start=mins(booking.windowStart);start+duration<=mins(booking.windowEnd);start+=30)starts.push(start);
  starts.sort((a,b)=>Math.abs(a-mins(booking.preferredTime))-Math.abs(b-mins(booking.preferredTime))||a-b);let found;
  for(const start of starts){const slot={date:addDays(booking.startDate,day),start,end:start+duration,kind:'fitness',attendees},taken=[...existing,...generated],studio=studios.find(r=>canSchedule(r,{...slot,staffed:booking.coach!=='none'},taken,count)),coach=coaches.find(c=>coachFree(c,slot,taken));if(!studio||booking.coach!=='none'&&!coach||!groupFree(booking.id,offset/capacity,slot,taken))continue;found={...slot,id:uid('slot'),bookingId:booking.id,resourceId:studio.id,coachId:booking.coach==='none'?null:coach.id,group:offset/capacity,participants:count,trainingGoal:booking.trainingGoal};break;}
  if(!found)return {ok:false,allocations:[],warnings:['fitness_unavailable']};generated.push(found);
 }
 return {ok:true,allocations:generated,warnings:[]};
}
export function validateMove(state,allocation,patch){
 const next={...allocation,...patch};const resource=state.settings.resources.find(r=>r.id===next.resourceId&&r.active);if(!resource||resource.kind!==next.kind)fail('wrong_resource_type');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||addDays(next.date,0)!==next.date||!Number.isFinite(next.start)||!Number.isFinite(next.end)||next.start%30||next.end%30||next.end<=next.start||next.start<state.settings.open||next.end>state.settings.close)fail('invalid_window');
 const booking=state.bookings.find(b=>b.id===next.bookingId);if(!booking)fail('booking_not_found');
 const others=activeAllocations(state).filter(a=>a.id!==next.id);
 if(next.participants>sessionCapacity(resource,booking,next))fail('capacity_conflict');
 if(!resourceFree(resource,next,others,next.participants))fail('court_conflict');
 if(!fitsCapacity(next,others,next.participants,MAX_PLAYERS_ON_SITE))fail('academy_capacity');
 if(!groupFree(next.bookingId,next.group,next,others))fail('player_conflict');
 const people=(next.attendees||[]).map(id=>personInfo(state,id)).filter(Boolean);
 const staff=staffOf(next);
 if(staff.length>(next.kind==='match'?2:1)||!fitsMatchTeam(next,others))fail(next.kind==='match'?'match_team_full':'one_coach_only');
 for(const id of staff){const coach=state.settings.coaches.find(c=>c.id===id);if(!coach||!coach.skills.includes(next.kind)||!coachFree(coach,next,others)||people.some(p=>next.kind!=='fitness'&&!coach.levels.includes(p.booking.level)||p.booking.strictLanguage&&p.booking.language!=='any'&&!coach.languages.includes(p.booking.language)))fail('coach_conflict');}
 if(!staff.length&&needsCoach(booking,next.kind)&&!next.coachPending)fail('coach_required');
 if(people.some(p=>next.kind!=='fitness'&&p.booking.ball!==booking.ball))fail('ball_conflict');

 return next;
}
export function applyOperation(original,operation){
 const state=hydratePeople(copy(original)),now=new Date().toISOString();let result={};
 if(['createSession','seedDemo','placePerson','moveUnit','setSessionFormat'].includes(operation.type)){
  result=planningOperation(state,operation,{normalizeBooking,makeRoster,quote,validateMove,detachBookingPeople,uid,today,addDays,time,fail});
 }else if(['assignCoach','transferPlayer','renameRoster'].includes(operation.type)){
  result=peopleOperation(state,operation,{fail,validateMove});
 }else if(operation.type==='create'||operation.type==='createStudio'){
  if(operation.booking?.requestId){const existing=state.bookings.find(b=>b.requestId===operation.booking.requestId);if(existing)return {state,result:{booking:existing,allocations:state.allocations.filter(a=>a.bookingId===existing.id)}};}
  const booking=normalizeBooking(operation.type==='createStudio'?{...operation.booking,plan:'gym',consent:true}:operation.booking,state,{allowStudio:operation.type==='createStudio'});const assigned=allocate(state,booking);booking.quote=quote(booking,state.settings);booking.status=assigned.ok?'requested':'waiting';booking.warnings=assigned.warnings;booking.leadCoachId=assigned.allocations.find(a=>a.kind!=='fitness'&&a.coachId)?.coachId||null;state.bookings.push(booking);if(assigned.ok)state.allocations.push(...assigned.allocations);result={booking,allocations:assigned.allocations};
 }else if(operation.type==='addFitness'){
  const booking=state.bookings.find(b=>b.id===operation.bookingId);if(!booking||!['requested','confirmed'].includes(booking.status))fail('booking_not_found');
  const date=clean(operation.date,10),participants=Number(operation.participants||booking.participants);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||addDays(date,0)!==date||!Number.isInteger(participants)||participants<1||participants>booking.participants)fail('invalid_participants');
  const hours=Number(operation.hours||1),duration=hours*60;if(![.5,1,1.5,2].includes(hours))fail('invalid_duration');
  const preferredCoach=operation.coach||'auto',trainingGoal=['strength','conditioning','mobility'].includes(operation.trainingGoal)?operation.trainingGoal:'strength';
  const starts=[];for(let start=state.settings.open;start+duration<=state.settings.close;start+=30)starts.push(start);const preferred=Number(operation.start??540);starts.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)||a-b);
  let found;const taken=activeAllocations(state);
  for(const start of starts){const slot={date,start,end:start+duration,kind:'fitness',attendees:booking.roster.slice(0,participants).map(p=>p.id)};if(!groupFree(booking.id,0,slot,taken))continue;const resource=state.settings.resources.find(r=>r.kind==='fitness'&&r.active&&canSchedule(r,{...slot,staffed:true},taken,participants)),coach=state.settings.coaches.find(c=>c.skills.includes('fitness')&&(preferredCoach==='auto'||c.id===preferredCoach)&&coachFree(c,slot,taken));if(!resource||!coach)continue;found={...slot,id:uid('slot'),bookingId:booking.id,resourceId:resource.id,coachId:coach.id,group:0,participants,trainingGoal};break;}
  if(!found)fail('fitness_unavailable');state.allocations.push(found);result={allocation:found};
 }else if(operation.type==='move'){
  const index=state.allocations.findIndex(a=>a.id===operation.id);if(index<0)fail('slot_not_found');const p=operation.patch||{};const allowed={date:p.date,start:Number(p.start),end:Number(p.end),resourceId:clean(p.resourceId,40),coachId:p.coachId||null};state.allocations[index]=validateMove(state,state.allocations[index],allowed);result={allocation:state.allocations[index]};
 }else if(operation.type==='status'){
  const booking=state.bookings.find(b=>b.id===operation.id);if(!booking)fail('booking_not_found');if(!['requested','confirmed','cancelled','declined','waiting'].includes(operation.status))fail('invalid_status');
  if(['requested','confirmed'].includes(operation.status)&&!sessionsForBooking(state,booking.id).length)fail('allocation_required');
  // Reactivating a cancelled request must go through reallocation to check conflicts.
  if(['cancelled','declined'].includes(booking.status)&&['requested','confirmed'].includes(operation.status))fail('reallocate_required');
  if(operation.status==='confirmed'&&sessionsForBooking(state,booking.id).some(a=>a.coachPending))fail('coach_required');
  booking.status=operation.status;booking.updatedAt=now;if(['cancelled','declined','waiting'].includes(booking.status))detachBookingPeople(state,booking);result={booking};
 }else if(operation.type==='reallocate'){
  const index=state.bookings.findIndex(b=>b.id===operation.id);if(index<0)fail('booking_not_found');const old=state.bookings[index],patch=operation.patch||{};
  detachBookingPeople(state,old);
  const booking={...normalizeBooking({...old,...patch,consent:true},state,{allowPast:true,allowStudio:old.plan==='gym',allowInternal:old.internal===true,existing:old}),id:old.id,reference:old.reference,createdAt:old.createdAt,demo:old.demo,internal:old.internal===true,demoBatch:old.demoBatch,demoAnchor:old.demoAnchor};const assigned=allocate(state,booking);if(!assigned.ok&&operation.keepExisting!==false)fail(assigned.warnings[0]);booking.quote=quote(booking,state.settings);booking.status=assigned.ok?'requested':'waiting';booking.warnings=assigned.warnings;booking.leadCoachId=assigned.allocations.find(a=>a.kind!=='fitness'&&a.coachId)?.coachId||null;state.bookings[index]=booking;state.allocations=state.allocations.filter(a=>a.bookingId!==booking.id);if(assigned.ok)state.allocations.push(...assigned.allocations);result={booking,allocations:assigned.allocations};
 }else if(operation.type==='settings'){
  const s=operation.settings;if(!s||!Array.isArray(s.resources)||!Array.isArray(s.coaches))fail('invalid_settings');
  const open=Number(s.open),close=Number(s.close);if(!Number.isInteger(open)||!Number.isInteger(close)||open<0||close>1440||close-open<120)fail('invalid_window');
  if(!['court','match','week','coach'].every(k=>Number.isFinite(Number(s.prices?.[k]))&&Number(s.prices[k])>=0&&Number(s.prices[k])<100000))fail('invalid_prices');
  const resources=s.resources.map(r=>({id:clean(r.id,30),name:clean(r.name,80),kind:courtKinds.includes(r.kind)?r.kind:fail('wrong_resource_type'),surface:['clay','hard','indoor','sand'].includes(r.surface)?r.surface:'clay',capacity:Number(r.capacity),active:r.active!==false}));
  for(const kind of ['training','match']){
   const count=rows=>rows.filter(r=>r.active&&r.kind===kind).length;
   if(count(resources)>Math.max(5,count(state.settings.resources)))fail('court_limit');
  }
  if(resources.length>30||new Set(resources.map(r=>r.id)).size!==resources.length||resources.some(r=>!r.id||!r.name||!Number.isInteger(r.capacity)||r.capacity<1||r.capacity>100))fail('invalid_resources');
  if(resources.some(r=>r.capacity>Math.max(r.kind==='fitness'?5:r.kind==='sand'?2:4, state.settings.resources.find(old=>old.id===r.id)?.capacity||0)))fail('invalid_resources');
  const coaches=s.coaches.map(c=>({id:clean(c.id,40),name:clean(c.name,100),skills:(c.skills||[]).filter(k=>courtKinds.includes(k)),strengths:(c.strengths||[]).filter(k=>['technique','tactics','serve','fitness','mental','match'].includes(k)),languages:(c.languages||[]).filter(k=>['en','de','es','ar','ru','pt','fr'].includes(k)),levels:(c.levels||[]).filter(k=>['beginner','club','competition','performance'].includes(k)),days:(c.days||[]).map(Number).filter(k=>Number.isInteger(k)&&k>=0&&k<=6),start:Number(c.start),end:Number(c.end),active:c.active!==false}));
  if(coaches.length>30||new Set(coaches.map(c=>c.id)).size!==coaches.length||coaches.some(c=>!c.id||!c.name||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.end<=c.start||c.start<0||c.end>1440))fail('invalid_coaches');
  const active=activeAllocations(state);
  if(active.some(a=>a.supportCoachId&&!coaches.some(c=>c.id===a.supportCoachId&&c.active&&c.skills.includes('match')&&c.days.includes(weekday(a.date))&&c.start<=a.start&&a.end<=c.end)))fail('settings_affect_reservations');
  if(active.some(a=>{const r=resources.find(r=>r.id===a.resourceId);const c=coaches.find(c=>c.id===a.coachId);return !r?.active||r.kind!==a.kind||r.capacity<a.participants||a.start<open||a.end>close||(a.coachId&&(!c?.active||!c.skills.includes(a.kind)||a.kind!=='fitness'&&(a.attendees||[]).some(id=>!c.levels.includes(personInfo(state,id)?.booking.level))||!c.days.includes(weekday(a.date))||a.start<c.start||a.end>c.end));}))fail('settings_affect_reservations');
  if(active.some(a=>{const r=resources.find(r=>r.id===a.resourceId);return r.kind==='fitness'&&!resourceFree(r,a,active.filter(x=>x.id!==a.id),a.participants);}))fail('settings_affect_reservations');
  state.settings={...state.settings,open,close,resources,coaches,prices:{court:Number(s.prices.court),match:Number(s.prices.match),week:Number(s.prices.week),coach:Number(s.prices.coach),currency:'EUR',provisional:true}};result={settings:state.settings};
 }else if(operation.type==='media'){
  const key=clean(operation.key,60);if(!/^[a-z0-9-]+$/.test(key))fail('invalid_media');
  if(operation.reset)delete state.media[key];else{const url=clean(operation.url,2000);if(!/^(https:\/\/|\/assets\/|\/api\/media\/|local-media:local-)/.test(url))fail('invalid_media_url');state.media[key]={url,alt:clean(operation.alt,250),position:/^\d{1,3}% \d{1,3}%$/.test(operation.position||'')?operation.position:'50% 50%',updatedAt:now};}result={media:state.media};
 }else fail('unknown_operation');
 state.revision=(original.revision||0)+1;state.audit=[{id:uid('log'),at:now,type:operation.type,target:result.booking?.reference||(result.allocation?state.bookings.find(b=>b.id===result.allocation.bookingId)?.reference:null)||operation.key||operation.id||'settings'},...state.audit].slice(0,100);
 return {state,result};
}
export function publicState(state){return {version:state.version,revision:state.revision,settings:state.settings,media:state.media,allocations:state.allocations.map(({id,date,start,end,resourceId,coachId,kind,participants,supportCoachId,format})=>({id,date,start,end,resourceId,coachId,kind,participants,supportCoachId:supportCoachId||null,...(format?{format}:{})})),bookingCount:state.bookings.length};}
