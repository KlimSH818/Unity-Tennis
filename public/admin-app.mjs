import {adminShell} from './admin-shell.mjs';
import {AcademyStore,resolveMedia,safeText as e,errorText} from './academy-store.mjs';
import {today,addDays,time,mins,weekday,uid,sessionsForBooking,personInfo} from './booking-core.mjs';
import {showStudioDialog,showRosterEditor} from './people-planner.mjs';
import {renderPlanningBoard as renderPeoplePlanner,showResourceDialog,showSessionDialog} from './planning-board.mjs';
import {calendarCard,calendarPool,calendarRange,bindCalendar} from './calendar-planner.mjs';
import {scheduledBooking as active} from './people-core.mjs';
import {PHOTOS,photoLabel} from './photo-library.mjs';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
let lang='de';try{lang=localStorage.getItem('unity-admin-language')||'de';}catch{}
if(!window.ACADEMY_COPY[lang])lang='de';let c=window.ACADEMY_COPY[lang],state,view='planner',date=today(),period='day',filter='all',query='',status='all';
const store=new AcademyStore({admin:true}),root=$('#admin-app');
const mediaSlots=[['hero-video','Film · Unity Tennis','/assets/tennis-film.mp4?v=slow-photos-1','video'],['hero-poster','Poster · Unity Tennis','/assets/tennis-film-poster.webp?v=slow-photos-1','image'],...PHOTOS.map(p=>[p.key,p.place,'/assets/'+p.key+'.webp','image']),['logo-light','Unity · Light','/assets/logo_01.png','image'],['logo-dark','Unity · Dark','/assets/logo.png','image'],['partner-to17','TO17 / toao','/assets/sponsor-toao.png','image'],['partner-sh','Sauter + Held','/assets/partner-sauter-held.svg','image']];
const mediaTitle=(key,title)=>{const photo=PHOTOS.find(p=>p.key===key);return photo?photoLabel(photo,lang):title;};

const money=n=>new Intl.NumberFormat(lang==='ar'?'ar-AE':lang,{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2}).format(n||0);
const resourceName=id=>state.settings.resources.find(r=>r.id===id)?.name||id;
const coachName=id=>state.settings.coaches.find(r=>r.id===id)?.name||c.noCoach;
const bookingName=b=>b.groupName||b.name;
const shortDate=d=>new Intl.DateTimeFormat(lang==='ar'?'ar-AE':lang,{weekday:'short',day:'numeric',month:'short'}).format(new Date(d+'T12:00:00Z'));
const statusBadge=s=>`<span class="status-badge ${s}">${e(c[s]||s)}</span>`;
function toast(message,error=false){let t=$('#admin-toast');if(!t){t=document.createElement('div');t.id='admin-toast';t.setAttribute('role','status');document.body.append(t);}t.textContent=message;t.classList.toggle('error',error);t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,6500);}
let saving=false;
async function operation(op,message=''){
 if(saving){const error=new Error('save_in_progress');error.code='save_in_progress';throw error;}
 saving=true;let saved=false;const indicator=$('#save-indicator');if(indicator){indicator.textContent=c.savingState;indicator.classList.add('is-saving');}
 root.setAttribute('aria-busy','true');
 try{const result=await store.mutate({...op,expectedRevision:state.revision});saved=true;state=result.state;renderView();toast(message||(result.result?.booking?.status==='waiting'?c.waitingText:c.saved));return result;}
 catch(error){if((error.code||error.message)==='revision_conflict'){try{state=await store.load();renderView();}catch{}}toast(errorText(error,c),true);throw error;}
 finally{saving=false;root.setAttribute('aria-busy','false');const current=$('#save-indicator');if(current){current.textContent=saved?c.saveState:c.notSaved;current.classList.remove('is-saving');}}
}
async function loadPlan() {
 const viewElement = $('#admin-view');
 if (viewElement.getAttribute('aria-busy') === 'true') return;
 document.documentElement.dataset.planState = 'loading';
 viewElement.setAttribute('aria-busy', 'true');
 let timeout;
 try {
  if (store.requireAccess && !await store.requireAccess(root)) return;
  const controller = new AbortController();
  timeout = setTimeout(() => controller.abort(), 20000);
  state = await store.load({signal: controller.signal});
  activateShell();
 } catch {
  document.documentElement.dataset.planState = 'error';
 } finally {
  clearTimeout(timeout);
  viewElement.setAttribute('aria-busy', 'false');
 }
}

function activateShell() {
 if(store.room){
  const media=$('[data-view="media"]',root);if(media)media.hidden=true;
 }
 renderView();
 $$('[data-view], #admin-language, [data-refresh]', root).forEach(control => control.disabled = false);
 $('[data-connection-label]').textContent = store.room ? c.roomPlanning : store.mode === 'server' ? c.sharedPlanning : c.devicePlanning;
 const indicator = $('#save-indicator');
 indicator.textContent = c.saveState;
 indicator.hidden = false;
 $('[data-signout]').hidden = !store.signOut;
 document.documentElement.dataset.planState = 'ready';
}

