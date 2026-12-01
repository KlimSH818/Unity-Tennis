import {getAcademyApp} from './firebase-app.mjs';
import {getFirestore,doc,setDoc,serverTimestamp,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export async function sendRequest(kind,id,fields) {
  const db=getFirestore(await getAcademyApp()), ref=doc(db,'unityBetaInbox',id);
  try {
    await setDoc(ref,{kind,fields,status:'new',receivedAt:serverTimestamp()});
  } catch (error) {
    // An acknowledgement may already have been written after a lost response.
    if (error.code!=='permission-denied') throw error;
    if (!(await getDocFromServer(doc(db,'unityBetaReceipts',id))).exists()) throw error;
  }
}
export async function submitContact(id,form) {
  if (form.get('company-website')) return;
  const fields={};
  for (const key of ['name','email','role','program','age','level','start-date','duration','message','language']) fields[key]=(form.get(key)||'').trim();
  fields.consent=form.get('consent')==='accepted';
  await sendRequest('contact','msg_'+id,fields);
}
