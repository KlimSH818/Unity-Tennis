(() => {
 'use strict';
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
 const data=JSON.parse($('#page-data').textContent),strings=data.strings;
 const formMode=window.UNITY_CONFIG?.formMode;
 const live=formMode==='netlify'||formMode==='firebase';
 const header=$('#header'),menu=$('.menu-toggle'),mobile=$('#mobile-nav'),dialog=$('#modal'),form=$('#enquiry-form');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const storage={get(key){try{return sessionStorage.getItem(key);}catch{return null;}},set(key,value){try{sessionStorage.setItem(key,value);}catch{}},remove(key){try{sessionStorage.removeItem(key);}catch{}}};
 const closeMenu=()=>{menu.setAttribute('aria-expanded','false');mobile.hidden=true;header.classList.remove('menu-open');};
 menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));mobile.hidden=!open;header.classList.toggle('menu-open',open);});
 $$('#mobile-nav a').forEach(a=>a.addEventListener('click',closeMenu));
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
 document.addEventListener('click',event=>{if(!header.contains(event.target))closeMenu();});
 window.addEventListener('resize',()=>{if(innerWidth>940)closeMenu();},{passive:true});
 const updateHeader=()=>header.classList.toggle('solid',scrollY>45);
 window.addEventListener('scroll',updateHeader,{passive:true});updateHeader();
 $$('[data-mode]').forEach(node=>node.hidden=live?node.dataset.mode==='preview':node.dataset.mode!=='preview');
 $('#language').addEventListener('change',event=>{
  if(form){const draft={};for(const field of form.elements){if(!field.name||['form-name','language','company-website'].includes(field.name))continue;draft[field.name]=field.type==='checkbox'?field.checked:field.value;}storage.set('unity-draft',JSON.stringify({values:draft,at:Date.now()}));}
  try{localStorage.setItem('unity-language',new URL(event.target.value,location.origin).pathname.split('/')[1]);}catch{}
  location.assign(event.target.value+(location.hash||''));
 });
 // Only hold a draft while the visitor changes language, never in persistent storage.
 if(form){
  const raw=storage.get('unity-draft');storage.remove('unity-draft');
  if(raw)try{const draft=JSON.parse(raw);if(Date.now()-draft.at<15*60*1000)for(const [name,value] of Object.entries(draft.values)){const field=form.elements.namedItem(name);if(field){if(field.type==='checkbox')field.checked=!!value;else field.value=value;}}}catch{}
  const requested=new URLSearchParams(location.search).get('program');
  if(requested&&[...form.elements.program.options].some(o=>o.value===requested))form.elements.program.value=requested;
  const submit=$('[data-submit]',form),status=$('#form-status');
  const enquiryId=formMode==='firebase'?crypto.randomUUID():null;
  submit.disabled=false;$('span',submit).textContent=live?strings.send:strings.preview;
  const readMessage=()=>{
   const values=new FormData(form),rows=[strings.subject,''];
   for(const [name,label] of Object.entries(data.labels)){
    const field=form.elements.namedItem(name);let value=String(values.get(name)||'').trim();
    if(field?.tagName==='SELECT')value=field.selectedOptions[0]?.textContent||value;
    rows.push(`${label}: ${value||'—'}`);
   }
   return rows.join('\n');
  };
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(submit.disabled)return;
   if(!form.reportValidity())return;
   const name=form.elements.name;
   if(!name.value.trim()){name.setCustomValidity(strings.requiredName);name.reportValidity();name.addEventListener('input',()=>name.setCustomValidity(''),{once:true});return;}
   status.textContent='';
   if(!live){
    const message=readMessage(),email='mailto:vini@unitytennis.com?subject='+encodeURIComponent(strings.subject)+'&body='+encodeURIComponent(message),wa='https://wa.me/34634828107?text='+encodeURIComponent(message);
    openModal(`<div class="preview-message"><h2 id="modal-title">${esc(strings.previewTitle)}</h2><p>${esc(strings.previewText)}</p><pre>${esc(message)}</pre><div class="review-actions"><a class="button button-green" href="${esc(email)}">${esc(strings.viaEmail)} ↗</a><a class="button button-outline" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${esc(strings.viaWhatsapp)} ↗</a></div><button class="underlink" data-edit>${esc(strings.edit)}</button></div>`);
    $('[data-edit]',dialog).addEventListener('click',()=>dialog.close());return;
   }
   submit.disabled=true;form.setAttribute('aria-busy','true');$('span',submit).textContent=strings.sending;
   try{
    const body=new URLSearchParams();for(const [key,value] of new FormData(form))body.append(key,String(value));
    if(formMode==='firebase'){
     const {submitContact}=await import('/firebase-intake.mjs');
     await submitContact(enquiryId,body);
    }else{
     const response=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString()});
     if(!response.ok)throw new Error('Form submission failed');
    }
    storage.set('unity-form-confirmed',JSON.stringify({at:Date.now(),lang:data.lang}));storage.remove('unity-draft');
    location.assign(form.getAttribute('action'));
   }catch{
    status.textContent=strings.error;submit.disabled=false;$('span',submit).textContent=strings.send;
   }finally{form.removeAttribute('aria-busy');}
  });
 }
 if(data.page==='thanks'){
  const raw=storage.get('unity-form-confirmed');storage.remove('unity-form-confirmed');let confirmed=false;
  try{const v=JSON.parse(raw);confirmed=v.lang===data.lang&&Date.now()-v.at<10*60*1000;}catch{}
  if(confirmed){$('[data-success-title]').innerHTML=esc(strings.successTitle).replace(/\n/g,'<br>');$('[data-success-copy]').textContent=strings.successText;}
 }
 function openModal(html,cls=''){
  dialog.className=cls;$('#modal-inner').innerHTML=html;document.body.classList.add('dialog-open');dialog.showModal();
 }
 $('.modal-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');$('#modal-inner').replaceChildren();});
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});
 // The full photograph stays intact in the viewer. Navigation works with mouse, keys and swipe.
 let galleryItems=[],galleryIndex=0,pointerStart=null;
 const galleryText=data.gallery||{previous:'Previous image',next:'Next image',of:'of'};
 function showGallery(index,focus=''){
  galleryIndex=(index+galleryItems.length)%galleryItems.length;const item=galleryItems[galleryIndex];
  const html=`<div class="gallery-stage"><img src="${esc(item.dataset.gallerySrc)}" alt="${esc(item.dataset.galleryCaption)}" decoding="async" draggable="false"></div><div class="gallery-viewer-bar"><button type="button" data-gallery-previous aria-label="${esc(galleryText.previous)}">←</button><div aria-live="polite"><h2 id="modal-title">${esc(item.dataset.galleryCaption)}</h2><span>${galleryIndex+1} ${esc(galleryText.of)} ${galleryItems.length}</span></div><button type="button" data-gallery-next aria-label="${esc(galleryText.next)}">→</button></div>`;
  if(!dialog.open)openModal(html,'gallery-dialog');else $('#modal-inner').innerHTML=html;
  $('[data-gallery-previous]',dialog).addEventListener('click',()=>showGallery(galleryIndex-1,'previous'));
  $('[data-gallery-next]',dialog).addEventListener('click',()=>showGallery(galleryIndex+1,'next'));
  if(focus)$(`[data-gallery-${focus}]`,dialog).focus();
  if(galleryItems.length>1){const prefetch=new Image();prefetch.src=galleryItems[(galleryIndex+1)%galleryItems.length].dataset.gallerySrc;}
 }
 $$('[data-gallery-src]').forEach(button=>button.addEventListener('click',()=>{const group=button.dataset.galleryGroup;galleryItems=$$('[data-gallery-src]').filter(b=>!b.hidden&&b.dataset.galleryGroup===group);showGallery(galleryItems.indexOf(button));}));
 $$('[data-gallery-filter]').forEach(button=>button.addEventListener('click',()=>{
  const filter=button.dataset.galleryFilter;
  $$('[data-gallery-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  $$('[data-gallery-part]').forEach(part=>{
   const tiles=$$('[data-gallery-src]',part);
   tiles.forEach(tile=>{
    const matches=filter==='encounters'?tile.hasAttribute('data-tour-moment'):tile.dataset.galleryCategory===filter;
    tile.hidden=filter!=='all'&&!matches;
   });
   part.hidden=tiles.every(tile=>tile.hidden);
  });
 }));
 dialog.addEventListener('keydown',event=>{if(!dialog.classList.contains('gallery-dialog'))return;const rtl=document.documentElement.dir==='rtl';if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();showGallery(galleryIndex+(event.key==='ArrowRight'?(rtl?-1:1):(rtl?1:-1)));}});
 dialog.addEventListener('pointerdown',event=>{if(dialog.classList.contains('gallery-dialog')&&event.target.closest('.gallery-stage'))pointerStart={x:event.clientX,y:event.clientY};});
 dialog.addEventListener('pointerup',event=>{if(!pointerStart)return;const dx=event.clientX-pointerStart.x,dy=event.clientY-pointerStart.y;pointerStart=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)showGallery(galleryIndex+(dx<0?1:-1));});
 dialog.addEventListener('pointercancel',()=>pointerStart=null);
 // One scroll calculation per animation frame. No wheel interception or scroll locking.
 const media=matchMedia('(prefers-reduced-motion: reduce)'),story=$('.scroll-story'),hero=$('.hero-story');
 let choice=false;try{choice=localStorage.getItem('unity-reduce-motion')==='true';}catch{}
 let reduced=false,raf=0,measureRaf=0,metrics=null,revealObserver;
 const clamp=n=>Math.max(0,Math.min(1,n));const ease=n=>{const p=clamp(n);return p*p*p*(p*(p*6-15)+10);};
 const shots=$$('[data-story-shot]'),steps=$$('.story-step'),buttons=$$('[data-motion-toggle]');
 const bounds=el=>{const r=el.getBoundingClientRect();return {top:r.top+scrollY,height:r.height};};
 function measure(){
  measureRaf=0;metrics={viewport:innerHeight,desktop:innerWidth>760,hero:hero?bounds(hero):null,cues:steps.map(step=>bounds($('.story-step-copy',step)).top-innerHeight*.62),distance:Math.max(180,Math.min(260,innerHeight*.28))};
  schedule();
 }
 function scheduleMeasure(){if(!measureRaf)measureRaf=requestAnimationFrame(measure);}
 function schedule(){if(!raf)raf=requestAnimationFrame(frame);}
 function frame(){
  raf=0;if(reduced||!metrics)return;
  if(hero&&metrics.hero&&scrollY<metrics.hero.top+metrics.hero.height)hero.style.setProperty('--hero-drift',`${(clamp(scrollY/Math.max(1,metrics.hero.height))*14).toFixed(2)}px`);
  if(story&&metrics.desktop){let active=0;shots.forEach((shot,i)=>{const reveal=i===0?1:ease((scrollY-metrics.cues[i])/metrics.distance);shot.style.clipPath=`inset(${((1-reveal)*100).toFixed(3)}% 0 0 0)`;if(reveal>=.5)active=i;});const label=$('.eyebrow',steps[active]).textContent;if($('#story-current-label').textContent!==label)$('#story-current-label').textContent=label;}
 }
 function applyMotion(){
  reduced=choice||media.matches;document.body.classList.toggle('reduced-motion',reduced);document.documentElement.style.scrollBehavior=reduced?'auto':'';
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(reduced)));
  revealObserver?.disconnect();
  if(reduced){hero?.style.setProperty('--hero-drift','0px');shots.forEach(s=>s.style.clipPath='');$$('.reveal').forEach(n=>n.classList.remove('is-pending'));}
  else{
   if('IntersectionObserver'in window){revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.remove('is-pending');entry.target.classList.add('is-visible');revealObserver.unobserve(entry.target);}}),{threshold:.05});$$('.reveal:not(.is-visible)').forEach(n=>{if(n.getBoundingClientRect().top>innerHeight){n.classList.add('is-pending');revealObserver.observe(n);}});}
  }
  scheduleMeasure();
 }
 if(story)story.classList.add('is-enhanced');
 buttons.forEach(button=>button.addEventListener('click',()=>{choice=!reduced;try{localStorage.setItem('unity-reduce-motion',String(choice));}catch{}applyMotion();}));
 media.addEventListener('change',applyMotion);window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',scheduleMeasure,{passive:true});
 document.fonts?.ready.then(scheduleMeasure);$$('img').forEach(image=>{if(!image.complete)image.addEventListener('load',scheduleMeasure,{once:true});});
 if('ResizeObserver'in window)new ResizeObserver(scheduleMeasure).observe($('#main'));
 applyMotion();measure();
})();