let syncing=false;
async function refreshRoom(){
 if(!store.room||!state||syncing||saving||document.hidden||$('#admin-dialog')?.open||document.activeElement?.matches('input,textarea,select')||document.querySelector('[draggable="true"]:active,.is-dragging')) return;
 syncing=true;
 try{const fresh=await store.load();if(fresh.revision!==state.revision){state=fresh;renderView();}}catch{}finally{syncing=false;}
}
if(store.room){window.addEventListener('focus',refreshRoom);setInterval(refreshRoom,15000);}
function renderShell(reuse = false) {
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.title=c.admin+' · Unity Tennis';
 if (!reuse) root.innerHTML = adminShell(c, lang);
 $('#people-date').value = date;
 $('[data-retry-plan]').addEventListener('click', event => {
  event.preventDefault();
  loadPlan();
 });
 if (store.signOut) $('[data-signout]').addEventListener('click', () => store.signOut());
 $$('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;renderView();}));
 $('#admin-language').addEventListener('change',event=>{lang=event.target.value;c=window.ACADEMY_COPY[lang];try{localStorage.setItem('unity-admin-language',lang);}catch{}renderShell();});
 $('[data-new-session-global]').addEventListener('click',()=>showSessionDialog(plannerContext()));
 $('[data-refresh]').addEventListener('click',async()=>{try{state=await store.load();renderView();toast(c.saved);}catch{toast(c.error,true);}});
 $('.modal-close').addEventListener('click',()=>$('#admin-dialog').close());
 $('#admin-dialog').addEventListener('click',event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.currentTarget.close();}});
 if (state) activateShell();
}
function modal(html){$('#admin-dialog-inner').innerHTML=html;if(!$('#admin-dialog').open)$('#admin-dialog').showModal();}
function renderView(){
 $$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view||b.dataset.view==='planner'&&view==='calendar'));
 const globalAdd=$('[data-new-session-global]');if(globalAdd)globalAdd.hidden=view==='planner'||view==='calendar';
 const container=$('#admin-view');
 if(view==='planner')renderPeoplePlanner(container,plannerContext());else if(view==='overview')renderOverview(container);else if(view==='calendar')renderCalendar(container);else if(view==='requests')renderRequests(container);else if(view==='media')renderMedia(container);else renderSettings(container);
}
function plannerContext(){return {state,c,lang,date,setDate(value){date=value;renderView();},onCalendar(){view='calendar';renderView();},redraw:renderView,operate:operation,openSession:sessionDialog,modal,closeModal:()=>$('#admin-dialog').close()};}
function viewHead(title,copy='',action=''){return `<div class="admin-view-heading"><div><p class="eyebrow">ACADEMY OS</p><h1>${e(title)}</h1>${copy?`<p>${e(copy)}</p>`:''}</div>${action}</div>`;}
function renderOverview(container){
 const bookings=state.bookings.filter(active),pending=state.bookings.filter(b=>['requested','waiting'].includes(b.status)),slots=state.allocations.filter(a=>active(state.bookings.find(b=>b.id===a.bookingId))),hours=slots.filter(a=>a.date===today()&&a.kind!=='fitness').reduce((n,a)=>n+(a.end-a.start)/60,0);
 const upcoming=slots.filter(a=>a.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start).slice(0,8);
 container.innerHTML=`${viewHead(c.overview,c.adminDemoNote)}<div class="admin-stats">${[[pending.length,c.pending],[bookings.reduce((n,b)=>n+b.participants,0),c.players],[slots.filter(a=>a.date>=today()).length,c.upcoming],[hours,c.occupancy]].map(([v,t])=>`<article><strong>${e(v)}</strong><span>${e(t)}</span></article>`).join('')}</div><div class="overview-columns"><section class="admin-panel"><div class="panel-heading"><h2>${e(c.upcoming)}</h2><button data-open-calendar>↗ ${e(c.calendar)}</button></div><div class="overview-sessions">${upcoming.map(a=>{const b=state.bookings.find(b=>b.id===a.bookingId);return `<button data-session="${a.id}"><span class="session-time"><bdi>${shortDate(a.date)}</bdi><strong><bdi>${time(a.start)}</bdi></strong></span><span><strong>${e(bookingName(b))}</strong><small>${e(resourceName(a.resourceId))} · ${e(coachName(a.coachId))}</small></span>${statusBadge(b.status)}</button>`;}).join('')||`<p>${e(c.noRecords)}</p>`}</div></section><section class="admin-panel activity-panel"><h2>${e(c.activity)}</h2>${state.audit.slice(0,7).map(a=>`<article><span>${e({create:c.newBooking,createStudio:c.newStudioSession,assignCoach:c.coach,transferPlayer:c.move,placePerson:c.move,renameRoster:c.rosterEdit,addFitness:c.fitness,move:c.move,status:c.status,settings:c.settings,media:c.media,reallocate:c.reallocate}[a.type]||a.type)}</span><strong><bdi>${e(a.target)}</bdi></strong><small>${new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'short'}).format(new Date(a.at))}</small></article>`).join('')||`<p>${e(c.noRecords)}</p>`}</section></div>`;
 $('[data-open-calendar]').addEventListener('click',()=>{view='calendar';renderView();});wireSessionButtons(container);
}
function visibleResources(){return state.settings.resources.filter(r=>r.active&&(filter==='all'||r.kind===filter));}

