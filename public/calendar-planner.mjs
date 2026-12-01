import {enableTouchDrag} from './planner-touch.mjs';
import {time, applyOperation} from './booking-core.mjs';
import {assignmentOperation, personInfo, scheduledBooking, sessionCapacity} from './people-core.mjs';
import {safeText as e, errorText} from './academy-store.mjs';

import {staffOf} from './court-rules.mjs';

const STEP = 30;
const mime = 'application/x-unity-calendar';
const shortName = name => String(name || '').replace(/^DEMO · /, '');
export function calendarRange(settings) {
  return {open:Math.ceil(settings.open/STEP)*STEP,close:Math.floor(settings.close/STEP)*STEP};
}

export function timeUnderPointer(clientY, top, rowHeight, opening) {
  return opening + Math.floor((clientY - top) / rowHeight) * STEP;
}

export function grabbedMinutes(start, end, pointerTime) {
  return Math.max(0, Math.min(end - start - STEP, pointerTime - start));
}

function memberName(state, c, kind, id) {
  if (kind === 'coach') return shortName(state.settings.coaches.find(coach => coach.id === id)?.name);
  const person = personInfo(state, id);
  return person?.name || `${c.player} ${(person?.index ?? 0) + 1}`;
}

function memberButton(state, c, kind, id, sourceId = '') {
  const name = memberName(state, c, kind, id);
  const role = kind === 'coach' ? c.coach : c.player;
  return `<button type="button" class="calendar-member ${kind}" draggable="true" data-calendar-person="${kind}" data-person-id="${e(id)}" data-source="${e(sourceId)}" aria-pressed="false" title="${e(role+' · '+name)}" aria-label="${e(role+' · '+name)}"><span class="member-mark" aria-hidden="true"></span><span>${e(name)}</span></button>`;
}

export function calendarCard(state, c, slot, style = '') {
  const booking = state.bookings.find(b => b.id === slot.bookingId);
  const resource = state.settings.resources.find(r => r.id === slot.resourceId);
  const label = shortName(booking.groupName || booking.name);
  const range = time(slot.start) + '–' + time(slot.end);
  const occupancy = slot.participants+'/'+sessionCapacity(resource,booking,slot);
  const week = !style;
  const text = `${resource.name} · ${range} · ${label}`;
  return `<article class="${week ? 'week-reservation' : 'calendar-reservation'} calendar-unit ${slot.kind} ${e(booking.status)}" data-calendar-slot="${e(slot.id)}" draggable="true" aria-label="${e(text)}"${style ? ` style="${style}"` : ''}>
    <button type="button" class="calendar-unit-grip" data-calendar-open draggable="true" aria-label="${e(c.move+' · '+text)}" title="${e(c.move)}"><span aria-hidden="true">⠿</span></button>
    <div class="calendar-unit-body">
      <button type="button" class="calendar-unit-heading" data-calendar-open draggable="true" title="${e(text)}"><span class="calendar-card-meta"><bdi>${week?e(resource.name)+' · ':''}${range}</bdi><small aria-label="${e(c.players+' · '+occupancy)}">${occupancy}</small></span><strong>${e(label)}</strong>${booking.demo?'<small class="calendar-demo">DEMO</small>':''}</button>
      <div class="calendar-members">${staffOf(slot).length ? staffOf(slot).map(id=>memberButton(state,c,'coach',id,slot.id)).join('') : `<span class="calendar-unassigned">${e(c.removeCoach)}</span>`}
        ${(slot.attendees||[]).map(id=>memberButton(state,c,'player',id,slot.id)).join('')}
      </div>
    </div>
  </article>`;
}

export function calendarPool(state, c) {
  const coaches = state.settings.coaches.filter(coach => coach.active);
  const players = state.bookings.filter(b => !['cancelled','declined'].includes(b.status)).flatMap(b => b.roster || []);
  return `<details class="calendar-pool"><summary>${e(c.teamPool)}</summary><div class="calendar-pool-groups">
    <section><h3>${e(c.coachCountLabel)}</h3><div>${coaches.map(p=>memberButton(state,c,'coach',p.id)).join('')}</div></section>
    <section><h3>${e(c.playerCountLabel)}</h3><div>${players.map(p=>memberButton(state,c,'player',p.id)).join('')||e(c.noRecords)}</div></section>
  </div></details>`;
}

function columnTime(column, y, settings) {
  const rect = column.getBoundingClientRect();
  const rowHeight = rect.height / ((settings.close - settings.open) / STEP);
  return timeUnderPointer(y, rect.top, rowHeight, settings.open);
}

