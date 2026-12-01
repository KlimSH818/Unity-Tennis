import {initialState,applyOperation,publicState,hydratePeople,today} from './booking-core.mjs';
const storageKey=()=>window.UNITY_CONFIG?.sampleWeek?'unity-tennis-firebase-demo-v1':'unity-academy-beta-v1';
export class AcademyStore{
 constructor({admin=false}={}){this.admin=admin;this.mode=window.UNITY_CONFIG?.backend==='local'?'local':'server';this.state=null;}
 local(){const raw=localStorage.getItem(storageKey());if(raw){const state=JSON.parse(raw);if(state.version===1)return hydratePeople(state);}const state=window.UNITY_CONFIG?.sampleWeek?applyOperation(initialState({demo:false}),{type:'seedDemo',date:today()}).state:initialState();localStorage.setItem(storageKey(),JSON.stringify(state));return state;}
 async load({signal}={}){
  if(this.mode==='local')this.state=this.local();else{const response=await fetch('/api/academy'+(this.admin?'?view=admin':''),{cache:'no-store',signal});if(!response.ok)throw new Error('database_unavailable');const data=await response.json();if(!data.state?.settings)throw new Error('database_unavailable');this.state=data.state;}
  return this.state;
 }
 async mutate(operation){
  if(this.mode==='local'){
   const run=()=>{const fresh=this.local();if(operation.type!=='create'&&operation.expectedRevision!==undefined&&operation.expectedRevision!==fresh.revision){const error=new Error('revision_conflict');error.code='revision_conflict';throw error;}const changed=applyOperation(fresh,operation);localStorage.setItem(storageKey(),JSON.stringify(changed.state));this.state=changed.state;return {...changed,mode:'local'};};
   return navigator.locks?.request?navigator.locks.request(storageKey(),run):run();
  }
  const response=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(operation)});let data;try{data=await response.json();}catch{data={error:'save_failed'};}
  if(!response.ok){const error=new Error(data.error||'save_failed');error.code=data.error;throw error;}
  this.state=data.state;return data;
 }
 async upload(file){
  if(file.size>20*1024*1024)throw new Error('file_too_large');
  if(this.mode==='local'){const reader=new FileReader();return new Promise((resolve,reject)=>{reader.onload=()=>{const request=indexedDB.open('unity-academy-media',1);request.onupgradeneeded=()=>request.result.createObjectStore('files');request.onerror=()=>reject(new Error('upload_failed'));request.onsuccess=()=>{const db=request.result,key='local-'+crypto.randomUUID();const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,key);tx.oncomplete=()=>{db.close();resolve('local-media:'+key);};tx.onerror=()=>reject(new Error('upload_failed'));};};reader.onerror=()=>reject(new Error('upload_failed'));reader.readAsArrayBuffer(file);});}
  const response=await fetch('/api/media',{method:'POST',headers:{'Content-Type':file.type},body:file});const data=await response.json();if(!response.ok)throw new Error(data.error||'upload_failed');return data.url;
 }
}
export async function resolveMedia(url){
 if(!url?.startsWith('local-media:'))return url;
 return new Promise(resolve=>{const request=indexedDB.open('unity-academy-media',1);request.onupgradeneeded=()=>request.result.createObjectStore('files');request.onerror=()=>resolve(null);request.onsuccess=()=>{const db=request.result;const tx=db.transaction('files','readonly');const item=tx.objectStore('files').get(url.slice(12));item.onsuccess=()=>{resolve(item.result?URL.createObjectURL(item.result):null);db.close();};item.onerror=()=>resolve(null);};});
}
export const safeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function errorText(error,c){const code=error.code||error.message;return ({match_team_full:c.matchTeamFull,one_coach_only:c.oneCoachOnly,court_limit:c.courtLimit,court_conflict:c.courtConflict,coach_conflict:c.coachConflict,coach_required:c.coachOpen,player_conflict:c.playerConflict,ball_conflict:c.ballConflict,capacity_conflict:c.sessionFull,academy_capacity:c.dropAcademyLimit||c.capacityHint,wrong_resource_type:c.dropArea,already_assigned:c.alreadyAssigned,swap_needs_source:c.swapNeedsSource,invalid_roster:c.rosterHint,group_conflict:c.groupConflict,settings_affect_reservations:c.settingsConflict,revision_conflict:c.revisionConflict,no_capacity:c.capacityError,coach_unavailable:c.capacityError,fitness_unavailable:c.capacityError,surface_unavailable:c.capacityError,doubles_needs_four:c.validationError,invalid_contact:c.validationError,invalid_date:c.validationError,past_date:c.validationError,invalid_participants:c.validationError,invalid_window:c.dropHours||c.validationError,missing_group_name:c.validationError})[code]||c.error;}
