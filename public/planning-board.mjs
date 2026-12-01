import {personInfo,today,addDays,time,mins,uid,applyOperation} from './booking-core.mjs';
import {assignmentOperation,scheduledBooking as active,sessionCapacity} from './people-core.mjs';
import {safeText as e,errorText} from './academy-store.mjs';
import {enableTouchDrag} from './planner-touch.mjs';
import {planningControls} from './admin-shell.mjs';
import {courtFormat, destinationFormat, courtKinds, isTennis, matchCrewAt, staffOf} from './court-rules.mjs';
import {DEMO_BATCH,previousDemo} from './planning-operations.mjs';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
let selection=null,peopleOpen=false,personQuery='',area='all',pending=false;
const dragData=data=>e(JSON.stringify(data));
const displayName=name=>String(name).replace(/^DEMO · /,'');
const initials=name=>displayName(name).split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('');
const personName=(state,id,c)=>{const p=personInfo(state,id);return p?.name||`${c.player} ${(p?.index||0)+1}`;};
function personChip(ctx,id,sourceId=null){
 const {state,c}=ctx,p=personInfo(state,id),selected=selection?.kind==='player'&&selection.id===id&&selection.sourceId===sourceId;
 return `<button type="button" class="person-chip ${selected?'is-selected':''}" draggable="true" data-person-chip data-drag="${dragData({kind:'player',id,sourceId})}"${sourceId?` data-target-session="${sourceId}" data-swap-player="${id}"`:''} aria-pressed="${selected}" aria-label="${e(personName(state,id,c))} · ${e(c.selectFor)}"><i aria-hidden="true">${e(initials(personName(state,id,c)))}</i><span>${e(personName(state,id,c))}${!sourceId?`<small>${e(displayName(p?.booking.groupName||p?.booking.name||''))}</small>`:''}</span><b aria-hidden="true">${selected?'✓':'⠿'}</b></button>`;
}
function coachChip(coach,c,sourceId=null,sourceAt=null){return `<button type="button" class="coach-chip ${selection?.kind==='coach'&&selection.id===coach.id&&selection.sourceId===sourceId?'is-selected':''}" draggable="true" data-coach-chip data-drag="${dragData({kind:'coach',id:coach.id,sourceId,sourceAt})}"${sourceId?` data-target-session="${e(sourceId)}"`:''} aria-pressed="${selection?.kind==='coach'&&selection.id===coach.id&&selection.sourceId===sourceId}" title="${e(coach.name)}"><i aria-hidden="true">${e(initials(coach.name))}</i><span>${e(displayName(coach.name))}</span>${coach.id.startsWith('demo-coach-')?'<small>DEMO</small>':''}</button>`;}
const mime = 'application/unity-person';
const extraTimes = new Map();
const groupLabel = (c,kind) => kind==='match'?c.matchArea:c[kind];
const groupRule = {training:'trainingRule',match:'matchRule',fitness:'fitnessRule',sand:'sandRule'};

