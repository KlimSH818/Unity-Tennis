import {getFirestore,doc,collection,query,where,limit,getDocsFromServer,getDocFromServer,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {getAcademyApp} from './firebase-app.mjs';
import {getAcademyAuth,requireAdmin,signOut} from './firebase-admin-auth.mjs';
import {exampleState,splitSnapshot,publicPlan,bookingReference,applyInboxBooking} from './firebase-plan.mjs';
import {initialState,normalizeBooking,applyOperation,hydratePeople} from './booking-core.mjs';
import {sendRequest} from './firebase-intake.mjs';
import {saveMedia} from './firebase-media.mjs';

const database=async()=>getFirestore(await getAcademyApp());
const section=(head,i)=>doc(head,'parts',String(i));
const failure=code=>Object.assign(new Error(code),{code});
async function readParts(head,manifest,read) {
  const {parts,revision}=manifest.data();
  const rows=await Promise.all(Array.from({length:parts},(_,i)=>read(section(head,i))));
  if (rows.some(row=>!row.exists()||row.data().revision!==revision)) throw failure('revision_conflict');
  return JSON.parse(rows.map(row=>row.data().text).join(''));
}
function writePlan(tx,head,previous,plan) {
  const revision=plan.revision,chunks=splitSnapshot(plan);
  chunks.forEach((text,i)=>tx.set(section(head,i),{revision,text}));
  for (let i=chunks.length;i<(previous.data()?.parts||0);i++) tx.delete(section(head,i));
  tx.set(head,{revision,parts:chunks.length});
}
async function transact(db,apply) {
  const head=doc(db,'unityBeta','private'),pub=doc(db,'unityBeta','public');
  return runTransaction(db,async tx=>{
    const [saved,visible]=await Promise.all([tx.get(head),tx.get(pub)]);
    const state=saved.exists()?hydratePeople(await readParts(head,saved,ref=>tx.get(ref))):
      exampleState((await tx.get(doc(db,'unityBeta','seed'))).data());
    const change=await apply(state,tx);
    if (!saved.exists()||change.state.revision!==state.revision) {
      writePlan(tx,head,saved,change.state);writePlan(tx,pub,visible,publicPlan(change.state));
    }
    return change;
  });
}
async function allowed() {
  const auth=await getAcademyAuth();
  if(!auth.currentUser?.emailVerified) return false;
  const member=doc(await database(),'unityBetaMembers',auth.currentUser.email.toLowerCase());
  try {return (await getDocFromServer(member)).data()?.active===true;}
  catch(error){if(error.code==='permission-denied')return false;throw error;}
}
async function sharedPublic(db) {
  const ref=doc(db,'unityBeta','public');
  for(let i=0;i<3;i++){
    const saved=await getDocFromServer(ref);
    if(!saved.exists()) return publicPlan(initialState({demo:false}));
    try {return await readParts(ref,saved,x=>getDocFromServer(x));}
    catch(error){if(error.code!=='revision_conflict'||i===2)throw error;}
  }
}
async function receiveBookings(db) {
  const inbox=query(collection(db,'unityBetaInbox'),where('kind','==','booking'),where('status','==','new'),limit(25));
  const pending=await getDocsFromServer(inbox);
  if(pending.empty) return;
  await transact(db,async(state,tx)=>{
    const rows=await Promise.all(pending.docs.map(row=>tx.get(row.ref)));
    let next=state;
    for (const row of rows) {
      if(!row.exists()||row.data().status!=='new')continue;
      let status='processed';
      try {next=applyInboxBooking(next,row.data().fields,row.id).state;}
      catch(error){if(!error.code)throw error;status='review';}
      tx.update(row.ref,{status});
      tx.set(doc(db,'unityBetaReceipts',row.id),{received:true});
    }
    return {state:next};
  });
}
export class SharedStore {
  constructor({admin=false}={}) {
    this.admin=admin;this.mode='server';this.state=null;
    if(admin){this.requireAccess=root=>requireAdmin(root,allowed);this.signOut=signOut;}
  }
  async load() {
    const db=await database();
    if(this.admin){
      await receiveBookings(db);
      this.state=(await transact(db,async(state)=>({state}))).state;
      const messages=query(collection(db,'unityBetaInbox'),where('kind','==','contact'),limit(100));
      this.enquiries=(await getDocsFromServer(messages)).docs.map(row=>({id:row.id,...row.data().fields}));
    }else this.state=await sharedPublic(db);
    return this.state;
  }
  async mutate(operation) {
    if (!this.admin) {
      if(operation.type!=='create')throw failure('unauthorized');
      const {booking}=operation,id=booking.requestId;
      normalizeBooking(booking,this.state);
      await sendRequest('booking',id,booking);
      return {state:this.state,result:{booking:{reference:bookingReference(id),status:'pending_review'},allocations:[]}};
    }
    const changed=await transact(await database(),async state=>{
      if(operation.expectedRevision!==undefined && operation.expectedRevision!==state.revision)throw failure('revision_conflict');
      return applyOperation(state,operation);
    });
    this.state=changed.state;return changed;
  }
  async upload(file) {return saveMedia(await database(),file);}
}
