// Only the invitation holder can address this isolated, fictional planning board.
import {applyOperation,hydratePeople,today} from './booking-core.mjs';
import {exampleState} from './firebase-plan.mjs';

const boardPath='https://firestore.googleapis.com/v1/projects/unity-tennis/databases/(default)/documents/unityBetaRooms/';
const forbidden=/[<>"`\\\u0000-\u0008\u000b\u000c\u000e-\u001f]/u;
const idPattern=/^[a-zA-Z0-9_-]{1,100}$/;
const fail=code=>Object.assign(new Error(code),{code});
const list=value=>Array.isArray(value);
function validateStrings(value) {
  if(typeof value==='string' && forbidden.test(value))throw fail('invalid_request');
  if(value && typeof value==='object'){
    for(const [key,item] of Object.entries(value)){
      if(['__proto__','prototype','constructor'].includes(key)||forbidden.test(key))throw fail('invalid_request');
      validateStrings(item);
    }
  }
}
export function validateBoard(state) {
  if(state?.version!==1||!Number.isSafeInteger(state.revision)||!list(state.bookings)||!list(state.allocations)||!list(state.audit)||
     !list(state.settings?.resources)||!list(state.settings?.coaches)||!state.media||Object.keys(state.media).length)throw fail('invalid_request');
  validateStrings(state);
  for(const row of [...state.bookings,...state.allocations,...state.settings.resources,...state.settings.coaches]){
    if(!idPattern.test(row.id))throw fail('invalid_request');
  }
  if(state.bookings.some(b=>!list(b.roster)||!['waiting','confirmed','requested','declined','cancelled'].includes(b.status)||
      b.roster.some(player=>!idPattern.test(player.id))))throw fail('invalid_request');
  for(const s of state.allocations){
    if(!idPattern.test(s.bookingId)||!idPattern.test(s.resourceId)||!Number.isInteger(s.start)||!Number.isInteger(s.end)||
       !/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!list(s.attendees)||s.attendees.some(id=>!idPattern.test(id)))throw fail('invalid_request');
  }
  return state;
}
const actions=new Set(['createSession','seedDemo','placePerson','moveUnit','setSessionFormat','assignCoach','transferPlayer','renameRoster','addFitness','move','status','reallocate','settings','createStudio']);
export class RoomStore {
  constructor(id,transport=globalThis.fetch.bind(globalThis)) {
    if(!/^[a-zA-Z0-9]{20}$/.test(id))throw fail('invalid_request');
    this.url=boardPath+id;this.fetch=transport;this.mode='server';this.room=true;this.state=null;
  }
  async request(url,options) {
    const reply=await this.fetch(url,{cache:'no-store',credentials:'omit',...options});
    const json=await reply.json();
    if(!reply.ok){
      if([409,412].includes(reply.status)||['FAILED_PRECONDITION','ABORTED'].includes(json.error?.status))throw fail('revision_conflict');
      const error=fail('database_unavailable');error.httpStatus=reply.status;throw error;
    }
    return json;
  }
  async write(state,previous) {
    validateBoard(state);
    const payload=JSON.stringify(state);
    if(new TextEncoder().encode(payload).length>750000)throw fail('capacity_conflict');
    try {
      return await this.request(this.url+'?currentDocument.updateTime='+encodeURIComponent(previous),{method:'PATCH',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{workspace:{stringValue:'planning-demo'},revision:{integerValue:String(state.revision)},payload:{stringValue:payload}}})});
    }catch(error){
      if(error.httpStatus===403 && (await this.request(this.url)).updateTime!==previous)throw fail('revision_conflict');
      throw error;
    }
  }
  async load({signal}={}) {
    const record=await this.request(this.url,{signal});
    if(record.fields.workspace?.stringValue!=='planning-demo')throw fail('database_unavailable');
    if(record.fields.payload){
      const loaded=validateBoard(JSON.parse(record.fields.payload.stringValue));
      // Only upgrade a pristine, automatically created example. Edited rooms retain every entry.
      if(loaded.revision===1 && loaded.audit.length===1 && loaded.audit[0].type==='seedDemo' &&
         loaded.bookings.length===4 && loaded.bookings.every(b=>b.demo&&b.demoBatch==='planner-v2')){
        const next=applyOperation(loaded,{type:'seedDemo',date:today(),reset:true}).state;
        try{const saved=await this.write(next,record.updateTime);this.state=next;this.stamp=saved.updateTime;return next;}
        catch(error){if(error.code==='revision_conflict')return this.load({signal});throw error;}
      }
      hydratePeople(loaded);
      if(!this.state || loaded.revision>=this.state.revision){this.state=loaded;this.stamp=record.updateTime;}
      return this.state;
    }
    const initial=exampleState();
    try {const saved=await this.write(initial,record.updateTime);this.stamp=saved.updateTime;this.state=initial;return initial;}
    catch(error){if(error.code==='revision_conflict')return this.load({signal});throw error;}
  }
  async mutate(op) {
    if(!actions.has(op.type))throw fail('unauthorized');
    if(!this.state||this.state.revision!==op.expectedRevision)throw fail('revision_conflict');
    const change=applyOperation(this.state,op);
    if(change.state.revision===this.state.revision)return change;
    const saved=await this.write(change.state,this.stamp);
    this.stamp=saved.updateTime;this.state=change.state;return change;
  }
}
