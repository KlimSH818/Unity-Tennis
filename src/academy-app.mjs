import {AcademyStore,resolveMedia,safeText as e,errorText} from './academy-store.mjs';
import {today,addDays,quote,allocate,time,mins} from './booking-core.mjs';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const lang=document.documentElement.lang,copy=window.ACADEMY_COPY[lang]||window.ACADEMY_COPY.en;
const store=new AcademyStore();let state;
const money=value=>new Intl.NumberFormat(lang==='ar'?'ar-AE':lang,{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2}).format(value);
async function applyMedia(){
 for(const [key,entry] of Object.entries(state.media||{})){
  if(!document.querySelector(`[data-media-slot="${key}"]`))continue;
  const url=await resolveMedia(entry.url);if(!url)continue;
  $$(`[data-media-slot="${key}"]`).forEach(node=>{
   if(node.tagName==='IMG'){
    const replaced=new URL(url,document.baseURI).href!==node.src;
    node.src=url;node.removeAttribute('srcset');node.style.objectPosition=entry.position||'50% 50%';
    if(entry.alt)node.alt=entry.alt;
    else if(replaced&&node.dataset.mediaFallback)node.alt=node.dataset.mediaFallback;
    const gallery=node.closest('[data-gallery-src]');
    if(gallery){
     gallery.dataset.gallerySrc=url;
     const caption=entry.alt || (replaced && gallery.dataset.galleryFallback);
     if(caption){
      const credit=replaced?null:gallery.querySelector('.tour-photo-credit');
      const description=[caption,credit?.textContent].filter(Boolean).join(' · ');
      gallery.dataset.galleryCaption=description;
      gallery.setAttribute('aria-label',[gallery.dataset.galleryOpen,description].filter(Boolean).join(' · '));
      node.alt=caption;
      const visible=gallery.querySelector('.tour-photo-caption, .gallery-tile-caption');
      if(visible){
       const label=document.createElement('bdi');label.className='tour-photo-name';label.textContent=caption;
       visible.className='tour-photo-caption';visible.replaceChildren(label);
       if(credit)visible.append(credit);
      }
     }
    }
   }
   else if(node.tagName==='SOURCE' && node.src!==new URL(url,document.baseURI).href){
    for(const source of node.parentElement.querySelectorAll('source')){
     source.removeAttribute('type');
     source.src=url;
    }
    node.parentElement.load();
   }
   else if(node.tagName==='VIDEO')node.poster=url;
  });
 }
}
function updatePrices(){for(const node of $$('[data-price-plan]'))node.textContent=money(state.settings.prices[node.dataset.pricePlan]);}
async function boot(){
 try{state=await store.load();await applyMedia();updatePrices();if($('#booking-app'))renderBooking();}
 catch(error){if($('#booking-app'))$('#booking-app').innerHTML=`<p class="app-error" role="alert">${e(copy.error)} <a href="mailto:vini@unitytennis.com">vini@unitytennis.com</a></p>`;}
}
function renderBooking(){
 const requestId='rq_'+crypto.randomUUID();const c=copy,root=$('#booking-app');const fromQuery=new URLSearchParams(location.search).get('plan');let step=0;
 const option=(value,label)=>`<option value="${value}">${e(label)}</option>`;
 const select=(name,label,options)=>`<label>${e(label)}<select name="${name}">${options.map(([v,l])=>option(v,l)).join('')}</select></label>`;
 const input=(name,label,attrs='')=>`<label>${e(label)}<input name="${name}" ${attrs}></label>`;
 const plans=[['court','Open Court'],['match','Match Day'],['week','Academy Week']];
 root.innerHTML=`<p class="app-mode ${store.mode}" role="status">${e(store.mode==='server'?c.serverNotice:c.localNotice)}</p><div class="booking-layout"><div><div class="booking-steps">${[c.stepPlan,c.stepTennis,c.stepContact].map((s,i)=>`<button type="button" data-step="${i}" aria-current="${i===0?'step':'false'}"><i aria-hidden="true">${['↗','◉','✓'][i]}</i><span>${e(s)}</span></button>`).join('')}</div><form id="booking-form"><fieldset data-step-panel="0"><legend>${e(c.stepPlan)}</legend><div class="form-two">${select('plan',c.plan,plans)}${select('party',c.party,[['individual',c.individual],['group',c.group],['team',c.team],['club',c.club]])}${input('groupName',c.groupName,'maxlength="120"')}${input('participants',c.participants,'type="number" min="1" max="100" value="1" required')}${input('startDate',c.date,`type="date" min="${today()}" value="${addDays(today(),1)}" required`)}${input('hours',c.hours,'type="number" min="1" max="4" step="0.5" value="1" data-only="court"')}${input('days',c.days,'type="number" min="1" max="7" value="1" data-only="short"')}${input('weeks',c.weeks,'type="number" min="1" max="4" value="1" data-only="week"')}</div><p class="field-note">${e(c.capacityHint)}</p><label>${e(c.roster)}<textarea name="rosterText" rows="3" maxlength="12000" placeholder="${e(c.rosterHint)}"></textarea></label><p class="field-note">${e(c.timezone)}</p><div class="form-three">${input('windowStart',c.windowStart,'type="time" step="1800" value="08:00" required')}${input('preferredTime',c.preferredTime,'type="time" step="1800" value="09:00" required')}${input('windowEnd',c.windowEnd,'type="time" step="1800" value="19:00" required')}</div></fieldset>
 <fieldset data-step-panel="1" hidden><legend>${e(c.stepTennis)}</legend><div class="form-two">${select('level',c.level,[['club',c.clubLevel],['beginner',c.beginner],['competition',c.competition],['performance',c.performance]])}${select('ageBand',c.ageBand,[['adult',c.adult],['u10','U10'],['u14','U14'],['u18','U18'],['mixed',c.mixedAge]])}${input('rating',c.rating,'maxlength="70"')}${select('format',c.format,[['drills',c.drills],['singles',c.singles],['doubles',c.doubles]])}${select('surface',c.surface,[['clay',c.clay],['hard',c.hard],['any',c.any]])}${select('ball',c.ball,[['yellow',c.yellow],['green',c.green],['orange',c.orange],['red',c.red]])}${select('hand',c.hand,[['mixed',c.mixed],['right',c.right],['left',c.left]])}${select('language',c.language,[['any',c.any],['de','Deutsch'],['en','English'],['es','Español'],['ar','العربية'],['ru','Русский']])}${select('coach',c.coach,[['auto',c.auto],['none',c.noCoach],...state.settings.coaches.filter(x=>x.active).map(x=>[x.id,x.name])])}${select('preferredResource',c.resource,[['auto',c.auto],...state.settings.resources.filter(x=>x.active&&x.kind!=='fitness').map(x=>[x.id,x.name])])}</div><div class="choice-checks"><label><input type="checkbox" name="strictCoach">${e(c.strictCoach)}</label><label><input type="checkbox" name="strictLanguage">${e(c.strictLanguage)}</label><label><input type="checkbox" name="fitness">${e(c.fitnessWanted)}</label></div><div class="goal-options"><p>${e(c.goals)}</p>${['technique','tactics','serve','fitness','mental','match'].map(k=>`<label><input type="checkbox" name="goals" value="${k}"><span>${e(c[k])}</span></label>`).join('')}</div></fieldset>
 <fieldset data-step-panel="2" hidden><legend>${e(c.stepContact)}</legend><div class="form-two">${input('name',c.name,'autocomplete="name" maxlength="120" required')}${input('email',c.email,'type="email" autocomplete="email" maxlength="254" required')}${input('phone',c.phone,'type="tel" autocomplete="tel" maxlength="50"')}</div><label>${e(c.notes)}<textarea name="notes" rows="4" maxlength="2000" placeholder="${e(c.notesHint)}"></textarea></label><label class="booking-consent"><input type="checkbox" name="consent" required><span>${e(c.consent)} <a href="/${lang}/privacy.html">↗</a></span></label></fieldset>
 <div class="booking-form-actions"><button type="button" class="button button-outline" data-previous hidden>←</button><button type="button" class="button button-green" data-next>${e(c.stepTennis)} →</button><button type="submit" class="button button-green" data-book-submit hidden>${e(c.submit)} ↗</button></div><p class="app-error" id="booking-error" role="alert"></p></form></div><aside class="booking-summary"><p class="eyebrow">${e(c.estimate)}</p><h2 id="summary-plan">Open Court</h2><div class="summary-price"><strong id="booking-total"></strong><span>${e(c.total)}</span></div><div id="booking-summary-details"></div><p class="price-disclaimer">${e(c.priceNote)}</p><p class="fine-print">${e(c.requestNote)}</p></aside></div>`;
 const form=$('#booking-form'),f=form.elements;
 if(['court','match','week'].includes(fromQuery))f.plan.value=fromQuery;
 const draftKey='unity-booking-draft';
 try{const draft=JSON.parse(sessionStorage.getItem(draftKey));if(draft&&Date.now()-draft.at<900000)for(const [name,value] of Object.entries(draft.values)){const field=f.namedItem(name);if(name==='goals'&&Array.isArray(value)){form.querySelectorAll('[name=goals]').forEach(n=>n.checked=value.includes(n.value));continue;}if(!field)continue;if(field.type==='checkbox')field.checked=!!value;else if(typeof value==='string')field.value=value;}sessionStorage.removeItem(draftKey);}catch{}
 function values(){const data=Object.fromEntries(new FormData(form));return {...data,goals:new FormData(form).getAll('goals'),participants:Number(f.participants.value),hours:Number(f.hours.value),days:Number(f.days.value),weeks:Number(f.weeks.value),fitness:f.fitness.checked,strictCoach:f.strictCoach.checked,strictLanguage:f.strictLanguage.checked,consent:f.consent.checked,locale:lang};}
 const go=index=>{step=Math.max(0,Math.min(2,index));$$('[data-step-panel]',form).forEach((p,i)=>p.hidden=i!==step);$$('[data-step]').forEach((b,i)=>b.setAttribute('aria-current',i===step?'step':'false'));$('[data-previous]').hidden=step===0;$('[data-next]').hidden=step===2;$('[data-book-submit]').hidden=step!==2;$('[data-next]').textContent=[c.stepTennis+' →',c.stepContact+' →'][step]||'';$('#booking-error').textContent='';};
 function validStep(){const fields=$$(`[data-step-panel="${step}"] input,[data-step-panel="${step}"] select`,form).filter(x=>!x.disabled);for(const field of fields)if(!field.reportValidity())return false;const v=values();if((v.party==='club'||v.party==='team')&&!v.groupName.trim()){$('#booking-error').textContent=c.validationError;f.groupName.focus();return false;}if(mins(v.windowEnd)<=mins(v.windowStart)||v.format==='doubles'&&v.participants<4){$('#booking-error').textContent=c.validationError;return false;}return true;}
 $$('[data-step]').forEach(b=>b.addEventListener('click',()=>{const index=Number(b.dataset.step);if(index<step||validStep())go(index);}));
 $('[data-next]').addEventListener('click',()=>{if(validStep())go(step+1);});$('[data-previous]').addEventListener('click',()=>go(step-1));
 function update(){
  const v=values();$$('[data-only]').forEach(input=>{const visible=input.dataset.only===v.plan||input.dataset.only==='short'&&v.plan!=='week';input.closest('label').hidden=!visible;});
  if(v.plan!=='court'&&f.coach.value==='none')f.coach.value='auto';f.coach.querySelector('[value="none"]').disabled=v.plan!=='court';if(v.plan==='week'){f.fitness.checked=true;f.fitness.disabled=true;}else f.fitness.disabled=false;
  const estimate=quote({...v,coach:f.coach.value},state.settings);$('#summary-plan').textContent=plans.find(x=>x[0]===v.plan)[1];$('#booking-total').textContent=money(estimate.total);
  $('#booking-summary-details').innerHTML=`<dl><div><dt>${e(c.participants)}</dt><dd>${e(v.participants)}</dd></div><div><dt>${e(c.date)}</dt><dd>${e(v.startDate)}</dd></div><div><dt>${e(c.windowStart)} / ${e(c.windowEnd)}</dt><dd dir="ltr">${e(v.windowStart)} – ${e(v.windowEnd)}</dd></div><div><dt>${e(c.resource)}</dt><dd>${e(estimate.courts)}</dd></div></dl>`;
 }
 form.addEventListener('keydown',event=>{if(event.key==='Enter'&&step<2&&event.target.tagName!=='TEXTAREA'){event.preventDefault();if(validStep())go(step+1);}});form.addEventListener('input',update);form.addEventListener('change',update);update();go(0);
 // Preserve this form when the site language selector navigates to the translated page.
 const language=$('#language');language?.addEventListener('change',()=>{const v=values();try{sessionStorage.setItem(draftKey,JSON.stringify({at:Date.now(),values:{...v,participants:String(v.participants),hours:String(v.hours),days:String(v.days),weeks:String(v.weeks)}}));}catch{}},true);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!validStep())return;const button=$('[data-book-submit]');if(button.disabled)return;button.disabled=true;button.textContent=c.saving;
  try{const result=await store.mutate({type:'create',booking:{...values(),requestId}});state=store.state;sessionStorage.removeItem(draftKey);renderSuccess(result.result);}catch(error){if((error.code||error.message)==='revision_conflict'){try{state=await store.load();update();}catch{}}$('#booking-error').textContent=errorText(error,c);button.disabled=false;button.textContent=c.submit;}
 });
}
function renderSuccess(result){
 const c=copy,b=result.booking,allocations=result.allocations||[],coachName=id=>state.settings.coaches.find(c=>c.id===id)?.name||c.noCoach;
 $('#booking-app').innerHTML=`<section class="booking-result"><span class="success-mark">✓</span><p class="eyebrow">${e(c.reference)} · <bdi>${e(b.reference)}</bdi></p><h2>${e(c.submitted)}</h2><p class="lead">${e(b.status==='pending_review'?c.pendingReview:b.status==='waiting'?c.waitingText:c.allocatedText)}</p>${b.leadCoachId?`<p class="lead-coach-note">${e(c.leadCoach)}: <strong>${e(coachName(b.leadCoachId))}</strong></p>`:''}${store.mode==='local'?`<p class="app-mode local">${e(c.localNotice)}</p>`:''}${allocations.length?`<div class="result-sessions">${allocations.slice(0,12).map(a=>`<article><strong><bdi>${e(a.date)} · ${time(a.start)}–${time(a.end)}</bdi></strong><span>${e(state.settings.resources.find(r=>r.id===a.resourceId)?.name)} · ${e(a.participants)} · ${e(coachName(a.coachId))}</span></article>`).join('')}${allocations.length>12?`<p>+ ${allocations.length-12} ${e(c.sessions)}</p>`:''}</div>`:''}<p class="fine-print">${e(c.requestNote)}</p><div class="result-actions"><button class="button button-green" data-another>${e(c.newRequest)}</button><a class="underlink" href="/admin/index.html">${e(c.viewAdmin)} ↗</a></div></section>`;
 $('[data-another]').addEventListener('click',renderBooking);$('#booking-app').scrollIntoView({behavior:document.body.classList.contains('reduced-motion')?'auto':'smooth',block:'start'});
}
boot();
