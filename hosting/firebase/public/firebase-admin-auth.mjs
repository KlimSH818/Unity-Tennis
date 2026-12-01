import {getAuth,isSignInWithEmailLink,sendSignInLinkToEmail,signInWithEmailLink,signOut as firebaseSignOut} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {getAcademyApp} from './firebase-app.mjs';
let authPromise;
export async function getAcademyAuth() {
  if (!authPromise) authPromise=(async()=>{
    const auth=getAuth(await getAcademyApp());
    await auth.authStateReady();return auth;
  })().catch(error=>{authPromise=undefined;throw error;});
  return authPromise;
}
const labels={
 de:['Interne Academy-Verwaltung','E-Mail-Adresse','Anmeldelink senden','Postfach prüfen und den Anmeldelink öffnen.','Anmeldung abschließen','Diese Adresse hat keinen Zugriff auf den internen Plan.','Anmeldung fehlgeschlagen. Bitte erneut versuchen.'],
 en:['Academy team administration','Email address','Send sign-in link','Check your inbox and open the sign-in link.','Complete sign-in','This address does not have access to the team planner.','Sign-in failed. Please try again.'],
 es:['Administración interna','Correo electrónico','Enviar enlace','Revisa tu correo y abre el enlace.','Completar el acceso','Esta dirección no tiene acceso al plan interno.','No se pudo acceder. Vuelve a intentarlo.'],
 ar:['إدارة فريق الأكاديمية','البريد الإلكتروني','إرسال رابط الدخول','تحقّق من بريدك وافتح رابط الدخول.','إكمال تسجيل الدخول','هذا البريد لا يملك صلاحية الوصول إلى الجدول الداخلي.','تعذّر تسجيل الدخول. حاول مجددًا.'],
 ru:['Внутренняя панель академии','Электронная почта','Отправить ссылку для входа','Проверьте почту и откройте ссылку.','Завершить вход','У этого адреса нет доступа к внутреннему плану.','Не удалось войти. Попробуйте ещё раз.']
};
const key='unity-beta-signin-email';
export async function requireAdmin(root,allowed) {
  const words=labels[document.documentElement.lang]||labels.de, auth=await getAcademyAuth();
  const completing=isSignInWithEmailLink(auth,location.href);
  if(auth.currentUser && !completing && await allowed())return true;
  const panel=document.createElement('main'),title=document.createElement('h1'),form=document.createElement('form');
  const email=document.createElement('input'),label=document.createElement('label'),button=document.createElement('button'),status=document.createElement('p');
  panel.className='admin-auth';title.textContent=words[0];email.type='email';email.autocomplete='email';email.required=true;
  label.textContent=words[1];label.append(email);
  try{email.value=localStorage.getItem(key)||'';}catch{}
  button.type='submit';button.className='button button-lime';button.textContent=words[completing?4:2];
  status.setAttribute('role','status');if(auth.currentUser&&!completing)status.textContent=words[5];
  form.append(label,button,status);panel.append(title,form);root.replaceChildren(panel);
  async function submit(){
    const address=email.value.trim();if(!email.reportValidity()||button.disabled)return;
    button.disabled=true;
    try{
      if(completing){
        await signInWithEmailLink(auth,address,location.href);
        try{localStorage.removeItem(key);}catch{}
        if(await allowed()){location.replace('/admin/?team=1');return;}
        await firebaseSignOut(auth);status.textContent=words[5];
      }else{
        await sendSignInLinkToEmail(auth,address,{url:location.origin+'/admin/?team=1',handleCodeInApp:true});
        try{localStorage.setItem(key,address);}catch{}
        status.textContent=words[3];
      }
    }catch{status.textContent=words[6];}finally{button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();submit();});
  if(completing && email.value)await submit();
  return false;
}
export async function signOut(){await firebaseSignOut(await getAcademyAuth());location.replace('/admin/?team=1');}
