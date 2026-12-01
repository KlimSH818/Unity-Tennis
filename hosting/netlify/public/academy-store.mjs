import {openAdminPreview} from './preview-config.mjs';

export class AcademyStore{
 constructor({admin=false}={}){
  this.admin=admin;this.mode='server';this.state=null;
  if(admin&&!openAdminPreview){
   this.requireAccess=async root=>(await import('./admin-auth.mjs')).requireAdmin(root);
   this.signOut=async ()=>(await import('./admin-auth.mjs')).signOut();
  }
 }
 async load({signal}={}){const response=await fetch('/api/academy'+(this.admin?'?view=admin':''),{cache:'no-store',signal});if(!response.ok)throw new Error('database_unavailable');const data=await response.json();if(!data.state?.settings)throw new Error('database_unavailable');this.state=data.state;return this.state;}
 async mutate(operation){const response=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(operation)});let data;try{data=await response.json();}catch{data={error:'save_failed'};}if(!response.ok){const error=new Error(data.error||'save_failed');error.code=data.error;throw error;}this.state=data.state;return data;}
 async upload(file){if(file.size>20*1024*1024)throw new Error('file_too_large');const response=await fetch('/api/media',{method:'POST',headers:{'Content-Type':file.type},body:file});const data=await response.json();if(!response.ok)throw new Error(data.error||'upload_failed');return data.url;}
}
export async function resolveMedia(url){return url;}
export const safeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function errorText(error,c){const code=error.code||error.message;return ({court_conflict:c.courtConflict,coach_conflict:c.coachConflict,coach_required:c.coachOpen,player_conflict:c.playerConflict,ball_conflict:c.ballConflict,capacity_conflict:c.sessionFull,academy_capacity:c.dropAcademyLimit||c.capacityHint,wrong_resource_type:c.dropArea,already_assigned:c.alreadyAssigned,swap_needs_source:c.swapNeedsSource,invalid_roster:c.rosterHint,group_conflict:c.groupConflict,settings_affect_reservations:c.settingsConflict,revision_conflict:c.revisionConflict,no_capacity:c.capacityError,coach_unavailable:c.capacityError,fitness_unavailable:c.capacityError,surface_unavailable:c.capacityError,doubles_needs_four:c.validationError,invalid_contact:c.validationError,invalid_date:c.validationError,past_date:c.validationError,invalid_participants:c.validationError,invalid_window:c.dropHours||c.validationError,missing_group_name:c.validationError})[code]||c.error;}