function namedConflict(error, state, slot, c) {
  const others = state.allocations.filter(a => a.id !== slot.id && a.date === slot.date &&
    a.start < slot.end && slot.start < a.end && scheduledBooking(state.bookings.find(b => b.id === a.bookingId)));
  let blocking, who = '';
  if (error.code === 'coach_conflict') {
    blocking = others.find(a => a.coachId === slot.coachId);
    if (blocking) who = memberName(state,c,'coach',slot.coachId);
  } else if (error.code === 'player_conflict') {
    blocking = others.find(a => a.attendees?.some(id => slot.attendees?.includes(id)));
    if (blocking) who = memberName(state,c,'player',blocking.attendees.find(id => slot.attendees.includes(id)));
  } else if (error.code === 'court_conflict') {
    blocking = others.find(a => a.resourceId === slot.resourceId);
  }
  if (!blocking) return errorText(error,c);
  const place = state.settings.resources.find(r => r.id === blocking.resourceId)?.name;
  return [errorText(error,c),who,place,time(blocking.start)+'–'+time(blocking.end)].filter(Boolean).join(' · ');
}

// The same targets are used for native drags and the two-tap interaction.
export function bindCalendar(container, ctx) {
  const {state,c,date} = ctx;
  const settings = state.settings;
  const range = calendarRange(settings);
  const notice = container.querySelector('[data-calendar-notice]');
  const clear = container.querySelector('[data-calendar-clear]');
  const court = id => settings.resources.find(r => r.id === id);
  const slot = id => state.allocations.find(a => a.id === id);
  const ghost = document.createElement('div');
  ghost.className = 'calendar-destination';
  ghost.setAttribute('aria-hidden','true');
  let drag = null, selected = null, last = null, marked = null, committing = false;

  function resetHighlight() {
    ghost.remove();
    marked?.classList.remove('calendar-target','calendar-blocked');
    marked = null;
    last = null;
  }
  function setNotice(message, invalid = false) {
    if (notice.textContent !== message) notice.textContent = message;
    notice.classList.toggle('is-blocked',invalid);
  }
  function select(person) {
    selected = person;
    for (const button of container.querySelectorAll('[data-calendar-person]')) {
      button.setAttribute('aria-pressed',String(Boolean(person && button.dataset.calendarPerson === person.kind &&
        button.dataset.personId === person.id && button.dataset.source === (person.sourceId || ''))));
    }
    clear.hidden = !person;
    setNotice(person ? memberName(state,c,person.kind,person.id)+' · '+c.calendarChoose : c.calendarHint);
  }
  function personFrom(button) {
    return {kind:button.dataset.calendarPerson,id:button.dataset.personId,sourceId:button.dataset.source||null};
  }
  function fromEvent(event) {
    const button = event.target.closest('[data-calendar-person]');
    if (button) return personFrom(button);
    const card = event.target.closest('[data-calendar-slot]');
    if (!card) return null;
    const unit = slot(card.dataset.calendarSlot);
    const column = card.closest('[data-resource-column]');
    const offset = column ? grabbedMinutes(unit.start,unit.end,columnTime(column,event.clientY,range)) : 0;
    return {kind:'unit',id:unit.id,offset};
  }
  function targetAt(person, event) {
    const card = event.target.closest('[data-calendar-slot]');
    if (card && (person.kind !== 'unit' || card.dataset.calendarSlot !== person.id)) {
      const name = event.target.closest('[data-calendar-person]');
      const swap = person.kind === name?.dataset.calendarPerson ? name.dataset.personId : null;
      return {unit:slot(card.dataset.calendarSlot),swap,node:swap ? name : card};
    }
    const column = event.target.closest('[data-resource-column]');
    if (column) {
      const start = columnTime(column,event.clientY,range) - (person.offset || 0);
      return {date,resourceId:column.dataset.resourceColumn,start,node:column};
    }
    const day = event.target.closest('[data-calendar-day]');
    if (day && person.kind === 'unit') {
      const source = slot(person.id);
      return {date:day.dataset.calendarDay,resourceId:source.resourceId,start:source.start,node:day};
    }
    return null;
  }
  function proposal(person, target) {
    const source = slot(person.kind === 'unit' ? person.id : person.sourceId);
    if (target.unit) {
      if (source?.id === target.unit.id || !source && (person.kind === 'player'
        ? target.unit.attendees.includes(person.id) : staffOf(target.unit).includes(person.id))) return {noop:true};
      if(person.kind==='unit'){
        const to=target.unit;
        return unitProposal(source,{resourceId:to.resourceId,date:to.date,start:to.start},to.id);
      }
      const operation = assignmentOperation(person,target.unit.id,person.kind==='player'?target.swap:null);
      if(person.kind==='coach' && target.swap)operation.replaceCoachId=target.swap;
      const wording = person.kind === 'coach' ? c.assignHere : target.swap ? c.swapPlayers : c.moveHere;
      const place = court(target.unit.resourceId);
      const label = wording+' · '+place.name+' · '+time(target.unit.start);
      if (person.kind==='player' && !target.swap &&
        target.unit.participants>=sessionCapacity(place,state.bookings.find(b=>b.id===target.unit.bookingId),target.unit)) {
        return {label,error:c.chooseSwap};
      }
      return {operation,success:person.kind==='coach'?c.coachSaved:target.swap?c.swapSaved:c.playerSaved,label};
    }
    const {resourceId,date:day,start} = target;
    const duration = source ? source.end-source.start : 60;
    const end = start+duration;
    const patch = {resourceId,date:day,start,end};
    const label = [court(resourceId).name,target.node.hasAttribute('data-calendar-day') ? day : '',time(start)+'–'+time(end),person.kind === 'unit' ? '' : c.newSession].filter(Boolean).join(' · ');
    if (person.kind !== 'unit') {
      if (start < settings.open || end > settings.close) return {error:c.dropHours,label,duration};
      return {operation:{type:'placePerson',person,resourceId,date:day,start},duration,label,
        success:person.kind==='coach'?c.coachSaved:c.playerSaved};
    }
    if (source.resourceId === resourceId && source.date === day && source.start === start) return {noop:true};
    return unitProposal(source,patch);
  }
  function unitProposal(source,patch,swapId=null){
    const operation={type:'moveUnit',id:source.id,...patch,swapId};
    const duration=source.end-source.start;
    const label=court(patch.resourceId).name+' · '+time(patch.start)+'–'+time(patch.start+duration);
    try {applyOperation(state,operation);}
    catch(error){return {error:namedConflict(error,state,{...source,...patch,end:patch.start+duration},c),duration,label};}
    return {operation,duration,label,success:swapId?c.swapSaved:c.saveState};
  }
  function preview(person, target) {
    if (last && last.node === target.node && last.start === target.start) return last.proposal;
    resetHighlight();
    const proposed = proposal(person,target);
    last = {node:target.node,start:target.start,proposal:proposed};
    if (proposed.noop) {setNotice(c.calendarHint);return proposed;}
    if (target.node.matches('[data-resource-column]')) {
      const span = range.close - range.open;
      const visibleStart = Math.max(range.open,target.start);
      const visibleEnd = Math.min(range.close,target.start+proposed.duration);
      ghost.style.top = (visibleStart-range.open)/span*100+'%';
      ghost.style.height = Math.max(0,visibleEnd-visibleStart)/span*100+'%';
      ghost.classList.toggle('calendar-blocked',Boolean(proposed.error));
      ghost.textContent = time(target.start)+'–'+time(target.start+proposed.duration);
      target.node.append(ghost);
    } else {
      marked = target.node;
      marked.classList.add(proposed.error?'calendar-blocked':'calendar-target');
    }
    setNotice([proposed.label,proposed.error].filter(Boolean).join(' · '),Boolean(proposed.error));
    return proposed;
  }
  async function commit(person,target) {
    if (committing) return;
    const proposed = proposal(person,target);
    drag = null;
    resetHighlight();
    if (proposed.error) {setNotice(proposed.label+' · '+proposed.error,true);return;}
    if (proposed.noop) {select(null);return;}
    committing = true;
    try { await ctx.operate(proposed.operation,proposed.success); }
    catch(error) {setNotice(errorText(error,c),true);}
    finally {committing=false;}
  }
  // The outer panel survives a save. The calendar surface and its handlers do not.
  const surface = container.querySelector('[data-calendar-surface]');
  enableTouchDrag(surface);
  surface.addEventListener('dragstart',event=>{
    const person = fromEvent(event);
    if (!person||!event.dataTransfer) return;
    select(null);
    drag = person;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(mime,JSON.stringify(person));
    const source = event.target.closest('[data-calendar-person],[data-calendar-slot]');
    if (person.kind==='unit' && event.dataTransfer.setDragImage) {
      const card = source.closest('[data-calendar-slot]');
      const rect = card.getBoundingClientRect();
      event.dataTransfer.setDragImage(card,Math.max(0,event.clientX-rect.left),Math.max(0,event.clientY-rect.top));
    }
  });
  surface.addEventListener('dragover',event=>{
    if (!drag) return;
    const target=targetAt(drag,event);
    if (!target) {resetHighlight();setNotice(c.calendarHint);return;}
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    preview(drag,target);
  });
  surface.addEventListener('drop',event=>{
    if (!drag) return;
    const target=targetAt(drag,event);
    if (!target) return;
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    void commit(drag,target);
  });
  surface.addEventListener('dragleave',event=>{
    if (!surface.contains(event.relatedTarget)) {resetHighlight();if(drag)setNotice(c.calendarHint);}
  });
  surface.addEventListener('dragend',()=>{
    if(drag) {drag=null;resetHighlight();setNotice(c.calendarHint);}
  });
  surface.addEventListener('click',event=>{
    const member=event.target.closest('[data-calendar-person]');
    const card=event.target.closest('[data-calendar-slot]');
    if (member && (!selected || !card)) {select(personFrom(member));return;}
    if (selected) {
      if (member && selected.id===member.dataset.personId && selected.sourceId===member.dataset.source) {select(null);return;}
      const target = targetAt(selected,event);
      if (target) {event.preventDefault();void commit(selected,target);return;}
    }
    if (card && (event.target.closest('[data-calendar-open]') || event.target === card)) ctx.openSession(card.dataset.calendarSlot);
  });
  clear.addEventListener('click',()=>select(null));
  surface.addEventListener('keydown',event=>{if(event.key==='Escape')select(null);});
}