function unitCard(s, court, ctx) {
 const {state,c}=ctx;
 const booking=state.bookings.find(b=>b.id===s.bookingId);
 const title=displayName(booking.groupName||booking.name);
 const capacity=sessionCapacity(court,booking,s), format=courtFormat(s,booking);
 const coach=state.settings.coaches.find(v=>v.id===s.coachId);
 const quickCoach=court.kind==='match'?'':`<label class="day-choose-coach" title="${e(c.coachFor+' '+court.name)}"><span aria-hidden="true">⌄</span><select data-unit-coach="${e(s.id)}" aria-label="${e(c.coachFor+' '+court.name+' · '+time(s.start))}"><option value="">${e(c.removeCoach)}</option>${state.settings.coaches.filter(v=>v.active&&v.skills.includes(court.kind)).map(v=>`<option value="${e(v.id)}"${v.id===s.coachId?' selected':''}>${e(displayName(v.name))}</option>`).join('')}</select></label>`;
 const piece={kind:'unit',id:s.id,sourceId:s.id};
 const picked=selection?.kind==='unit'&&selection.id===s.id;
 const options=isTennis(court.kind)?`<select class="day-format" data-format="${e(s.id)}" aria-label="${e(c.format+' · '+court.name)}">${['singles','doubles'].map(k=>`<option value="${k}"${format===k?' selected':''}>${e(c[k])}</option>`).join('')}</select>`:'';
 return `<article class="day-unit${picked?' is-selected':''}" data-target-session="${e(s.id)}">
   <div class="day-unit-head"><button type="button" class="day-grip" draggable="true" data-drag="${dragData(piece)}" data-unit-grip="${e(s.id)}" aria-pressed="${picked}" aria-label="${e(c.moveUnitLabel+' · '+title)}" title="${e(c.moveUnitLabel)}"><span aria-hidden="true">⠿</span><strong>${e(title)}</strong></button><button class="day-details" data-open-slot="${e(s.id)}" aria-label="${e(c.openDetails+' · '+title)}">•••</button></div>
   <div class="day-unit-meta"><bdi>${time(s.start)}–${time(s.end)}</bdi>${options}<span aria-label="${e(c.playerCountLabel)}">${s.participants}/${capacity}</span></div>
   ${court.kind==='match'?'':`<div class="day-person-line"><span>${e(c.assignedCoach)}</span>${coach?coachChip(coach,c,s.id):`<span class="day-missing">${e(c.removeCoach)}</span>`}${quickCoach}</div>`}
   <div class="day-roster">${s.attendees.map(id=>personChip(ctx,id,s.id)).join('')}${s.participants<capacity?`<button class="day-add-player" data-assign-target="${e(s.id)}" aria-label="${e(c.addPlayers+' · '+court.name)}">＋ ${e(c.player)}</button>`:''}</div>
   ${selection && selection.sourceId!==s.id?`<button class="day-place" data-assign-target="${e(s.id)}">${e(selection.kind==='unit'?c.exchangeUnits:c.assignHere)}</button>`:''}
  </article>`;
}
function matchTeam(sessions, minute, ctx) {
 const {date,c,state}=ctx;
 const active=sessions.filter(s=>s.kind==='match'&&s.start<=minute&&minute<s.end);
 const ids=matchCrewAt(active,date,minute),coaches=state.settings.coaches.filter(v=>v.active&&v.skills.includes('match'));
 if(!active.length)return `<span class="day-no-match">${e(c.noMatch)}</span>`;
 return [0,1].map(i=>{
  const id=ids[i],slot=active.find(s=>staffOf(s).includes(id))||active[0];
  const coach=coaches.find(row=>row.id===id);
  return `<div class="day-team-seat" data-team-seat="${e(slot.id)}" data-team-time="${minute}" data-replace="${e(id||'')}">
   ${coach?coachChip(coach,c,slot.id,minute):`<span class="day-team-open">${e(c.assignedCoach)} ${i+1}</span>`}
   <select data-team-select="${e(slot.id)}" data-replace="${e(id||'')}" aria-label="${e(c.matchTeam+' · '+time(minute)+' · '+(i+1))}">
    <option value="">${e(c.removeCoach)}</option>${coaches.filter(v=>v.id===id||!ids.includes(v.id)).map(v=>`<option value="${e(v.id)}"${v.id===id?' selected':''}>${e(displayName(v.name))}</option>`).join('')}</select></div>`;
 }).join('');
}
function courtMatrix(resources, sessions, times, ctx) {
 const {c,date}=ctx;
 const heading=new Intl.DateTimeFormat(ctx.lang,{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Madrid'}).format(new Date(date+'T12:00:00Z'));
 const sections=courtKinds.filter(kind=>(area==='all'||area===kind)&&resources.some(r=>r.kind===kind));
 return `<div class="day-matrix-wrap" tabindex="0" aria-label="${e(c.assignments)}"><table class="day-matrix" data-court-day>
 <caption>${e(heading)}</caption><thead><tr><th scope="col">${e(c.resource)}</th>${times.map(m=>`<th scope="col"><bdi>${time(m)}</bdi></th>`).join('')}</tr></thead>
 ${sections.map(kind=>{
   const courts=resources.filter(r=>r.kind===kind);
   const body=courts.map(r=>`<tr class="court-line ${kind}" data-fixed-court="${e(r.id)}"><th scope="row">${e(r.name)}</th>${times.map(minute=>{
    const atCourt=sessions.filter(s=>s.resourceId===r.id);
    const live=atCourt.filter(s=>s.start<=minute&&minute<s.end);
    const next=atCourt.filter(s=>s.start>minute).sort((a,b)=>a.start-b.start)[0];
    const availability=next?c.freeUntil+' '+time(next.start):c.freeCourt;
    return `<td data-court="${e(r.id)}" data-minute="${minute}">${live.length?live.map(s=>s.start===minute?unitCard(s,r,ctx):`<button class="day-running" data-target-session="${e(s.id)}" data-open-slot="${e(s.id)}">${e(c.inProgress)} · ${time(s.start)}–${time(s.end)}</button>`).join(''):`<button type="button" class="day-free" data-empty-court="${e(r.id)}" data-start="${minute}" aria-label="${e(r.name+' · '+time(minute)+' · '+availability)}"><span aria-hidden="true">＋</span> ${e(selection?c.moveHere:availability)}</button>`}</td>`;
   }).join('')}</tr>`).join('');
   return `<tbody class="day-area ${kind}"><tr class="day-area-heading"><th colspan="${times.length+1}" scope="rowgroup"><strong>${e(groupLabel(c,kind))}</strong><span>${e(c[groupRule[kind]])}</span></th></tr>
    ${kind==='match'?`<tr class="day-match-team"><th scope="row">${e(c.matchTeam)}</th>${times.map(m=>`<td>${matchTeam(sessions,m,ctx)}</td>`).join('')}</tr>`:''}${body}</tbody>`;
 }).join('')}</table></div>`;
}
function personPool(ctx) {
 const {state,c}=ctx,coaches=state.settings.coaches.filter(v=>v.active);
 const players=state.bookings.filter(b=>!['cancelled','declined'].includes(b.status)).flatMap(b=>b.roster||[]);
 const list=(items,draw)=>items.map(p=>`<div data-pool-search="${e((p.name||'').toLocaleLowerCase())}">${draw(p)}</div>`).join('');
 return `<aside class="plan-people-panel"><header><h2>${e(c.teamPool)}</h2><button data-close-pool aria-label="${e(c.close)}">×</button></header>
  <input type="search" id="person-search" value="${e(personQuery)}" placeholder="${e(c.searchPeople)}" aria-label="${e(c.searchPeople)}">
  <button type="button" class="unassign-drop" data-unassign>− ${e(c.unassigned)}</button>
  <div class="pool-section-label">${e(c.coachCountLabel)}</div><div class="pool-coaches">${list(coaches,p=>coachChip(p,c))}</div>
  <div class="pool-section-label">${e(c.playerCountLabel)} · ${players.length}</div><div class="people-pool-list">${list(players,p=>personChip(ctx,p.id))}</div><p data-pool-empty hidden>${e(c.noSearch)}</p></aside>`;
}
export function renderPlanningBoard(host,ctx) {
 const {state,c,date}=ctx;
 const old=host.querySelector('.day-matrix-wrap');
 const left=old?.scrollLeft||0,top=old?.scrollTop||0;
 const container=document.createElement('div');container.className='day-board';host.replaceChildren(container);
 const activeIds=new Set(state.bookings.filter(active).map(b=>b.id));
 const sessions=state.allocations.filter(s=>s.date===date&&activeIds.has(s.bookingId));
 const resources=state.settings.resources.filter(r=>r.active), {open,close}=state.settings;
 const times=[...new Set([...sessions.map(s=>s.start),...(extraTimes.get(date)||[]),...[540,900].filter(t=>open<=t&&t<close)])].sort((a,b)=>a-b);
 if(!times.length)times.push(Math.ceil(open/30)*30);
 const demo=state.bookings.some(b=>b.demo&&[DEMO_BATCH,previousDemo].includes(b.demoBatch));
 const people=new Set(sessions.flatMap(s=>s.attendees)), coaches=new Set(sessions.flatMap(staffOf));
 const filters=['all',...courtKinds].map(kind=>`<button data-plan-area="${kind}" aria-pressed="${area===kind}">${e(kind==='all'?c.all:groupLabel(c,kind))}</button>`).join('');
 const selectionName=selection?.kind==='unit'?displayName(state.bookings.find(b=>b.id===state.allocations.find(s=>s.id===selection.id)?.bookingId)?.groupName||''):selection?.kind==='coach'?displayName(state.settings.coaches.find(v=>v.id===selection.id)?.name||''):selection?personName(state,selection.id,c):'';
 container.innerHTML=`${planningControls(c,{date,peopleOpen})}<div class="day-actions"><div class="plan-area-filters" role="group" aria-label="${e(c.filterArea)}">${filters}</div>
   <div class="day-tools"><form data-time-form><label>${e(c.showTime)} <input type="time" name="time" min="${time(Math.ceil(open/30)*30)}" max="${time(close-30)}" step="1800" required aria-label="${e(c.showTime)}"></label><button aria-label="${e(c.showTime)}">＋</button></form>
   <button class="day-demo-link" data-seed-demo data-reset="${demo}" title="${e(c.demoSafe)}">${e(demo?c.demoReset:c.demoLoad)}</button></div></div>
   <div class="day-summary"><span>${people.size} ${e(c.playerCountLabel)} · ${coaches.size} ${e(c.coachCountLabel)}</span>${demo?'<small>DEMO</small>':''}</div>
   <div class="plan-selection${selection?' has-selection':''}" role="status"><span data-selection-message>${selection?e(selectionName+' · '+c.pickDestination):e(c.dayHint)}</span>${selection?`<button data-clear-selection>× ${e(c.deselect)}</button>`:''}</div>
   <div class="plan-workspace${peopleOpen?' pool-open':''}">${courtMatrix(resources,sessions,times,ctx)}${peopleOpen?personPool(ctx):''}</div>`;
 const workspace=$('.plan-workspace',container);
 const scroller=$('.day-matrix-wrap',workspace);scroller.scrollLeft=left;scroller.scrollTop=top;
 enableTouchDrag(workspace);
 function filterPool(){const rows=$$('[data-pool-search]',workspace);rows.forEach(row=>row.hidden=!row.dataset.poolSearch.includes(personQuery.toLocaleLowerCase()));const empty=$('[data-pool-empty]',workspace);if(empty)empty.hidden=rows.some(row=>!row.hidden);}
 filterPool();
 function select(piece){selection=selection&&selection.kind===piece.kind&&selection.id===piece.id&&selection.sourceId===piece.sourceId?null:piece;ctx.redraw();$('.is-selected',container)?.focus({preventScroll:true});}
 function resolveMatchMove(op,code,piece){
  const a=sessions.find(s=>s.id===op.id),b=sessions.find(s=>s.id===op.swapId);
  if(!a)return false;
  const changes=[[a,op.resourceId,op.start],...(b?[[b,a.resourceId,a.start]]:[])];
  const coachName=id=>displayName(state.settings.coaches.find(v=>v.id===id)?.name||id);
  let title,choices=[];
  for(const [s,id,start] of changes){
   const r=resources.find(v=>v.id===id);if(!r)continue;
   if(code==='one_coach_only'&&!op.travelCoach&&s.kind==='match'&&r.kind!=='match'&&staffOf(s).length===2){
    title=c.pickTravelCoach.replace('{court}',r.name);
    choices=staffOf(s).map(coachId=>[coachName(coachId),{travelCoach:{unitId:s.id,coachId}}]);break;
   }
   if(code==='match_team_full'&&!op.matchChoice&&r.kind==='match'&&s.coachId){
    const peers=sessions.filter(v=>v.id!==a.id&&v.id!==b?.id&&v.kind==='match'&&v.start<start+s.end-s.start&&v.end>start);
    const minute=[start,...peers.map(v=>Math.max(start,v.start))].find(t=>{const team=matchCrewAt(peers,date,t);return team.length===2&&!team.includes(s.coachId);});
    if(minute===undefined)continue;
    const team=matchCrewAt(peers,date,minute);
    title=c.pickMatchCrew.replace('{court}',r.name);
    choices=team.map(replace=>[c.replacesCoach.replace('{new}',coachName(s.coachId)).replace('{old}',coachName(replace)),{matchChoice:{unitId:s.id,minute,replace}}]);
    choices.push([c.keepMatchTeam+' · '+team.map(coachName).join(' / '),{matchChoice:{unitId:s.id,minute,keep:true}}]);break;
   }
  }
  if(!choices.length)return false;
  ctx.modal(`<div class="admin-modal-content day-choice"><h2 id="admin-modal-title">${e(title)}</h2>${choices.map(([label],i)=>`<button type="button" class="plan-button" data-crew-choice="${i}">${e(label)}</button>`).join('')}<button type="button" class="day-details" data-dismiss>${e(c.deselect)}</button></div>`);
  const dialog=$('#admin-dialog');
  $('[data-dismiss]',dialog).onclick=ctx.closeModal;
  $$('[data-crew-choice]',dialog).forEach(button=>button.onclick=()=>{ctx.closeModal();save({...op,...choices[Number(button.dataset.crewChoice)][1]},c.saveState,piece);});
  return true;
 }
 async function save(op,message,piece=null){
  if(pending)return;
  if(op.type==='moveUnit'){
   try{applyOperation(state,op);}
   catch(error){if(resolveMatchMove(op,error.code,piece))return;}
  }
  pending=true;selection=null;
  try{await ctx.operate(op,message);}catch(error){
   selection=piece;ctx.redraw();
   const notice=$('[data-selection-message]',host);if(!notice)return;
   let reason=errorText(error,c);
   if(error.code==='capacity_conflict' && (op.type==='moveUnit'||op.type==='setSessionFormat')){
    const origin=sessions.find(s=>s.id===op.id);
    const swap=sessions.find(s=>s.id===op.swapId);
    const pair=[[origin,op.resourceId||origin?.resourceId],...(swap?[[swap,origin.resourceId]]:[])];
    for(const [unit,id] of pair){
     const r=resources.find(r=>r.id===id);
     if(!r||!unit)continue;
     const booking=state.bookings.find(b=>b.id===unit.bookingId);
     const cap=sessionCapacity(r,booking,{...unit,format:op.format||destinationFormat(unit,booking,r.kind)});
     if(unit.participants>cap){reason=c.groupTooLarge.replace('{court}',r.name).replace('{count}',unit.participants).replace('{max}',cap);break;}
    }
   }
   notice.textContent=reason;
  }finally{pending=false;}
 }
 function destination(piece,node){
  if(!piece||!node)return;
  const targetId=node.closest('[data-target-session],[data-assign-target]')?.dataset;
  const slotId=targetId?.targetSession||targetId?.assignTarget;
  const team=node.closest('[data-team-seat]'), cell=node.closest('[data-court]'), unassign=node.closest('[data-unassign]');
  if(unassign){if(piece.sourceId&&piece.kind!=='unit')return save(assignmentOperation(piece,null),c.saved,piece);return;}
  if(team&&piece.kind!=='coach')return;
  const target=state.allocations.find(s=>s.id===(team?.dataset.teamSeat||slotId));
  if(target?.id===piece.sourceId && !(team && piece.id!==team.dataset.replace))return;
  if(piece.kind==='unit'){
   if(!target&&!cell)return;
   return save({type:'moveUnit',id:piece.id,resourceId:target?.resourceId||cell.dataset.court,date,start:target?.start??Number(cell.dataset.minute),swapId:target?.id||null},target?c.swapSaved:c.saveState,piece);
  }
  if(!target){
   if(!cell)return;
   return save({type:'placePerson',person:piece,resourceId:cell.dataset.court,date,start:Number(cell.dataset.minute)},c.saveState,piece);
  }
  const swap=piece.kind==='player'?(node.closest('[data-swap-player]')?.dataset.swapPlayer||null):null;
  if(piece.kind==='player'&&!swap&&!target.attendees.includes(piece.id)&&target.participants>=sessionCapacity(resources.find(r=>r.id===target.resourceId),state.bookings.find(b=>b.id===target.bookingId),target)){
   selection=piece;ctx.redraw();$('[data-selection-message]',container).textContent=c.chooseSwap;return;
  }
  const op=assignmentOperation(piece,target.id,swap);
  if(piece.kind==='coach'){op.replaceCoachId=team?.dataset.replace||null;if(team)op.teamAt=Number(team.dataset.teamTime);}
  return save(op,piece.kind==='coach'?c.coachSaved:swap?c.swapSaved:c.playerSaved,piece);
 }
 workspace.addEventListener('dragstart',ev=>{
  const grip=ev.target.closest('[data-drag]');if(!grip||!ev.dataTransfer)return;
  ev.dataTransfer.setData(mime,grip.dataset.drag);ev.dataTransfer.effectAllowed='move';
  workspace.classList.add('day-dragging');
 });
 const dropSpot=node=>node.closest('[data-team-seat],[data-unassign],[data-target-session],[data-court]');
 workspace.addEventListener('dragover',ev=>{const node=dropSpot(ev.target);if(!node||!Array.from(ev.dataTransfer?.types||[]).includes(mime))return;ev.preventDefault();ev.dataTransfer.dropEffect='move';node.classList.add('person-drop-active');});
 workspace.addEventListener('dragleave',ev=>dropSpot(ev.target)?.classList.remove('person-drop-active'));
 const clearDrag=()=>{workspace.classList.remove('day-dragging');$$('.person-drop-active',workspace).forEach(n=>n.classList.remove('person-drop-active'));};
 workspace.addEventListener('dragend',clearDrag);
 workspace.addEventListener('drop',ev=>{const raw=ev.dataTransfer?.getData(mime);if(!raw)return;ev.preventDefault();clearDrag();destination(JSON.parse(raw),ev.target);});
 container.onclick=ev=>{
  const node=ev.target,btn=node.closest('button');
  if(!btn){if(selection&&!node.closest('input,select,label,form')&&dropSpot(node))destination(selection,node);return;}
  const d=btn.dataset;
  if(d.drag){
   const piece=JSON.parse(d.drag);
   if(selection&&piece.sourceId&&!(selection.kind===piece.kind&&selection.id===piece.id&&selection.sourceId===piece.sourceId)){destination(selection,node);return;}
   select(piece);return;
  }
  if('clearSelection' in d){selection=null;ctx.redraw();}
  else if('dayShift' in d||'peopleToday' in d){selection=null;ctx.setDate('dayShift' in d?addDays(date,Number(d.dayShift)):today());}
  else if('planArea' in d){area=d.planArea;ctx.redraw();}
  else if('showCalendar' in d){selection=null;ctx.onCalendar();}
  else if('poolToggle' in d||'closePool' in d){peopleOpen=!peopleOpen;ctx.redraw();}
  else if('newResource' in d)showResourceDialog(ctx);
  else if('newSession' in d)showSessionDialog(ctx);
  else if('seedDemo' in d)save({type:'seedDemo',date:date<today()?today():date,reset:d.reset==='true'},c.demoActive);
  else if('emptyCourt' in d){if(selection)destination(selection,node);else showSessionDialog(ctx,d.emptyCourt,Number(d.start));}
  else if('assignTarget' in d){if(selection)destination(selection,node);else{peopleOpen=true;ctx.redraw();$('#person-search',container)?.focus();}}
  else if('unassign' in d)destination(selection,node);
  else if('openSlot' in d){if(selection&&d.targetSession)destination(selection,node);else ctx.openSession(d.openSlot);}
 };
 container.onchange=ev=>{
  const el=ev.target;
  if(el.id==='people-date'&&el.value){selection=null;ctx.setDate(el.value);}
  else if(el.dataset.format)save({type:'setSessionFormat',id:el.dataset.format,format:el.value},c.saveState);
  else if(el.dataset.unitCoach){
   const slot=sessions.find(s=>s.id===el.dataset.unitCoach);
   if(el.value)save({type:'assignCoach',coachId:el.value,targetId:slot.id},c.coachSaved);
   else if(slot.coachId)save({type:'assignCoach',coachId:slot.coachId,sourceId:slot.id,targetId:null},c.coachSaved);
  }
  else if(el.dataset.teamSelect){const targetId=el.dataset.teamSelect,previous=el.dataset.replace,minute=Number(el.closest('[data-team-seat]').dataset.teamTime);
   if(el.value)save({type:'assignCoach',coachId:el.value,targetId,teamAt:minute,replaceCoachId:previous||null},c.coachSaved);
   else if(previous)save({type:'assignCoach',coachId:previous,sourceId:targetId,sourceAt:minute,targetId:null},c.coachSaved);
  }
 };
 $('#person-search',container)?.addEventListener('input',ev=>{personQuery=ev.target.value;filterPool();});
 $('[data-time-form]',container).onsubmit=ev=>{ev.preventDefault();const m=mins(ev.target.elements.time.value);if(!Number.isFinite(m)||m%30||m<open||m>=close)return;extraTimes.set(date,[...new Set([...(extraTimes.get(date)||[]),m])]);ctx.redraw();$('[data-minute="'+m+'"]',container)?.scrollIntoView?.({block:'nearest',inline:'nearest'});};
 container.onkeydown=ev=>{if(ev.key==='Escape'&&selection){selection=null;ctx.redraw();}};
}
export function showResourceDialog(ctx){
 const {state,c}=ctx;
 const kindCount=k=>state.settings.resources.filter(r=>r.active&&r.kind===k).length;
 const available=k=>!isTennis(k)||kindCount(k)<5;
 ctx.modal(`<div class="admin-modal-content"><p class="eyebrow">${e(c.planning)}</p><h2 id="admin-modal-title">${e(c.newResource)}</h2><form id="resource-create-form"><label>${e(c.resourceName)}<input name="name" value="${e(c.newResourceShort)} ${state.settings.resources.filter(r=>r.kind!=='fitness').length+1}" required maxlength="80"></label><div class="form-two"><label>${e(c.resource)}<select name="kind">${courtKinds.map(k=>`<option value="${k}"${available(k)?'':' disabled'}>${e(groupLabel(c,k))}${isTennis(k)?' · '+kindCount(k)+'/5':''}</option>`).join('')}</select></label><label>${e(c.surface)}<select name="surface">${['clay','hard'].map(k=>`<option value="${k}">${e(c[k])}</option>`).join('')}</select></label></div><label>${e(c.capacityHint)}<input type="number" name="capacity" min="1" max="4" value="4" required></label><div class="dialog-actions"><button class="plan-button" type="button" data-dismiss>${e(c.close)}</button><button class="plan-button primary" type="submit">${e(c.createResource)}</button></div><p class="app-error" role="alert" data-create-error></p></form></div>`);
 const form=$('#resource-create-form');
 let suggested='';
 form.elements.kind.value=courtKinds.find(available);
 const refreshKind=()=>{const kind=form.elements.kind.value;
  const name=groupLabel(c,kind)+' '+(kindCount(kind)+1);
  if(!suggested||form.elements.name.value===suggested)form.elements.name.value=name;
  suggested=name;const capacity=kind==='fitness'?5:kind==='sand'?2:4;form.elements.surface.disabled=!isTennis(kind);form.elements.capacity.max=capacity;form.elements.capacity.value=capacity;};
 form.elements.kind.addEventListener('change',refreshKind);refreshKind();
 $('[data-dismiss]',form).addEventListener('click',ctx.closeModal);
 form.addEventListener('submit',async ev=>{ev.preventDefault();const button=$('[type=submit]',form);button.disabled=true;try{
  const resource={id:uid('area').slice(0,30),name:form.elements.name.value.trim(),kind:form.elements.kind.value,surface:form.elements.kind.value==='fitness'?'indoor':form.elements.kind.value==='sand'?'sand':form.elements.surface.value,capacity:Number(form.elements.capacity.value),active:true};
  await ctx.operate({type:'settings',settings:{...state.settings,resources:[...state.settings.resources,resource]}});ctx.closeModal();
 }catch(error){$('[data-create-error]',form).textContent=errorText(error,c);button.disabled=false;}});
}
export function showSessionDialog(ctx,resourceId='',startMinute=null){
 const {state,c,date}=ctx,resources=state.settings.resources.filter(r=>r.active);
 if(!resources.length){showResourceDialog(ctx);return;}
 const chosen=resources.find(r=>r.id===resourceId)||resources[0];
 ctx.modal(`<div class="admin-modal-content"><p class="eyebrow">${e(c.planning)}</p><h2 id="admin-modal-title">${e(c.newSession)}</h2><form id="session-create-form"><label>${e(c.unitName)}<input name="title" placeholder="${e(c.training)}" required maxlength="120"></label><div class="form-two"><label>${e(c.resource)}<select name="resourceId">${resources.map(r=>`<option value="${r.id}"${r.id===chosen.id?' selected':''}>${e(r.name)} · ${e(groupLabel(c,r.kind))}</option>`).join('')}</select></label><label>${e(c.date)}<input name="date" type="date" min="${today()}" value="${date<today()?today():date}" required></label><label>${e(c.start)}<input name="start" type="time" step="1800" value="${time(startMinute??Math.max(state.settings.open,540))}" required></label><label>${e(c.minutes)}<select name="duration"><option value="60">60 min</option><option value="90" selected>90 min</option><option value="120">120 min</option></select></label></div><label data-format-row>${e(c.format)}<select name="format">${['singles','doubles'].map(k=>`<option value="${k}">${e(c[k])}</option>`).join('')}</select></label><label>${e(c.assignedCoach)}<select name="coachId"><option value="">${e(c.removeCoach)}</option></select></label><label>${e(c.unitNames)}<textarea name="names" rows="4" maxlength="12000"></textarea><small>${e(c.unitNamesHint)}</small></label><label class="session-demo-choice"><input name="demo" type="checkbox"${state.bookings.some(b=>b.demoBatch===DEMO_BATCH)?' checked':''}> ${e(c.markDemo)}</label><div class="dialog-actions"><button class="plan-button" type="button" data-dismiss>${e(c.close)}</button><button class="plan-button primary" type="submit">${e(c.createUnit)}</button></div><p class="app-error" role="alert" data-create-error></p></form></div>`);
 const form=$('#session-create-form');
 const updateCoaches=()=>{const kind=resources.find(r=>r.id===form.elements.resourceId.value).kind;$('[data-format-row]',form).hidden=!isTennis(kind);form.elements.format.disabled=!isTennis(kind);form.elements.coachId.innerHTML=`<option value="">${e(c.removeCoach)}</option>`+state.settings.coaches.filter(c=>c.active&&c.skills.includes(kind)).map(coach=>`<option value="${coach.id}">${e(displayName(coach.name))}</option>`).join('');};
 form.elements.resourceId.addEventListener('change',updateCoaches);updateCoaches();
 $('[data-dismiss]',form).addEventListener('click',ctx.closeModal);
 form.addEventListener('submit',async ev=>{ev.preventDefault();const button=$('[type=submit]',form);button.disabled=true;try{
  const v=Object.fromEntries(new FormData(form)),start=mins(v.start);
  await ctx.operate({type:'createSession',session:{...v,start,end:start+Number(v.duration),coachId:v.coachId||null,demo:form.elements.demo.checked}});ctx.closeModal();
 }catch(error){$('[data-create-error]',form).textContent=errorText(error,c);button.disabled=false;}});
}