function fitnessLaneStyle(a){
 if(a.kind!=='fitness')return '';
 const items=state.allocations.filter(b=>b.kind==='fitness'&&b.date===a.date&&b.resourceId===a.resourceId&&active(state.bookings.find(x=>x.id===b.bookingId))).sort((x,y)=>x.start-y.start||x.end-y.end||x.id.localeCompare(y.id));
 const ends=[],lanes={};for(const slot of items){let lane=ends.findIndex(end=>end<=slot.start);if(lane<0)lane=ends.length;ends[lane]=slot.end;lanes[slot.id]=lane;}
 return `;inset-inline-start:calc(${lanes[a.id]/ends.length*100}% + 3px);inset-inline-end:auto;width:calc(${100/ends.length}% - 6px)`;
}

function renderCalendar(container){
 const resources=visibleResources();
 const toolbar=`<div class="calendar-toolbar"><div class="date-controls"><button data-date-shift="-1" aria-label="Previous">‹</button><input type="date" id="calendar-date" value="${date}"><button data-date-shift="1" aria-label="Next">›</button><button data-today>${e(c.today)}</button></div><div class="calendar-switch">${[['day',c.day],['week',c.week]].map(([key,title])=>`<button data-period="${key}" class="${period===key?'active':''}">${e(title)}</button>`).join('')}</div><select id="resource-filter">${[['all',c.all],['training',c.training],['match',c.matchArea],['fitness',c.fitness],['sand',c.sand]].map(([v,title])=>`<option value="${v}"${filter===v?' selected':''}>${e(title)}</option>`).join('')}</select><button class="button button-outline add-fitness" data-add-fitness>+ ${e(c.newStudioSession)}</button></div>`;
 const oldSurface=container.querySelector('[data-calendar-surface]');
 const preserve=oldSurface?.dataset.day===date && oldSurface?.dataset.calendarPeriod===period;
 const oldGrid=oldSurface?.querySelector('.court-calendar-scroll,.calendar-week');
 const scroll=preserve && oldGrid ? [oldGrid.scrollLeft,oldGrid.scrollTop] : [0,0];
 const poolOpen=oldSurface?.querySelector('.calendar-pool')?.open || false;
 const sessions=state.allocations.filter(a=>active(state.bookings.find(b=>b.id===a.bookingId)));
 let calendar;
 if(period==='day'){
  const {open,close}=calendarRange(state.settings), stepHeight=56, rows=(close-open)/30;
  const labels=Array.from({length:rows},(_,i)=>`<span style="top:${i*stepHeight}px"><bdi>${time(open+i*30)}</bdi></span>`).join('');
  const columns=resources.map(r=>{
   const cells=Array.from({length:rows},(_,i)=>`<div class="drop-cell" style="top:${i*stepHeight}px"></div>`).join('');
   const cards=sessions.filter(a=>a.date===date && a.resourceId===r.id).map(a=>{
    const style=`top:${(a.start-open)/30*stepHeight}px;height:${(a.end-a.start)/30*stepHeight-3}px${fitnessLaneStyle(a)}`;
    return calendarCard(state,c,a,style);
   }).join('');
   return `<div class="court-column" data-resource-column="${e(r.id)}" style="height:${rows*stepHeight}px">${cells}${cards}</div>`;
  }).join('');
  calendar=`<div class="court-calendar-scroll"><div class="court-calendar" style="--columns:${resources.length};--rows:${rows};--calendar-step:${stepHeight}px"><div class="calendar-corner">${e(c.start)}</div>${resources.map(r=>`<div class="court-heading ${r.kind}"><strong>${e(r.name)}</strong><span>${e(c[r.kind]||c.matchArea)} · ${r.capacity}</span></div>`).join('')}<div class="time-axis">${labels}</div>${columns}</div></div>`;
 }else{
  const start=addDays(date,-((weekday(date)+6)%7));
  calendar=`<div class="calendar-week">${Array.from({length:7},(_,i)=>{
   const day=addDays(start,i);
   const items=sessions.filter(a=>a.date===day&&resources.some(r=>r.id===a.resourceId)).sort((a,b)=>a.start-b.start);
   return `<section data-calendar-day="${day}"><button class="week-day-heading" data-open-day="${day}">${e(shortDate(day))}</button>${items.map(a=>calendarCard(state,c,a)).join('')||'<span class="week-empty">—</span>'}</section>`;
  }).join('')}</div>`;
 }
 container.innerHTML=`${viewHead(c.planning,c.planningSubtitle,`<div class="plan-heading-actions"><button class="plan-button" data-show-board>▦ ${e(c.assignments)}</button><button class="plan-button" data-calendar-resource>＋ ${e(c.newResourceShort)}</button><button class="plan-button primary" data-calendar-session>＋ ${e(c.newSession)}</button></div>`)}${toolbar}<div data-calendar-surface data-day="${date}" data-calendar-period="${period}">${calendarPool(state,c)}<div class="calendar-feedback"><p data-calendar-notice role="status">${e(c.calendarHint)}</p><button type="button" data-calendar-clear hidden>${e(c.deselect)}</button></div>${calendar}</div>`;
 container.querySelector('.calendar-pool').open=poolOpen;
 const grid=container.querySelector('.court-calendar-scroll,.calendar-week');
 [grid.scrollLeft,grid.scrollTop]=scroll;
 bindCalendar(container,plannerContext());
 $('[data-show-board]').addEventListener('click',()=>{view='planner';renderView();});$('[data-calendar-resource]').addEventListener('click',()=>showResourceDialog(plannerContext()));$('[data-calendar-session]').addEventListener('click',()=>showSessionDialog(plannerContext()));
 $("[data-add-fitness]").addEventListener('click',fitnessDialog);$('#calendar-date').addEventListener('change',event=>{if(event.target.value){date=event.target.value;renderCalendar(container);}});$$('[data-date-shift]').forEach(b=>b.addEventListener('click',()=>{date=addDays(date,Number(b.dataset.dateShift)*(period==='week'?7:1));renderCalendar(container);}));$('[data-today]').addEventListener('click',()=>{date=today();renderCalendar(container);});$$('[data-period]').forEach(b=>b.addEventListener('click',()=>{period=b.dataset.period;renderCalendar(container);}));$('#resource-filter').addEventListener('change',event=>{filter=event.target.value;renderCalendar(container);});$$('[data-open-day]').forEach(b=>b.addEventListener('click',()=>{date=b.dataset.openDay;period='day';renderCalendar(container);}));
}

