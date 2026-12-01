import {safeText,errorText} from './common-store.mjs';
import {RoomStore} from './firebase-room.mjs';
export {safeText,errorText};
export async function resolveMedia(url) {
  if(url?.startsWith('/api/media/spark-'))return (await import('./firebase-media.mjs')).resolveSharedMedia(url);
  return url;
}
class FirebaseStore {
  constructor(options={}) {
    this.options=options;this.mode='server';this.state=null;
    if(options.admin) {
      this.requireAccess=async root=>(await this.connect()).requireAccess(root);
      this.signOut=async ()=>(await this.connect()).signOut();
    }
  }
  async connect() {
    if(!this.instance)this.instance=import('./firebase-shared.mjs').then(({SharedStore})=>new SharedStore(this.options)).catch(error=>{this.instance=null;throw error;});
    return this.instance;
  }
  async load(opts) {
    const remote=await this.connect();this.state=await remote.load(opts);this.enquiries=remote.enquiries;return this.state;
  }
  async mutate(operation) {const result=await (await this.connect()).mutate(operation);this.state=result.state;return result;}
  async upload(file) {return (await this.connect()).upload(file);}
}
export class AcademyStore {
  constructor(options={}) {
    const room=new URLSearchParams(location.hash.slice(1)).get('beta') || window.UNITY_CONFIG?.betaRoom;
    const office=new URLSearchParams(location.search).get('team')==='1'||new URLSearchParams(location.search).has('oobCode');
    if(options.admin && !office && room && /^[A-Za-z0-9]{20}$/.test(room))return new RoomStore(room);
    return new FirebaseStore(options);
  }
}
