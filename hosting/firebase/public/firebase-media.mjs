import {doc,getDocFromServer,writeBatch,setDoc,Bytes,getFirestore} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {getAcademyApp} from './firebase-app.mjs';

const partSize=350*1024;
const types={'image/jpeg':'jpg','image/webp':'webp','image/png':'png','image/avif':'avif','video/mp4':'mp4','video/webm':'webm'};
const prefix='/api/media/spark-';
const cache=new Map();
export async function saveMedia(db,file) {
  if(!types[file.type] || !file.size || file.size>20*1024*1024) throw new Error('invalid_media');
  const id=crypto.randomUUID()+'.'+types[file.type], ref=doc(db,'unityBetaMedia',id);
  const parts=Math.ceil(file.size/partSize), completed=[];
  try {
    for(let start=0;start<parts;start+=6){
      const batch=writeBatch(db),block=[];
      for(let i=start;i<Math.min(start+6,parts);i++) {
        const buf=await file.slice(i*partSize,(i+1)*partSize).arrayBuffer();
        const dest=doc(ref,'parts',String(i));
        batch.set(dest,{bytes:Bytes.fromUint8Array(new Uint8Array(buf))});block.push(dest);
      }
      await batch.commit();completed.push(...block);
    }
    await setDoc(ref,{type:file.type,size:file.size,parts});
  } catch(error) {
    if(completed.length){const batch=writeBatch(db);completed.forEach(part=>batch.delete(part));await batch.commit().catch(()=>{});}
    throw error;
  }
  return prefix+id;
}
export async function resolveSharedMedia(url) {
  if(!url?.startsWith(prefix))return url;
  if(!cache.has(url))cache.set(url,(async()=>{
    const db=getFirestore(await getAcademyApp()),ref=doc(db,'unityBetaMedia',url.slice(prefix.length));
    const info=(await getDocFromServer(ref)).data();if(!info)return null;
    const parts=await Promise.all(Array.from({length:info.parts},async(_,i)=>(await getDocFromServer(doc(ref,'parts',String(i)))).data().bytes.toUint8Array()));
    return URL.createObjectURL(new Blob(parts,{type:info.type}));
  })().catch(()=>{cache.delete(url);return null;}));
  return cache.get(url);
}