function fitnessDialog(){showStudioDialog(plannerContext());}

function wireSessionButtons(container){$$('[data-session]',container).forEach(b=>b.addEventListener('click',()=>sessionDialog(b.dataset.session)));}
function sessionDialog(id){
 const a=state.allocations.find(a=>a.id===id);if(!a)return;const b=state.bookings.find(b=>b.id===a.bookingId);
 modal(`<div class="admin-modal-content"><p class="eyebrow"><bdi>${e(b.reference)}</bdi> · ${statusBadge(b.status)}</p><h2 id="admin-modal-title">${e(bookingName(b))}</h2><p>${e(b.name)} · <bdi>${e(b.email)}</bdi></p><div class="session-facts">${b.leadCoachId?`<span>${e(c.leadCoach)}: ${e(coachName(b.leadCoachId))}</span>`:''}<span>${e(c.level)}: ${e(a.kind==='fitness'?c[a.trainingGoal||b.trainingGoal||'strength']:c[b.level==='club'?'clubLevel':b.level])}</span><span>${e(c.participants)}: ${a.participants}</span>${['training','match'].includes(a.kind)?`<span>${e(c.format)} · ${e(c[a.format||b.format])}</span>`:''}<span>${e(c.goals)}: ${b.goals.map(g=>e(c[g]||g)).join(', ')||'—'}</span></div><div class="session-attendee-names">${(a.attendees||[]).map(id=>{const p=personInfo(state,id);return `<span>${e(p?.name||`${c.player} ${(p?.index||0)+1}`)}</span>`;}).join('')}</div><form id="move-form"><h3>${e(c.move)}</h3><div class="form-two"><label>${e(c.date)}<input name="date" type="date" value="${a.date}" required></label><label>${e(c.resource)}<select name="resourceId">${state.settings.resources.filter(r=>r.active&&r.kind===a.kind).map(r=>`<option value="${r.id}"${r.id===a.resourceId?' selected':''}>${e(r.name)}</option>`).join('')}</select></label><label>${e(c.start)}<input name="start" type="time" step="1800" value="${time(a.start)}" required></label><label>${e(c.end)}<input name="end" type="time" step="1800" value="${time(a.end)}" required></label><label>${e(c.coach)}<select name="coachId"><option value="">${e(c.noCoach)}</option>${state.settings.coaches.filter(c=>c.active&&c.skills.includes(a.kind)).map(coach=>`<option value="${coach.id}"${coach.id===a.coachId?' selected':''}>${e(coach.name)}</option>`).join('')}</select></label></div><button class="button button-green" type="submit">${e(c.save)}</button><p class="app-error" data-dialog-error role="alert"></p></form><button class="underlink" data-open-booking>${e(c.edit)} · ${e(c.requests)} ↗</button></div>`);
 $('#move-form').addEventListener('submit',async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.target));try{await operation({type:'move',id,patch:{...values,start:mins(values.start),end:mins(values.end),coachId:values.coachId||null}});$('#admin-dialog').close();}catch(error){$('[data-dialog-error]').textContent=errorText(error,c);}});$('[data-open-booking]').addEventListener('click',()=>bookingDialog(b.id));
}
function renderRequests(container){
 const items=state.bookings.filter(b=>(status==='all'||b.status===status)&&(!query||`${b.name} ${b.groupName} ${b.reference} ${b.email}`.toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 container.innerHTML=`${viewHead(c.requests,'',`<button class="button button-outline" data-export>${e(c.export)} ↓</button>`)}<div class="request-filters"><input id="booking-search" type="search" placeholder="${e(c.search)}" value="${e(query)}"><select id="status-filter"><option value="all">${e(c.status)} · ${e(c.all)}</option>${['requested','confirmed','waiting','cancelled','declined'].map(s=>`<option value="${s}"${status===s?' selected':''}>${e(c[s])}</option>`).join('')}</select></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr>${[c.name,c.plan,c.date,c.participants,c.status,c.total,''].map(t=>`<th>${e(t)}</th>`).join('')}</tr></thead><tbody>${items.map(b=>`<tr><td><strong>${e(bookingName(b))}</strong><small><bdi>${e(b.reference)}</bdi>${b.demo?' · DEMO':''}</small></td><td>${({court:'Open Court',match:'Match Day',week:'Academy Week',gym:e(c.fitness)})[b.plan]}</td><td><bdi>${b.startDate}</bdi></td><td>${b.participants}</td><td>${statusBadge(b.status)}</td><td>${b.plan==='gym'?e(c.onRequest):money(b.quote?.total)}</td><td><button class="table-action" data-booking="${b.id}">${e(c.edit)} ↗</button></td></tr>`).join('')||`<tr><td colspan="7">${e(c.noRecords)}</td></tr>`}</tbody></table></div>`;
 if(store.enquiries?.length){
  const label={de:'Kontaktanfragen',en:'Contact enquiries',es:'Consultas de contacto',ar:'طلبات التواصل',ru:'Обращения'}[lang];
  const messages=document.createElement('section');messages.className='admin-panel';
  messages.innerHTML='<h2>'+e(label)+'</h2>'+store.enquiries.map(entry=>`<details><summary><strong>${e(entry.name)}</strong> · ${e(entry.email)}</summary><p>${e(entry.message)}</p><small>${[entry.program,entry['start-date'],entry.duration].map(e).filter(Boolean).join(' · ')}</small></details>`).join('');
  container.append(messages);
 }
 $('#booking-search').addEventListener('input',event=>{query=event.target.value;const position=event.target.selectionStart;renderRequests(container);$('#booking-search').focus();$('#booking-search').setSelectionRange(position,position);});$('#status-filter').addEventListener('change',event=>{status=event.target.value;renderRequests(container);});$$('[data-booking]').forEach(b=>b.addEventListener('click',()=>bookingDialog(b.dataset.booking)));$('[data-export]').addEventListener('click',exportState);
}
function bookingDialog(id){
 const b=state.bookings.find(b=>b.id===id);if(!b)return;if(b.plan==='gym'){showRosterEditor(plannerContext(),id);return;}const slots=sessionsForBooking(state,id).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start);
 modal(`<div class="admin-modal-content booking-detail"><p class="eyebrow"><bdi>${e(b.reference)}</bdi> ${statusBadge(b.status)}</p><h2 id="admin-modal-title">${e(bookingName(b))}</h2><p>${e(b.name)} · <bdi>${e(b.email)}</bdi> ${b.phone?' · '+e(b.phone):''}</p><div class="session-facts">${b.leadCoachId?`<span>${e(c.leadCoach)}: ${e(coachName(b.leadCoachId))}</span>`:''}<span>${e(c.level)}: ${e(c[b.level==='club'?'clubLevel':b.level])}</span><span>${e(c.participants)}: ${b.participants}</span>${['training','match'].includes(a.kind)?`<span>${e(c.format)} · ${e(c[a.format||b.format])}</span>`:''}<span>${e(c.surface)}: ${e(c[b.surface])}</span><span>${e(c.language)}: ${e(b.language)}</span><span>${e(c.goals)}: ${b.goals.map(g=>e(c[g])).join(', ')||'—'}</span></div>${b.notes?`<p class="booking-notes">${e(b.notes)}</p>`:''}${b.warnings?.length?`<p class="info-note">${b.warnings.map(w=>e(w==='language_to_confirm'?c.languageConfirm:w==='coach_alternative'?c.coachAlternative:w==='coach_assignment_needed'?c.coachOpen:c.waitingText)).join(' ')}</p>`:''}<div class="booking-status-actions">${slots.length&&!['cancelled','declined'].includes(b.status)?`<button class="button button-green" data-status="confirmed">${e(c.confirm)}</button>`:''}${!['cancelled','declined'].includes(b.status)?`<button class="button button-outline" data-status="cancelled">${e(c.cancel)}</button>`:''}</div><button class="underlink" data-edit-roster>${e(c.rosterEdit)} ↗</button><form id="reallocate-form"><h3>${e(c.reallocate)}</h3><div class="form-two"><label>${e(c.date)}<input name="startDate" type="date" value="${b.startDate}" required></label><label>${e(c.participants)}<input name="participants" type="number" min="1" max="100" value="${b.participants}" required></label><label>${e(c.windowStart)}<input name="windowStart" type="time" step="1800" value="${b.windowStart}" required></label><label>${e(c.windowEnd)}<input name="windowEnd" type="time" step="1800" value="${b.windowEnd}" required></label><label>${e(c.level)}<select name="level">${['beginner','club','competition','performance'].map(k=>`<option value="${k}"${b.level===k?' selected':''}>${e(c[k==='club'?'clubLevel':k])}</option>`).join('')}</select></label><label>${e(c.coach)}<select name="coach"><option value="auto">${e(c.auto)}</option>${b.plan==='court'?`<option value="none"${b.coach==='none'?' selected':''}>${e(c.noCoach)}</option>`:''}${state.settings.coaches.filter(c=>c.active).map(coach=>`<option value="${coach.id}"${coach.id===b.coach?' selected':''}>${e(coach.name)}</option>`).join('')}</select></label><label>${e(c.plan)}<select name="plan">${[['court','Open Court'],['match','Match Day'],['week','Academy Week']].map(([k,v])=>`<option value="${k}"${b.plan===k?' selected':''}>${v}</option>`).join('')}</select></label><label>${e(c.party)}<select name="party">${['individual','group','team','club'].map(k=>`<option value="${k}"${b.party===k?' selected':''}>${e(c[k])}</option>`).join('')}</select></label><label>${e(c.groupName)}<input name="groupName" value="${e(b.groupName)}" maxlength="120"></label><label>${e(c.format)}<select name="format">${['singles','doubles','drills'].map(k=>`<option value="${k}"${b.format===k?' selected':''}>${e(c[k])}</option>`).join('')}</select></label><label>${e(c.surface)}<select name="surface">${['clay','hard','any'].map(k=>`<option value="${k}"${b.surface===k?' selected':''}>${e(c[k])}</option>`).join('')}</select></label><label>${e(c.ball)}<select name="ball">${['yellow','green','orange','red'].map(k=>`<option value="${k}"${b.ball===k?' selected':''}>${e(c[k])}</option>`).join('')}</select></label><label>${e(c.language)}<select name="language">${['any','de','en','es','ar','ru'].map(k=>`<option value="${k}"${b.language===k?' selected':''}>${e(k==='any'?c.any:k)}</option>`).join('')}</select></label><label>${e(c.ageBand)}<select name="ageBand">${['adult','u10','u14','u18','mixed'].map(k=>`<option value="${k}"${b.ageBand===k?' selected':''}>${e(k==='adult'?c.adult:k==='mixed'?c.mixedAge:k.toUpperCase())}</option>`).join('')}</select></label><label>${e(c.hand)}<select name="hand">${['right','left','mixed'].map(k=>`<option value="${k}"${b.hand===k?' selected':''}>${e(c[k])}</option>`).join('')}</select></label><label>${e(c.rating)}<input name="rating" value="${e(b.rating)}" maxlength="70"></label><label>${e(c.preferredTime)}<input name="preferredTime" type="time" step="1800" value="${b.preferredTime}"></label><label>${e(c.resource)}<select name="preferredResource"><option value="auto">${e(c.auto)}</option>${state.settings.resources.filter(r=>r.active&&r.kind!=='fitness').map(r=>`<option value="${r.id}"${b.preferredResource===r.id?' selected':''}>${e(r.name)}</option>`).join('')}</select></label><label>${e(c.hours)}<input name="hours" type="number" min="1" max="4" step="0.5" value="${b.hours}"></label><label>${e(c.days)}<input name="days" type="number" min="1" max="7" value="${b.days}"></label><label>${e(c.weeks)}<input name="weeks" type="number" min="1" max="4" value="${b.weeks}"></label></div><div class="coach-options"><label><input type="checkbox" name="strictCoach"${b.strictCoach?' checked':''}>${e(c.strictCoach)}</label><label><input type="checkbox" name="strictLanguage"${b.strictLanguage?' checked':''}>${e(c.strictLanguage)}</label><label><input type="checkbox" name="fitness"${b.fitness?' checked':''}>${e(c.fitnessWanted)}</label></div><div class="coach-options"><span>${e(c.goals)}</span>${['technique','tactics','serve','fitness','mental','match'].map(k=>`<label><input type="checkbox" name="goals" value="${k}"${b.goals.includes(k)?' checked':''}>${e(c[k])}</label>`).join('')}</div><label>${e(c.notes)}<textarea name="notes" rows="3" maxlength="2000">${e(b.notes)}</textarea></label><button class="underlink" type="submit">${e(c.reallocate)} ↗</button><p class="app-error" data-dialog-error role="alert"></p></form><h3>${e(c.sessions)} · ${slots.length}</h3><div class="booking-session-list">${slots.map(a=>`<button data-session="${a.id}"><bdi>${a.date} · ${time(a.start)}–${time(a.end)}</bdi><span>${e(resourceName(a.resourceId))} · ${e(coachName(a.coachId))}</span>↗</button>`).join('')||`<p>${e(c.waitingText)}</p>`}</div></div>`);
 $$('[data-status]',$('#admin-dialog')).forEach(button=>button.addEventListener('click',async()=>{try{await operation({type:'status',id,status:button.dataset.status});$('#admin-dialog').close();}catch{}}));$('[data-edit-roster]').addEventListener('click',()=>showRosterEditor(plannerContext(),id));$('#reallocate-form').addEventListener('submit',async event=>{event.preventDefault();try{await operation({type:'reallocate',id,patch:{...Object.fromEntries(new FormData(event.target)),goals:new FormData(event.target).getAll('goals'),strictCoach:event.target.elements.strictCoach.checked,strictLanguage:event.target.elements.strictLanguage.checked,fitness:event.target.elements.fitness.checked}});bookingDialog(id);}catch(error){$('[data-dialog-error]').textContent=errorText(error,c);}});wireSessionButtons($('#admin-dialog'));
}
async function renderMedia(container){
 container.innerHTML=`${viewHead(c.media,c.mediaTitle)}<p class="admin-info">${e(c.mediaNote)}</p><input class="media-search" type="search" id="media-search" placeholder="${e(c.search)}" aria-label="${e(c.search)}"><div class="media-manager">${mediaSlots.map(([key,title,original,type])=>`<article class="media-card" data-media-card="${key}"><div class="media-preview ${type}" data-preview="${key}">${type==='video'?`<video muted playsinline controls preload="metadata" src="${e(original)}"></video>`:`<img src="${e(original)}" alt="${e(title)}" loading="lazy">`}</div><div class="media-card-info"><h2>${e(mediaTitle(key,title))}</h2><small><bdi>${key}</bdi></small><button class="underlink" data-media-edit="${key}">${e(c.edit)} ↗</button></div></article>`).join('')}</div>`;
 for(const [key,entry] of Object.entries(state.media)){const preview=$(`[data-preview="${key}"]`);if(!preview)continue;const url=await resolveMedia(entry.url);if(!url)continue;const node=preview.querySelector('img,video');node.src=url;node.style.objectPosition=entry.position||'50% 50%';}
 $('#media-search').addEventListener('input',event=>{const query=event.target.value.toLocaleLowerCase();$$('[data-media-card]').forEach(card=>card.hidden=!card.textContent.toLocaleLowerCase().includes(query));});
 $$('[data-media-edit]').forEach(button=>button.addEventListener('click',()=>mediaDialog(button.dataset.mediaEdit)));
}
function mediaDialog(key){
 const slot=mediaSlots.find(s=>s[0]===key),entry=state.media[key]||{};
 modal(`<div class="admin-modal-content"><p class="eyebrow">${e(c.media)}</p><h2 id="admin-modal-title">${e(mediaTitle(key,slot[1]))}</h2><form id="media-form"><label class="upload-drop">${e(c.upload)}<input name="file" type="file" accept="${slot[3]==='video'?'video/mp4,video/webm':'image/jpeg,image/png,image/webp,image/avif'}"><small>20 MB · ${slot[3]==='video'?'MP4 / WebM':'JPG / PNG / WebP / AVIF'}</small></label><label>${e(c.url)}<input name="url" value="${e(entry.url?.startsWith('local-media:')?'':entry.url||'')}" placeholder="https://…"></label><div class="form-two"><label>${e(c.alt)}<input name="alt" value="${e(entry.alt||'')}" maxlength="250"></label><label>${e(c.position)}<input name="position" value="${e(entry.position||'50% 50%')}" pattern="[0-9]{1,3}% [0-9]{1,3}%"></label></div><button class="button button-green" type="submit">${e(c.save)}</button><button class="underlink" type="button" data-reset-media>${e(c.reset)}</button><p class="app-error" data-dialog-error role="alert"></p></form></div>`);
 $('#media-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.target,button=$('[type=submit]',form);button.disabled=true;button.textContent=c.saving;try{let url=form.elements.url.value.trim()||entry.url;const file=form.elements.file.files[0];if(file)url=await store.upload(file);if(!url)throw new Error('invalid_media_url');await operation({type:'media',key,url,alt:form.elements.alt.value,position:form.elements.position.value});$('#admin-dialog').close();}catch(error){$('[data-dialog-error]').textContent=errorText(error,c);button.disabled=false;button.textContent=c.save;}});$('[data-reset-media]').addEventListener('click',async()=>{try{await operation({type:'media',key,reset:true});$('#admin-dialog').close();}catch{}});
}
function renderSettings(container){
 const s=state.settings;
 container.innerHTML=`${viewHead(c.settings,c.rulesNote)}<form id="settings-form"><section class="admin-panel"><h2>${e(c.pricing)}</h2><div class="settings-price-grid">${[['court','Open Court',c.perCourt],['match','Match Day',c.perDay],['week','Academy Week',c.perWeek],['coach',c.coach,c.perCourt]].map(([key,title,unit])=>`<label>${e(title)}<input name="price-${key}" type="number" min="0" step="1" max="99999" value="${s.prices[key]}" required><small>EUR · ${e(unit)}</small></label>`).join('')}</div><div class="form-two opening-hours"><label>${e(c.windowStart)}<input name="open" type="time" value="${time(s.open)}" step="1800" required></label><label>${e(c.windowEnd)}<input name="close" type="time" value="${time(s.close)}" step="1800" required></label></div></section><section class="admin-panel"><h2>${e(c.resources)}</h2><div class="admin-table-wrap"><table class="settings-table"><thead><tr>${['ID',c.name,c.resource,c.surface,c.capacity,c.active].map(t=>`<th>${e(t)}</th>`).join('')}</tr></thead><tbody>${s.resources.map(r=>`<tr data-settings-resource="${r.id}"><td><bdi>${r.id}</bdi></td><td><input data-field="name" value="${e(r.name)}" required maxlength="80" aria-label="${e(c.name)}"></td><td>${e(c[r.kind]||c.matchArea)}</td><td><select data-field="surface" aria-label="${e(c.surface)}">${(r.kind==='fitness'?['indoor']:r.kind==='sand'?['sand']:['clay','hard']).map(k=>`<option value="${k}"${k===r.surface?' selected':''}>${e(c[k]||k)}</option>`).join('')}</select></td><td><input data-field="capacity" type="number" min="1" max="${r.kind==='fitness'?5:r.kind==='sand'?2:4}" value="${r.capacity}" aria-label="${e(c.capacity)}"></td><td><input data-field="active" type="checkbox"${r.active?' checked':''} aria-label="${e(c.active)}"></td></tr>`).join('')}</tbody></table></div></section><section class="admin-panel"><div class="panel-heading"><h2>${e(c.coaches)}</h2><button type="button" data-add-coach>+ ${e(c.addCoach)}</button></div><div id="coach-settings">${s.coaches.map(coach=>coachSettings(coach)).join('')}</div></section><div class="settings-actions"><button class="button button-green" type="submit">${e(c.save)}</button><button class="button button-outline" type="button" data-export>${e(c.export)} ↓</button></div><p class="app-error" id="settings-error" role="alert"></p></form>`;
 $('[data-add-coach]').addEventListener('click',()=>$('#coach-settings').insertAdjacentHTML('beforeend',coachSettings({id:uid('coach'),name:'',skills:['training','match'],strengths:[],levels:['beginner','club','competition','performance'],languages:['en'],days:[1,2,3,4,5],start:480,end:1140,active:true})));
 $('[data-export]').addEventListener('click',exportState);
 $('#settings-form').addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target;
  const resources=$$('[data-settings-resource]').map(row=>({...s.resources.find(r=>r.id===row.dataset.settingsResource),name:$('[data-field=name]',row).value,surface:$('[data-field=surface]',row).value,capacity:Number($('[data-field=capacity]',row).value),active:$('[data-field=active]',row).checked}));
  const coaches=$$('[data-settings-coach]').map(row=>({id:row.dataset.settingsCoach,name:$('[data-field=name]',row).value,skills:$$('[data-field=skills]:checked',row).map(x=>x.value),strengths:$$('[data-field=strengths]:checked',row).map(x=>x.value),levels:$$('[data-field=levels]:checked',row).map(x=>x.value),languages:$('[data-field=languages]',row).value.split(',').map(v=>v.trim()),days:$('[data-field=days]',row).value.split(',').map(Number),start:mins($('[data-field=start]',row).value),end:mins($('[data-field=end]',row).value),active:$('[data-field=active]',row).checked}));
  try{await operation({type:'settings',settings:{...s,open:mins(form.elements.open.value),close:mins(form.elements.close.value),prices:Object.fromEntries(['court','match','week','coach'].map(k=>[k,Number(form.elements['price-'+k].value)])),resources,coaches}});}catch(error){$('#settings-error').textContent=errorText(error,c);}
 });
}
function coachSettings(coach){return `<article class="coach-setting" data-settings-coach="${coach.id}"><div class="form-three"><label>${e(c.name)}<input data-field="name" value="${e(coach.name)}" required maxlength="100"></label><label>${e(c.windowStart)}<input data-field="start" type="time" step="1800" value="${time(coach.start)}" required></label><label>${e(c.windowEnd)}<input data-field="end" type="time" step="1800" value="${time(coach.end)}" required></label></div><div class="form-two"><label>${e(c.languages)}<input data-field="languages" value="${coach.languages.join(',')}" required></label><label>${e(c.coachDays)}<input data-field="days" value="${coach.days.join(',')}" required pattern="[0-6](,[0-6])*"></label></div><div class="coach-options"><span>${e(c.skills)}</span>${['training','match','fitness','sand'].map(k=>`<label><input type="checkbox" data-field="skills" value="${k}"${coach.skills.includes(k)?' checked':''}>${e(c[k])}</label>`).join('')}<label><input type="checkbox" data-field="active"${coach.active?' checked':''}>${e(c.active)}</label></div><div class="coach-options"><span>${e(c.level)}</span>${['beginner','club','competition','performance'].map(k=>`<label><input type="checkbox" data-field="levels" value="${k}"${coach.levels.includes(k)?' checked':''}>${e(c[k==='club'?'clubLevel':k])}</label>`).join('')}</div><div class="coach-options"><span>${e(c.goals)}</span>${['technique','tactics','serve','fitness','mental','match'].map(k=>`<label><input type="checkbox" data-field="strengths" value="${k}"${(coach.strengths||[]).includes(k)?' checked':''}>${e(c[k])}</label>`).join('')}</div></article>`;}
function exportState(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Unity-Academy-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
window.addEventListener('storage',async event=>{if(state&&event.key==='unity-academy-beta-v1'&&store.mode==='local'){state=await store.load();renderView();}});
renderShell(document.documentElement.lang === lang && Boolean($('#admin-view')));
loadPlan();
