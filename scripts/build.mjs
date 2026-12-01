import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import {initialState, MAX_PLAYERS_ON_SITE} from '../src/booking-core.mjs';
import {STORY} from '../src/academy-story.mjs';
import {MALLORCA, academyMap, januaryClimate, mallorcaPhotos, photoLicense, travelRoutes} from '../src/mallorca.mjs';
import {renderPalmaMap} from './palma-map.mjs';
import {adminShell} from '../src/admin-shell.mjs';
import {PHOTOS,PHOTO_ALIASES,PHOTO_TEXT,TOUR_MOMENTS,TOUR_TEXT,photoLabel,photoAlt,photoPlace,tourCaption} from '../src/photo-library.mjs';
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const forFirebase = process.argv[2] === '--firebase-public';
const out = forFirebase ? path.resolve(process.argv[3]) : path.join(root, 'public');
const context = {}; context.window = context; vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root,'src/content.js'),'utf8'), context);
const content = context.CONTENT;
const upgrade = require('../src/upgrade-content.cjs');
require('../src/locales-extra.cjs')(content,upgrade);
const academyCopy=require('../src/academy-copy.cjs');
require('../src/person-copy.cjs')(academyCopy);
require('../src/planner-copy.cjs')(academyCopy);
const langs = ['en','de','es','ar','ru'];
if (forFirebase) {
 const pending={
  de:'Deine Anfrage ist eingegangen. Das Team prüft die Platz- und Trainerzuordnung, sobald es den Planer öffnet.',
  en:'We have received your request. The team reviews your court and coach when it opens the planner.',
  es:'Hemos recibido tu solicitud. El equipo revisará la pista y el entrenador cuando abra el planificador.',
  ar:'استلمنا طلبك. سيراجع الفريق الملعب والمدرّب عند فتح المخطّط.',
  ru:'Ваша заявка получена. Команда проверит корт и тренера при открытии планировщика.'
 };
 const betaOnly={de:'Beta-Test · Bitte verwende nur fiktive Angaben.',en:'Beta test · Please use fictional details only.',es:'Prueba beta · Utiliza solo datos ficticios.',ar:'اختبار تجريبي · يُرجى استخدام بيانات وهمية فقط.',ru:'Бета-тест · Используйте только вымышленные данные.'};
 const local={
  de:'In der Geräte-Demo bleiben Testbuchungen und Planänderungen in diesem Browser.',
  en:'In the device demo, test bookings and schedule changes stay in this browser.',
  es:'En la demo local, las reservas de prueba y los cambios de horario quedan en este navegador.',
  ar:'في العرض التجريبي المحلي تبقى الحجوزات التجريبية والتغييرات في هذا المتصفّح.',
  ru:'В локальной демоверсии тестовые заявки и изменения расписания сохраняются в этом браузере.'
 };
 const records = {
  de:'Unity Tennis speichert Buchungsanfragen, Kontaktdaten und die Trainingsplanung in Google Firebase. Berechtigte Teammitglieder bearbeiten dort deine Anfrage und planen deine Einheiten.',
  en:'Unity Tennis stores booking enquiries, contact details and training schedules in Google Firebase. Authorised team members use them to respond to your enquiry and plan your sessions.',
  es:'Unity Tennis guarda las solicitudes, los datos de contacto y los horarios de entrenamiento en Google Firebase. El equipo autorizado los utiliza para atender tu solicitud y planificar tus sesiones.',
  ar:'تخزّن أكاديمية يونيتي طلبات الحجز وبيانات الاتصال وجداول التدريب في Google Firebase. يستخدم الفريق المخوّل هذه البيانات للرد على طلبك وتنظيم حصصك.',
  ru:'Unity Tennis хранит заявки, контактные данные и расписание тренировок в Google Firebase. Уполномоченные сотрудники используют их для ответа на запрос и планирования занятий.'
 };
 for (const lang of langs) {
  upgrade[lang].privacyLive = upgrade[lang].privacyLive.replace(/Netlify(?: Forms)?/gi,'Google Firebase');
  academyCopy[lang].recordsPrivacy = records[lang];
  academyCopy[lang].localPrivacy = local[lang];
  academyCopy[lang].serverNotice=betaOnly[lang]+' '+academyCopy[lang].serverNotice;
  upgrade[lang].form.intro=betaOnly[lang]+' '+upgrade[lang].form.intro;
  academyCopy[lang].pendingReview = pending[lang];
  academyCopy[lang].roomPlanning = {de:'Gemeinsamer Testplan · bitte nur fiktive Daten verwenden',en:'Shared demo planner · use fictional details only',es:'Plan de prueba compartido · usa solo datos ficticios',ar:'جدول تجريبي مشترك · استخدم بيانات وهمية فقط',ru:'Общий тестовый план · используйте только вымышленные данные'}[lang];
 }
}
for(const lang of langs){const t=content[lang],u=upgrade[lang],a=academyCopy[lang];u.hero=STORY[lang].intro;u.goals=[[a.trainTitle,a.trainText],[a.learnTitle,a.learnText],[a.liveTitle,a.liveText]];u.request=a.book;t.coaches[0].bio=a.viniBio;t.coaches[1].bio=a.matiasBio;u.pageTitles.pricing=a.pricing;u.pageTitles.booking=a.book;u.pageTitles.gallery=PHOTO_TEXT[lang].gallery;u.pageTitles.journal=PHOTO_TEXT[lang].journal;a.capacityHint=STORY[lang].capacityHint;}
const pages = ['gallery','journal','home','programs','high-performance','tournament-tours','college','grand-slam','academy','team','players','contact','privacy','legal','thanks','pricing','booking'];
const names = {home:'index',programs:'programs','high-performance':'high-performance','tournament-tours':'tournament-tours',college:'college','grand-slam':'grand-slam',academy:'academy',team:'team',players:'players',contact:'contact',privacy:'privacy',legal:'legal',thanks:'thank-you'};
names.gallery='gallery';names.journal='journal';names.pricing='pricing';names.booking='booking';
const programKeys = ['high-performance','tournament-tours','college','grand-slam'];
const e = value => { if (typeof value === 'object') throw new Error('Text must be a string, received object'); return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); };
const lines = s => e(s).replace(/\n/g,'<br>');
const clean = s => String(s).replace(/^\d{2}\s*\/\s*/, '');
const arrow = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.5"/></svg>';
const diag = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14" stroke="currentColor" stroke-width="1.5"/></svg>';
const filmRevision='?v=slow-photos-1';
const sizes=Object.fromEntries(PHOTOS.map(p=>[p.key,[p.width,p.height]]));sizes['tennis-film-poster']=[1152,864];
const tourPhotos=Object.keys(TOUR_MOMENTS).map(key=>{
 const photo=PHOTOS.find(item=>item.key===key);
 if(!photo) throw new Error('Unknown tour photograph: '+key);
 return photo;
});
const otherPhotos=PHOTOS.filter(photo=>!TOUR_MOMENTS[photo.key]);
const renderImage=(key,alt,{lazy=true,cls='',size='(max-width: 760px) 90vw, 45vw',lang='en',position}={})=>{
 key=PHOTO_ALIASES[key]||key;const photo=PHOTOS.find(p=>p.key===key),[w,h]=sizes[key]||[1200,800];
 if(photo)alt=photo.key==='coaching-grass'?STORY[lang].coachPhotoAlt:photoAlt(photo,lang);
 const revision=key==='tennis-film-poster'?filmRevision:'';
 const candidates=[480,640,800,1200,w].filter((width,i,a)=>a.indexOf(width)===i&&fs.existsSync(path.join(out,`assets/${key}${width===w?'':'-'+width}.webp`))).sort((a,b)=>a-b);
 const fallback=TOUR_MOMENTS[key]?` data-media-fallback="${e(PHOTO_TEXT[lang].alts[photo.category])}"`:'';
 return `<img data-media-slot="${key==='tennis-film-poster'?'hero-poster':key}"${fallback} src="/assets/${key}.webp${revision}" ${candidates.length>1?`srcset="${candidates.map(width=>`/assets/${key}${width===w?'':'-'+width}.webp${revision} ${width}w`).join(', ')}" sizes="${size}"`:''} width="${w}" height="${h}" alt="${e(alt)}" ${lazy?'loading="lazy"':'fetchpriority="high"'} decoding="async" class="${cls}"${photo?` style="object-position:${position||photo.position}"`:''}>`;
};
const href = (lang,page='home') => `/${lang}/${names[page]}.html`;
const btn = (label,url,cls='button',external=false) => `<a class="${cls}" href="${e(url)}"${external?' target="_blank" rel="noopener noreferrer"':''}><span>${e(label)}</span>${external?diag:arrow}</a>`;
const list = (items,cls='checklist')=>`<ul class="${cls}">${items.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`;
const mapUrl = academyMap;
function generate(lang,page){
 const t=content[lang],u=upgrade[lang],a=academyCopy[lang],f=PHOTO_TEXT[lang],story=STORY[lang];
 const island=MALLORCA[lang];
 const img=(key,alt,opts={})=>renderImage(key,alt,{...opts,lang});
 const address='<address dir="ltr">Camí de Muntanya 293<br>07199 Palma · Mallorca</address>';
 const locale=lang==='ar'?'ar-EG':lang;
 const number=new Intl.NumberFormat(locale);
 const celsius=new Intl.NumberFormat(locale,{style:'unit',unit:'celsius',maximumFractionDigits:1});
 const routeLinks=()=>`<ul class="mallorca-routes">${travelRoutes.map(({href: route,min,max},i)=>`<li><a href="${e(route)}" target="_blank" rel="noopener noreferrer"><span>${e(island.routes[i])}</span><strong><bdi dir="ltr">${number.format(min)}–${number.format(max)}</bdi> ${e(island.minute)}</strong>${diag}</a></li>`).join('')}</ul>`;
 const islandGallery=()=>{
   const images=[img('unity-together','',{size:'(max-width: 540px) 88vw, 30vw'}), ...mallorcaPhotos.map((photo,i)=>
     `<img src="/assets/${photo.file}" width="${photo.width}" height="${photo.height}" alt="${e(island.photoAlt[i])}" loading="lazy" decoding="async">`)];
   const captions=[[island.courtTitle,island.courtText],[island.beachTitle,island.beachText],[island.familyTitle,island.familyText]];
   return `<div class="mallorca-photos">${captions.map(([title,text],i)=>
     `<figure${i===1?' id="beach-training"':''}>${images[i]}<figcaption><h3>${e(title)}</h3><p>${e(text)}</p></figcaption></figure>`).join('')}</div>`;
 };
 const islandSection=()=>`<section class="mallorca-home" id="mallorca" aria-labelledby="mallorca-title"><div class="section-shell">
   <div class="mallorca-intro"><div><h2 id="mallorca-title">${e(island.title)}</h2><p>${e(island.intro)}</p>
    <div class="mallorca-actions">${btn(island.book,href(lang,'booking')+'?plan=week','button button-green')}${btn(island.arrival,href(lang,'contact')+'#arrival','underlink')}</div></div>
    <div class="mallorca-climate"><h3 id="palma-climate">${e(island.climateTitle)}</h3>
     <dl aria-labelledby="palma-climate">
      <div><dt>${e(island.highLabel)}</dt><dd><bdi>${e(celsius.format(januaryClimate.meanDailyHigh))}</bdi></dd></div>
      <div><dt>${e(island.sunshineLabel)}</dt><dd><bdi>${e(number.format(januaryClimate.sunshineHours))}</bdi></dd></div>
     </dl>
     <a class="climate-source" href="${e(januaryClimate.source)}" rel="external">${e(island.climateSource)}</a>
    </div>
   </div>
   ${islandGallery()}
   <div id="location-map" class="mallorca-visit">${renderPalmaMap(island,u.close,e)}
    <div class="mallorca-trip"><h3>${e(island.location)}</h3>${address}${routeLinks()}<p class="mallorca-note">${e(island.travelNote)}</p></div></div>
   <a class="mallorca-credits" href="${href(lang,'legal')}#mallorca-photos">${e(island.credit)}</a>
  </div></section>`;
 const staysLink=(label,area)=>btn(label,'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:'Alojamientos en '+area+', Palma de Mallorca, España'}),'underlink',true);
 const arrivalSection=()=>`<div id="arrival" class="arrival">
   <h2>${e(island.arrival)}</h2><div class="arrival-columns"><div><h3>${e(island.airport)}</h3><p>${e(island.airportText)}</p>${address}
   ${btn(u.directions,mapUrl,'underlink',true)}${routeLinks()}<p class="mallorca-note">${e(island.travelNote)}</p>
   </div><div><h3>${e(island.stay)}</h3><p>${e(island.stayText)}</p><div class="arrival-links">
    ${staysLink(island.beachStay,'Platja de Palma')}${staysLink(island.cityStay,'el casco antiguo')}</div></div></div></div>`;
 const localPhotoCredits=()=>`<h2 id="mallorca-photos">${e(island.credit)} · Mallorca</h2><ul class="mallorca-attribution">
   ${mallorcaPhotos.map((photo,i)=>`<li><a href="${e(photo.source)}" rel="external">${e(island.captions[i+1])}</a> · ${e(photo.author)} · Wikimedia Commons</li>`).join('')}
  </ul><p>${e(island.crop)} <a class="underlink" href="${photoLicense}" rel="license">CC BY-SA 4.0</a></p>`;
 const programTitle=i=>i===3?u.slamName:t.programs[i].name;
 const requestUrl=i=>`${href(lang,'contact')}?program=${programKeys[i]}#enquiry`;
 const sectionHead=(eyebrow,title,copy='',link='')=>`<div class="section-head reveal"><div><p class="eyebrow">${e(clean(eyebrow))}</p><h2>${lines(title)}</h2></div><div class="section-summary">${copy?`<p>${e(copy)}</p>`:''}${link}</div></div>`;
 const cta=()=>`<section class="section-shell next-step"><div><p class="eyebrow">UNITY TENNIS · MALLORCA</p><h2>${lines(u.ctaTitle)}</h2><p>${e(u.ctaText)}</p></div>${btn(a.book,href(lang,'booking'),'button button-lime')}</section>`;
 const programCards=(all=false)=>`<div class="program-grid">${(all?[0,1,2,3]:[0,1,2]).map(i=>{
  const p=t.programs[i];const photo=['court-preparation','shanghai-team','wimbledon-team','wimbledon-stadium'][i];const alt=i===2?t.academyPhoto:i===3?t.welcome.alt:p.alt;
  return `<article class="program-card reveal"><a href="${href(lang,programKeys[i])}" class="card-image">${img(photo,alt,{size:'(max-width: 760px) 90vw, 30vw'})}<span class="image-link">${diag}</span></a><p class="eyebrow">${e(i===3?t.slam.tag:p.tag)}</p><h3><a href="${href(lang,programKeys[i])}">${e(programTitle(i))}</a></h3><p>${e(i===3?t.slam.text:p.text)}</p><span class="program-fact">${e(i===3?({de:'Australien · Frankreich · Großbritannien · USA',en:'Australia · France · Great Britain · USA',es:'Australia · Francia · Gran Bretaña · EE. UU.',ar:'أستراليا · فرنسا · بريطانيا · أمريكا',ru:'Австралия · Франция · Великобритания · США'}[lang]):u.programFacts[i])}</span>${btn(t.details,href(lang,programKeys[i]),'underlink')}</article>`;
 }).join('')}</div>`;
 const coachCards=()=>`<div class="coach-grid coach-grid-personal">${t.coaches.map((c,i)=>`<article class="coach-card reveal"><span class="coach-initials" aria-hidden="true">${i?'MC':'VO'}</span><div><p class="eyebrow">${e(c.role)}</p><h3><a href="${href(lang,'team')}#${i?'matias':'vinicius'}">${e(c.short)}</a></h3><p>${e(story.coachIntros[i])}</p>${btn(u.biography,`${href(lang,'team')}#${i?'matias':'vinicius'}`,'underlink')}</div></article>`).join('')}</div>`;
 const expandPhoto='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
 const galleryTile=(photo,group,first=false)=>{
  const moment=tourCaption(photo,lang), label=photoLabel(photo,lang);
  const caption=moment
   ? `<bdi class="tour-photo-name">${e(moment.title)}</bdi><span class="tour-photo-detail">${e(moment.detail)}</span>${moment.credit?`<small class="tour-photo-credit">${e(moment.credit)}</small>`:''}`
   : `<span>${e(f.categories[photo.category])}</span><strong>${e(photoPlace(photo,lang))}</strong>`;
  return `<button type="button" class="gallery-tile ${photo.width>photo.height?'is-landscape':'is-portrait'}" ${moment?'data-tour-moment':''} data-gallery-src="/assets/${photo.key}.webp" data-gallery-group="${group}" data-gallery-category="${photo.category}" data-gallery-fallback="${e(f.categories[photo.category])}" data-gallery-open="${e(f.open)}" data-gallery-caption="${e(label)}" aria-label="${e(f.open+' · '+label)}">
   <span class="gallery-photo">${img(photo.key,'',{lazy:!first,position:TOUR_MOMENTS[photo.key]?.position,size:'(max-width: 620px) 92vw, (max-width: 960px) 45vw, 31vw'})}<span class="gallery-open" aria-hidden="true">${expandPhoto}</span></span>
   <span class="${moment?'tour-photo-caption':'gallery-tile-caption'}">${caption}</span></button>`;
 };
 const galleryPreview=(featureTour=false)=>{
  const photos=featureTour?tourPhotos.slice(0,3):['doubles-team','training-view','challenger-night'].map(key=>PHOTOS.find(p=>p.key===key));
  const heading=featureTour?TOUR_TEXT.title[lang]:f.title, introduction=featureTour?TOUR_TEXT.intro[lang]:f.intro;
  return `<section class="section-shell moments-preview">${sectionHead(featureTour?f.gallery:f.label,heading,introduction,btn(f.viewAll,href(lang,'gallery'),'underlink'))}
   <div class="${featureTour?'tour-photo-grid':'moments-preview-grid is-compact'}">${photos.map(p=>galleryTile(p,'preview')).join('')}</div></section>`;
 };
 const galleryCollection=()=>{
  const filters=[['all',f.categories.all],['encounters',TOUR_TEXT.filter[lang]],...Object.entries(f.categories).filter(([key])=>key!=='all')];
  return `<section class="section-shell photo-collection" aria-label="${e(f.gallery)}">
   <div class="gallery-toolbar" role="group" aria-label="${e(f.gallery)}">${filters.map(([key,label])=>`<button type="button" data-gallery-filter="${key}" aria-pressed="${key==='all'}">${e(label)}</button>`).join('')}</div>
   <div data-gallery-collection><div class="tour-photo-grid" data-gallery-part>${tourPhotos.map((photo,i)=>galleryTile(photo,'collection',i===0)).join('')}</div>
   <div class="gallery-masonry" data-gallery-part>${otherPhotos.map(photo=>galleryTile(photo,'collection')).join('')}</div></div>
   </section>`;
 };
 const pressPreview=()=>`<section class="section-shell press-preview">${sectionHead(f.journal,f.pressTitle,f.pressIntro,btn(f.readJournal,href(lang,'journal'),'underlink'))}<a class="press-feature" href="${href(lang,'journal')}#unity-profile"><div class="press-feature-image">${img('unity-together',f.unityTitle)}</div><div><span class="eyebrow">MAJORCA DAILY BULLETIN · <time datetime="2021-05-29">${new Intl.DateTimeFormat(lang,{dateStyle:'long'}).format(new Date('2021-05-29T12:00:00Z'))}</time></span><h3>${e(f.unityTitle)}</h3><p>${e(f.unityText)}</p><span class="underlink">${e(f.readJournal)} ${arrow}</span></div></a></section>`;

 const faq=()=>`<section class="section-shell faq"><div><p class="eyebrow">FAQ</p><h2>${e(u.faqTitle)}</h2></div><div class="faq-list">${t.faqs.slice(0,5).map(([q,a],i)=>`<details><summary>${e(q)}<span aria-hidden="true">+</span></summary><p>${e(i===0?u.ctaText:a.replace(/ Der Programmfinder.*\.$| The program finder.*\.$| El buscador.*\.$/,''))}</p></details>`).join('')}</div></section>`;
 const direct=()=>`<div class="direct-contact"><a href="mailto:vini@unitytennis.com">vini@unitytennis.com ${diag}</a><a href="tel:+34634828107">+34 634 828 107 ${arrow}</a><a href="https://wa.me/34634828107" target="_blank" rel="noopener noreferrer">WhatsApp ${diag}</a></div>`;
 const form=()=>`<form id="enquiry-form" name="unity-training-${lang}" method="POST" action="${href(lang,'thanks')}" data-netlify="true" netlify-honeypot="company-website" data-netlify-honeypot="company-website" class="enquiry-form">
  <input type="hidden" name="form-name" value="unity-training-${lang}"><input type="hidden" name="language" value="${lang}"><p class="honeypot" aria-hidden="true"><label>Company website<input name="company-website" autocomplete="off" tabindex="-1"></label></p>
  <p class="form-intro">${e(u.form.intro)}</p><div class="form-row"><label>${e(t.form.name)} *<input name="name" required autocomplete="name" maxlength="120"></label><label>${e(t.form.email)} *<input name="email" type="email" required autocomplete="email" maxlength="254"></label></div>
  <div class="form-row"><label>${e(u.form.role)}<select name="role">${u.form.roles.map((x,i)=>`<option value="${['player','parent','coach'][i]}">${e(x)}</option>`).join('')}</select></label><label>${e(t.form.program)}<select name="program"><option value="advice">${e(t.form.unsure)}</option>${programKeys.map((k,i)=>`<option value="${k}">${e(programTitle(i))}</option>`).join('')}</select></label></div>
  <div class="form-row"><label>${e(u.form.age)}<input name="age" inputmode="numeric" maxlength="3" autocomplete="off"></label><label>${e(t.form.level)}<select name="level">${t.form.levelOptions.map((x,i)=>`<option value="${['unspecified','club','junior','professional','other'][i]}">${e(x)}</option>`).join('')}</select></label></div>
  <div class="form-row"><label>${e(t.form.date)}<input name="start-date" type="date"></label><label>${e(u.form.stay)}<input name="duration" placeholder="${e(u.form.stayPlaceholder)}" maxlength="120"></label></div>
  <label>${e(t.form.message)}<textarea name="message" rows="4" maxlength="4000" placeholder="${e(t.form.placeholder)}"></textarea></label>
  <label class="consent"><input name="consent" type="checkbox" required value="accepted"><span>${e(u.form.consent)} <a href="${href(lang,'privacy')}">${e(t.privacy)} ↗</a></span></label>
  <p class="form-note" data-mode="preview">${e(u.form.previewNote)}</p><p class="form-note" data-mode="netlify" hidden>${e(u.form.liveNote)}</p><button class="button button-lime" type="submit" data-submit disabled><span>${e(u.form.preview)}</span>${arrow}</button><p id="form-status" role="status" aria-live="polite"></p>
  <noscript><p>${e(u.direct)}: <a href="mailto:vini@unitytennis.com">vini@unitytennis.com</a> / <a href="https://wa.me/34634828107">WhatsApp</a></p></noscript>
 </form>`;
 const subhero=(title,copy='',tag='UNITY TENNIS · MALLORCA')=>`<section class="page-heading section-shell"><p class="eyebrow">${e(tag)}</p><h1>${lines(title)}</h1>${copy?`<p class="lead">${e(copy)}</p>`:''}</section>`;
 const partnership=(compact=false)=>`<section class="partner-section"><div class="section-shell"><p class="eyebrow">${e(a.partners)}</p><div class="partner-grid"><a href="https://to17.de/" target="_blank" rel="noopener noreferrer"><img data-media-slot="partner-to17" src="/assets/sponsor-toao.png" alt="TO17 / toao · check your brain" width="320" height="107" loading="lazy"><span>${e(a.partnerTo17)}</span>${diag}</a><a href="https://sauter-held.de/" target="_blank" rel="noopener noreferrer"><img data-media-slot="partner-sh" class="partner-sh-logo" src="/assets/partner-sauter-held.svg" alt="Sauter + Held" width="300" height="80" loading="lazy"><span>${e(a.partnerSH)}</span>${diag}</a></div></div></section>${compact?`<aside class="section-shell partner-contact sponsors-section" aria-label="${e(a.sponsors)}">${btn(a.sponsorCTA,href(lang,'contact')+'?topic=sponsor#enquiry','underlink')}</aside>`:`<section class="sponsors-section"><div class="section-shell"><div><p class="eyebrow">${e(a.sponsors)}</p><h2>${e(a.sponsorTitle)}</h2><p>${e(a.sponsorText)}</p></div>${btn(a.sponsorCTA,href(lang,'contact')+'?topic=sponsor#enquiry','button button-outline')}</div></section>`}`;
 const pricingCards=()=>{const prices=initialState({demo:false}).settings.prices;return `<div class="pricing-grid">${[['court','Open Court',a.courtSub,a.courtDesc,a.perCourt],['match','Match Day',a.matchSub,a.matchDesc,a.perDay],['week','Academy Week',a.weekSub,a.weekDesc,a.perWeek]].map(([key,title,sub,text,unit])=>`<article class="pricing-card ${key==='week'?'featured':''}"><p class="eyebrow">${e(sub)}</p><h2>${title}</h2><div class="plan-price"><span>${e(a.from)}</span><strong data-price-plan="${key}">${new Intl.NumberFormat(lang==='ar'?'ar-AE':lang,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(prices[key])}</strong><small>${e(unit)}</small></div><p>${e(text)}</p>${btn(a.book,href(lang,'booking')+'?plan='+key,key==='week'?'button button-lime':'button button-green')}</article>`).join('')}</div>`;};
 let main='';
 if(page==='home') main=`
  <section class="story-opening" aria-labelledby="hero-title">
   <div class="opening-lead">
    <p class="eyebrow">Unity Tennis Academy · Mallorca</p>
    <h1 id="hero-title">${story.opening.map(line=>`<span>${e(line)}</span>`).join(' ')}</h1>
   </div>
   <figure class="opening-figure">
    <picture>
     <source data-film-animation media="not all" type="image/webp" srcset="/assets/tennis-film-loop.webp${filmRevision}">
     ${img('tennis-film-poster',story.posterAlt,{lazy:false,size:'(max-width: 760px) 100vw, 52vw'})}
    </picture>
    <video id="hero-film" data-media-slot="hero-poster" aria-hidden="true" tabindex="-1" autoplay muted loop playsinline preload="auto" disablepictureinpicture disableremoteplayback poster="/assets/tennis-film-poster.webp${filmRevision}">
     <source media="(max-width: 760px)" src="/assets/tennis-film-640.mp4${filmRevision}" type="video/mp4">
     <source data-media-slot="hero-video" src="/assets/tennis-film.mp4${filmRevision}" type="video/mp4">
    </video>
    <noscript><img class="film-animation" src="/assets/tennis-film-loop.webp${filmRevision}" width="640" height="480" alt=""></noscript>
   </figure>
   <div class="opening-copy">
    <p class="opening-intro">${e(story.intro)}</p>
    <div class="opening-actions">${btn(story.trainingLink,'#best-coach','button button-lime')}${btn(story.conversationLink,href(lang,'contact')+'#enquiry','text-link')}</div>
    <dl class="opening-facts">
     <div><dt>${e(story.capacity)}</dt><dd><small>${e(story.limit)}</small> <bdi>${new Intl.NumberFormat(lang==='ar'?'ar-EG':lang).format(MAX_PLAYERS_ON_SITE)}</bdi></dd></div>
     <div><dt>${e(story.coaches)}</dt><dd><bdi dir="ltr">${lang==='ar'?'٧–٨':'7–8'}</bdi></dd></div>
     <div><dt>${e(story.review)}</dt><dd>${e(story.weekly)}</dd></div>
    </dl>
   </div>
  </section>
  <section id="best-coach" class="story-coach" aria-labelledby="best-coach-title">
   <div class="story-coach-copy" id="closing-title"><h2 id="best-coach-title">${story.coachTitle.map(line=>`<span>${e(line)}</span>`).join(' ')}</h2><p>${e(story.coachText)}</p>${btn(story.coachLink,href(lang,'contact')+'#enquiry','button button-green')}</div>
   <div class="story-coach-photo">${img('coaching-grass','',{size:'(max-width: 760px) 100vw, 43vw'})}</div>
  </section>
  <section class="section-shell home-quote"><p class="eyebrow">${e(t.community.label)}</p><blockquote><p>${e(t.quote)}</p><footer><strong>${e(t.quoteName)}</strong></footer></blockquote>${btn(u.reviewsTitle,href(lang,'players'),'underlink')}</section>
  <section id="approach" class="section-shell project-story" aria-labelledby="project-title">
   <div class="project-intro"><div><p class="eyebrow">${e(story.projectLabel)}</p><h2 id="project-title">${e(story.projectTitle)}</h2></div><p>${e(story.projectText)}</p></div>
   <div class="project-steps">${story.steps.map(([title,text],i)=>`<article><h3>${e(title)}</h3><p>${e(text)}</p>${i===2?btn(island.beachLink,'#beach-training','underlink'):''}</article>`).join('')}</div>
  </section>
  <section class="match-moment"><div class="section-shell match-layout">
   <div class="match-score"><p class="eyebrow">${e(story.sceneLabel)}</p><strong dir="ltr">${lang==='ar'?'٣٠:٤٠':'30:40'}</strong><p>${e(story.scoreLabel)}</p></div>
   <div class="match-copy"><h2>${e(story.sceneTitle)}</h2><div class="match-perspectives">${story.perspectives.map(([label,text],i)=>`<details name="match-perspective" ${i===0?'open':''}><summary>${e(label)}<span aria-hidden="true"></span></summary><p>${e(text)}</p>${i===0?`<dl class="match-goals">${story.goalTypes.map(([goal,example])=>`<div><dt>${e(goal)}</dt><dd>${e(example)}</dd></div>`).join('')}</dl>`:''}</details>`).join('')}</div></div>
  </div></section>
  <section class="section-shell programs-home">${sectionHead(t.nav[0],u.programTitle,u.programIntro,btn(u.allPrograms,href(lang,'programs'),'underlink'))}${programCards()}</section>
  ${islandSection()}
  <section class="team-home"><div class="section-shell">${sectionHead(t.teamLabel,story.teamTitle,'',btn(u.allTeam,href(lang,'team'),'underlink'))}${coachCards()}</div></section>
  ${galleryPreview(true)}${pressPreview()}${partnership(true)}
  <section class="section-shell next-step" aria-labelledby="conversation-title">
   <div><h2 id="conversation-title">${e(story.contactTitle)}</h2><p>${e(story.contactText)}</p></div>
   ${btn(story.conversationLink,href(lang,'contact')+'#enquiry','button button-lime')}
  </section>`;
 else if(page==='programs') main=`${subhero(u.pageTitles.programs,u.programDescription)}<div class="section-shell programs-price-link">${btn(a.pricing,href(lang,'pricing'),'underlink')}</div><section class="section-shell programs-index">${programCards(true)}</section><section class="section-shell path-finder"><div><p class="eyebrow">${e(t.finder)}</p><h2>${e(u.programFinder)}</h2><p>${e(u.finderIntro)}</p></div><div class="path-choices">${u.finderOptions.map((x,i)=>btn(x,href(lang,programKeys[i]),'path-choice')).join('')}<p class="fine-print">${e(u.finderNote)}</p></div></section>${cta()}`;
 else if(page==='pricing') main=`${subhero(a.pricesTitle,a.bookingIntro,a.uspLabel)}<section class="section-shell pricing-section"><p class="pricing-beta-note">${e(a.priceNote)}</p>${pricingCards()}</section><section class="section-shell pricing-philosophy"><h2>${e(story.projectTitle)}</h2><p>${e(story.projectText)}</p>${btn(t.history.historyLink,href(lang,'academy'),'underlink')}</section>${cta()}`;
 else if(page==='booking') main=`${subhero(a.bookingTitle,a.bookingIntro,a.uspLabel)}<section class="section-shell booking-section"><div id="booking-app"><p class="booking-loading">${e(a.saving)}</p></div><noscript><p>${e(u.direct)}: <a href="mailto:vini@unitytennis.com">vini@unitytennis.com</a></p></noscript></section>`;
 else if(programKeys.includes(page)){
  const i=programKeys.indexOf(page),p=t.programs[i],photo=['coaching-grass','shanghai-team','wimbledon-team','paris-team'][i];
  main=`<section class="section-shell program-hero"><a class="backlink" href="${href(lang,'programs')}">← ${e(u.backPrograms)}</a><div class="program-hero-grid"><div><p class="eyebrow">${e(i===3?t.slam.tag:p.tag)}</p><h1>${e(programTitle(i))}</h1><p class="lead">${e(i===3?t.slam.detail:p.text)}</p>${btn(i===3?t.slam.request:t.requestProgram,requestUrl(i),'button button-green')}</div><div class="detail-image">${img(photo,i===3?t.welcome.alt:i===2?t.academyPhoto:p.alt,{lazy:false})}</div></div></section>
   <section class="section-shell program-information"><div class="program-main"><h2>${e(u.services)}</h2>${list(i===3?u.slamFeatures:p.features)}${i===1?`<p>${e(t.support.french.text)}</p>${btn(t.support.french.partner,'https://gustavogomeztennis.com/es/home/','underlink',true)}`:''}<h3>${e(u.workload)}</h3><p>${e(u.workloads[i])}</p>${i===0?`<p class="fine-print">${e(u.workloadNote)}</p>${btn(island.beachLink,href(lang)+'#beach-training','underlink')}`:''}${i===2?`<p class="info-note">${e(t.faqs[3][1])}</p>`:''}${i===3?`<p class="info-note">${e(u.slamCaution)}</p><p>${e(t.slam.note)}</p>`:''}<h3>${e(u.practical)}</h3>${list(u.practicalList)}<p class="fine-print">${e(u.planNote)}</p></div><aside class="program-facts"><dl><div><dt>${e(u.forWho)}</dt><dd>${e(i===3?u.slamBest:p.best)}</dd></div><div><dt>${e(u.duration)}</dt><dd>${e(i===3?t.slam.note:p.duration)}</dd></div><div><dt>${e(u.cost)}</dt><dd>${e(u.costText)}</dd></div></dl><p class="fine-print">${e(u.noMinimum)}</p>${btn(u.request,requestUrl(i),'button button-green')}</aside></section>${cta()}`;
 }
 else if(page==='academy') main=`${subhero(u.historyTitle,u.historyLead,t.history.eyebrow)}<section class="section-shell history-layout"><div class="history-photo reveal">${img('unity-together','')}</div><div class="history-entries">${t.history.items.map(item=>`<article><p class="eyebrow">${e(item.tag)}</p><h2>${e(item.title)}</h2><p>${e(item.text)}</p></article>`).join('')}</div></section><div class="section-shell values-band"><p class="eyebrow">${e(u.valuesTitle)}</p><div>${t.history.values.map(x=>`<span>${e(x)}</span>`).join('')}</div></div>
  <section class="scroll-story" aria-labelledby="method-title"><div class="section-shell story-heading"><p class="eyebrow">${e(clean(t.methodLabel))}</p><h2 id="method-title">${lines(u.methodTitle)}</h2></div><div class="story-layout"><div class="story-media-column" aria-hidden="true"><div class="story-media-frame">${t.motion.chapters.map((c,i)=>`<figure data-story-shot="${i}" class="story-shot">${img(c.image,'')}</figure>`).join('')}<div class="story-caption"><span id="story-current-label">${e(clean(t.motion.chapters[0].label))}</span></div></div></div><div class="story-content-column">${t.motion.chapters.map((c,i)=>`<article class="story-step"><div class="story-inline-media">${img(c.image,c.alt)}</div><div class="story-step-copy"><p class="eyebrow">${e(clean(c.label))}</p><h3>${lines(c.title)}</h3><p>${e(c.text)}</p>${i===2?btn(u.allPrograms,href(lang,'programs'),'underlink'):''}</div></article>`).join('')}</div></div></section>
  <section class="section-shell development"><p class="eyebrow">${e(u.goalsLabel)}</p><div class="development-grid">${u.goals.map(([title,text])=>`<article class="reveal"><h3>${e(title)}</h3><p>${e(text)}</p></article>`).join('')}</div></section>
  <section class="support-section"><div class="section-shell">${sectionHead(t.support.eyebrow,u.supportTitle,t.support.intro)}<div class="support-grid">${[t.support.medical,t.support.french].map((s,i)=>`<article><h3>${e(s.title)}</h3><p>${e(s.text)}</p>${list(s.items)}${i===1?btn(s.partner,'https://gustavogomeztennis.com/es/home/','underlink',true):btn(t.support.cta,`${href(lang,'contact')}#enquiry`,'underlink')}</article>`).join('')}</div><p class="fine-print">${e(t.support.note)}</p></div></section>
  ${galleryPreview()}${cta()}`;
 else if(page==='team') main=`${subhero(u.pageTitles.team,u.teamPageIntro)}<section class="section-shell team-visual"><div>${img('training-community','',{lazy:false})}</div><div>${img('courtside-focus','')}</div></section><section class="section-shell team-profiles team-profiles-personal">${t.coaches.map((c,i)=>`<article id="${i?'matias':'vinicius'}" class="coach-profile"><div><span class="coach-initials" aria-hidden="true">${i?'MC':'VO'}</span><p class="eyebrow">${e(c.role)}</p><h2>${e(c.name)}</h2><p class="lead">${e(c.bio)}</p><h3>${e(u.biography)}</h3>${list(u.coachDetails[i])}${btn(u.request,`${href(lang,'contact')}#enquiry`,'underlink')}</div></article>`).join('')}</section>${cta()}`;
 else if(page==='players') main=`${subhero(u.pageTitles.players,u.playerHistoryNote)}${galleryPreview(true)}<section class="section-shell player-history"><p class="eyebrow">${e(u.playerHistoryLabel)}</p><div class="player-history-names">${t.playerNames.map(name=>`<span>${e(name)}</span>`).join('')}</div><p class="info-note">${e(t.playerMilestone)}</p></section><section class="section-shell reviews">${sectionHead(t.community.label,u.reviewsTitle)}<div class="review-grid">${[...t.community.reviews,{name:u.coachReview[0],role:u.coachReview[1],text:u.coachReview[2]}].map(r=>`<article><p>${e(r.text)}</p><h3>${e(r.name)}</h3><span>${e(r.role)}</span></article>`).join('')}</div><p class="fine-print">${e(t.community.note)}</p><blockquote class="player-quote"><p>${e(t.quote)}</p><footer>${e(t.quoteName)} · ${e(t.quoteNote)}</footer></blockquote></section>${cta()}`;
 else if(page==='gallery') main=`${subhero(TOUR_TEXT.title[lang],TOUR_TEXT.intro[lang],f.gallery)}${galleryCollection()}${cta()}`;
 else if(page==='journal') main=`${subhero(f.pressTitle,f.pressIntro,f.journal)}<section class="section-shell journal-grid"><article id="unity-profile" class="journal-card"><div class="journal-image">${img('unity-together','')}</div><p class="eyebrow">MAJORCA DAILY BULLETIN · <time datetime="2021-05-29">${new Intl.DateTimeFormat(lang,{dateStyle:'long'}).format(new Date('2021-05-29T12:00:00Z'))}</time></p><h2>${e(f.unityTitle)}</h2><p>${e(f.unityText)}</p><p class="journal-byline">James Parrack</p>${btn(f.source,'https://www.majorcadailybulletin.com/sport/sports/2021/05/29/84705/tennis-all-about-unity.html','underlink',true)}</article><article class="journal-card"><div class="journal-image">${img('milan-team','')}</div><p class="eyebrow">ATP TOUR · <time datetime="2021-11-08">${new Intl.DateTimeFormat(lang,{dateStyle:'long'}).format(new Date('2021-11-08T12:00:00Z'))}</time></p><h2>${e(f.milanTitle)}</h2><p>${e(f.milanText)}</p><p class="journal-byline">Josh Meiseles</p>${btn(f.source,'https://www.atptour.com/en/news/cerundolo-baez-2021-milan-challenger-success','underlink',true)}</article></section><section class="section-shell press-clipping"><p class="eyebrow">ATP TOUR</p><h2 lang="es">${e(f.clippingTitle)}</h2><p>${e(f.clippingText)}</p>${btn(f.background,'https://www.atptour.com/en/news/cerundolo-baez-2021-milan-challenger-success','underlink',true)}</section>${cta()}`;
 else if(page==='contact') main=`${subhero(story.contactTitle,story.contactText)}<section id="enquiry" class="contact-section"><div class="section-shell contact-layout"><div><p class="eyebrow">${e(u.direct)}</p>${direct()}</div>${form()}</div><div class="section-shell arrival-shell">${arrivalSection()}</div></section>${faq()}`;
 else if(page==='thanks') main=`<section class="section-shell thanks-page"><span class="success-mark" aria-hidden="true">✓</span><h1 data-success-title>${e(u.pageTitles.thanks)}</h1><p class="lead" data-success-copy>${e(u.form.successUnverified)}</p>${btn(u.form.home,href(lang),'button button-green')}${btn(u.direct,href(lang,'contact'),'underlink')}</section>`;
 else if(page==='privacy') main=`${subhero(u.pageTitles.privacy)}<section class="section-shell text-page"><p data-mode="preview">${e(u.privacyPreview)}</p><p data-mode="netlify" hidden>${e(u.privacyLive)}</p>${forFirebase?`<p data-mode="netlify" hidden>${e(a.recordsPrivacy)}</p><p data-mode="preview">${e(a.localPrivacy)}</p>`:`<p>${e(a.recordsPrivacy)}</p>`}<p>${e(island.map.privacy)}</p><p>${e(u.privacyCommon)}</p>${btn(u.direct,href(lang,'contact'),'underlink')}</section>`;
 else if(page==='legal') main=`${subhero(u.pageTitles.legal)}<section class="section-shell text-page"><p>${e(u.legalText)}</p><h2 id="credits">${e(u.filmTitle)}</h2><p>${e(story.filmCredit)}</p>${btn(u.filmSource,'https://www.pexels.com/video/tennis-balls-bouncing-on-clay-court-5740599/','underlink',true)}${btn(story.ballPhotoSource,'https://commons.wikimedia.org/wiki/File:Closeup_of_a_tennis_ball_(2).jpg','underlink',true)}${btn(t.source,'https://www.unitytennis.com/index_ingles.html','underlink',true)}${localPhotoCredits()}</section>`;

 if(page==='academy') main=main.replace('<div class="section-shell values-band">',`<section class="section-shell concept-vision"><div class="concept-vision-grid"><div><h2>${e(story.academyTitle)}</h2><p>${e(story.academyText)}</p></div><div><h3>${e(a.goalsTitle)}</h3><p>${e(a.goalsText)}</p></div></div></section><div class="section-shell values-band">`);
if(page==='academy') main=main.replace('<section class="section-shell next-step">',`<section class="section-shell studio-concept"><p class="eyebrow">${e(a.fitness)}</p><div><h2>${lines(a.studioTitle)}</h2><p>${e(a.studioPublicIntro)}</p></div><span class="studio-coach-note">${e(a.strength)} · ${e(a.conditioning)} · ${e(a.mobility)}</span></section><section class="section-shell next-step">`);
 const isHome=page==='home';const active=programKeys.includes(page)?'programs':page;
 const navItems=['programs','academy','team','pricing','contact'];
 const nav=()=>navItems.map((key,i)=>`<a href="${href(lang,key)}"${active===key?' aria-current="page"':''}>${e(key==='pricing'?a.pricing:u.nav[i])}</a>`).join('');
 const title=(isHome?'Unity Tennis Academy · Mallorca':programKeys.includes(page)?programTitle(programKeys.indexOf(page))+' · Unity Tennis':u.pageTitles[page]+' · Unity Tennis');
 const scriptData={lang,page,gallery:{previous:f.previous,next:f.next,of:f.of},formMode:'preview',contact:href(lang,'contact'),home:href(lang),strings:{...u.form,viaEmail:t.form.viaEmail,viaWhatsapp:t.form.viaWhatsapp,edit:t.form.edit,subject:t.form.subject,close:u.close},labels:{name:t.form.name,email:t.form.email,role:u.form.role,program:t.form.program,age:u.form.age,level:t.form.level,'start-date':t.form.date,duration:u.form.stay,message:t.form.message},thanks:href(lang,'thanks')};
 return `<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(title)}</title><meta name="description" content="${e(isHome?u.hero:programKeys.includes(page)?(t.programs[programKeys.indexOf(page)]?.text||t.slam.text):u.pageTitles[page]+'. '+u.hero)}"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="${isHome?'#092a23':'#103e32'}"><meta property="og:title" content="${e(title)}"><meta property="og:type" content="website"><meta property="og:description" content="${e(u.hero)}"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="preload" href="/assets/display.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="/site.css?v=11"><link rel="stylesheet" href="/academy.css?v=${['home','contact','legal'].includes(page)?12:11}"><link rel="stylesheet" href="/photos.css?v=13">${isHome?'<link rel="stylesheet" href="/story.css?v=25"><script type="module" src="/opening-film.mjs?v=1"></script><script type="module" src="/palma-map.mjs?v=1"></script>':''}${langs.map(l=>`<link rel="alternate" hreflang="${l}" href="${href(l,page)}">`).join('')}<script src="/runtime-config.js?v=11" defer></script><script id="page-data" type="application/json">${JSON.stringify(scriptData).replace(/</g,'\\u003c')}</script><script src="/academy-copy.js?v=12" defer></script><script src="/site.js?v=16" defer></script><script type="module" src="/academy-app.mjs?v=15"></script></head>
 <body data-page="${page}" class="${isHome?'is-home':'is-inner'}"><a href="#main" class="skip-link">${e(u.skip)}</a><header id="header"><div class="utility">${isHome?'<a class="home-location" href="#mallorca">PALMA DE MALLORCA · ESPAÑA</a>':'<span>PALMA DE MALLORCA · ESPAÑA</span>'}<div class="utility-links"><a href="${href(lang,'gallery')}">${e(f.gallery)}</a><a href="${href(lang,'journal')}">${e(f.journal)}</a></div></div><div class="navigation"><a class="brand" href="${href(lang)}" aria-label="Unity Tennis · ${e(u.home)}"><img data-media-slot="logo-light" class="logo-light" src="/assets/logo_01.png" alt="Unity Tennis" width="220" height="74"><img data-media-slot="logo-dark" class="logo-dark" src="/assets/logo.png" alt="" width="220" height="74"></a><nav class="desktop-nav" aria-label="${e(u.menu)}">${nav()}</nav><div class="nav-actions"><label class="language-select"><span class="sr-only">${e(u.language)}</span><select id="language" aria-label="${e(u.language)}">${langs.map(l=>`<option value="${href(l,page)}"${l===lang?' selected':''}>${l.toUpperCase()}</option>`).join('')}</select></label>${btn(a.book,href(lang,'booking'),'button button-lime nav-cta')}<button class="menu-toggle" aria-label="${e(u.menu)}" aria-expanded="false" aria-controls="mobile-nav"><span></span><span></span></button></div></div><nav id="mobile-nav" hidden aria-label="${e(u.menu)}">${nav()}<a href="${href(lang,'gallery')}">${e(f.gallery)}</a><a href="${href(lang,'journal')}">${e(f.journal)}</a></nav></header><main id="main">${main}</main>
 <footer id="footer">${isHome?'':partnership()}<div class="section-shell footer-grid"><div class="footer-brand"><a href="${href(lang)}"><img data-media-slot="logo-light" src="/assets/logo_01.png" alt="Unity Tennis" width="220" height="74" loading="lazy"></a><p>${e(u.footer)}</p><a href="mailto:vini@unitytennis.com">vini@unitytennis.com</a></div><nav aria-label="${e(u.menu)}"><p class="eyebrow">UNITY TENNIS</p>${nav()}<a href="${href(lang,'players')}">${e(t.nav[3])}</a><a href="${href(lang,'gallery')}">${e(f.gallery)}</a><a href="${href(lang,'journal')}">${e(f.journal)}</a></nav><nav aria-label="${e(u.follow)}"><p class="eyebrow">${e(u.follow)}</p><a href="https://www.instagram.com/unitytennis/" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="https://www.facebook.com/unitytennis/" target="_blank" rel="noopener noreferrer">Facebook ↗</a><a href="https://wa.me/34634828107" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a></nav><nav aria-label="${e(t.footerLegal)}"><p class="eyebrow">${e(t.footerLegal)}</p><a href="${href(lang,'privacy')}">${e(t.privacy)}</a><a href="${href(lang,'legal')}">${e(t.legal)}</a><a href="${href(lang,'legal')}#credits">${e(u.filmTitle)}</a><button data-motion-toggle aria-pressed="false">${e(u.lessMotion)}</button><a href="/admin/index.html">${e(a.admin)} ↗</a></nav></div><div class="footer-bottom"><span>© ${new Date().getUTCFullYear()} Unity Tennis</span><span>MALLORCA · SINCE 2016</span><a href="#main">${e(t.backTop)} ↑</a></div></footer><dialog id="modal" aria-labelledby="modal-title"><button class="modal-close" aria-label="${e(u.close)}">×</button><div id="modal-inner"></div></dialog></body></html>`;
}
for(const lang of langs){fs.mkdirSync(path.join(out,lang),{recursive:true});for(const page of pages)fs.writeFileSync(path.join(out,lang,`${names[page]}.html`),generate(lang,page));}
let rootHtml=generate('en','home');
rootHtml=rootHtml.replace('<head>','<head><script>try{const l=new URLSearchParams(location.search).get("lang");if(["en","de","es","ar","ru"].includes(l)){const u=new URL("/"+l+"/index.html",location.origin);u.hash=location.hash;location.replace(u.href)}}catch{}</script>');
fs.writeFileSync(path.join(out,'index.html'),rootHtml);
fs.copyFileSync(path.join(root,'src/site.css'),path.join(out,'site.css'));
fs.copyFileSync(path.join(root,'src/site.js'),path.join(out,'site.js'));
for(const file of ['academy.css','academy-app.mjs','opening-film.mjs','admin-app.mjs','admin-shell.mjs','academy-store.mjs','booking-core.mjs','people-core.mjs','court-rules.mjs','people-planner.mjs','photo-library.mjs','photos.css','story.css','palma-map.mjs','palma-geography.mjs','planning-operations.mjs','planning-board.mjs','calendar-planner.mjs','planner-touch.mjs','admin-v2.css'])fs.copyFileSync(path.join(root,'src',file),path.join(out,file));
fs.writeFileSync(path.join(out,'academy-copy.js'),'window.ACADEMY_COPY = '+JSON.stringify(academyCopy)+';\n');
fs.mkdirSync(path.join(out,'admin'),{recursive:true});
fs.writeFileSync(path.join(out,'admin/index.html'),`<!doctype html>
<html lang="de" dir="ltr" data-plan-state="loading">
<head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta name="robots" content="noindex,nofollow"><title>Academy-Verwaltung · Unity Tennis</title>
 <link rel="icon" href="/assets/favicon.svg">
 <link rel="stylesheet" href="/site.css?v=11"><link rel="stylesheet" href="/academy.css?v=12">
 <link rel="stylesheet" href="/photos.css?v=11"><link rel="stylesheet" href="/admin-v2.css?v=19">
 <link rel="modulepreload" href="/admin-shell.mjs"><link rel="modulepreload" href="/academy-store.mjs">
 <link rel="modulepreload" href="/planning-board.mjs">
 <noscript><style>.plan-start-preview,.admin-connection{display:none!important}</style></noscript>
 <script src="/runtime-config.js?v=11" defer></script>
 <script src="/academy-copy.js?v=19" defer onerror="document.documentElement.dataset.planState='error'"></script>
 <script type="module" src="/admin-app.mjs?v=20" onerror="document.documentElement.dataset.planState='error'"></script>
</head>
<body class="admin-body admin-v2"><div id="admin-app">${adminShell(academyCopy.de, 'de')}</div></body>
</html>`);

fs.writeFileSync(path.join(out,'runtime-config.js'),'window.UNITY_CONFIG = { formMode: "preview", backend: "server" };\n');
for(const old of ['app.js','content.js','motion.js','styles.css','motion.css']){const file=path.join(out,old);if(fs.existsSync(file))fs.unlinkSync(file);}
console.log(`Built ${langs.length*pages.length+1} static pages in 5 languages.`);
