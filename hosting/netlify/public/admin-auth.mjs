import {login,logout,getUser,handleAuthCallback,acceptInvite,updateUser,requestPasswordRecovery} from './assets/vendor/netlify-identity.mjs';
const labels={
 de:['Verwaltung anmelden','E-Mail','Passwort','Anmelden','Passwort vergessen','Neues Passwort speichern','Abmelden','Zugriff nur mit der Rolle admin. Bitte die Academy-Verwaltung kontaktieren.','Die Anmeldung ist fehlgeschlagen. Bitte erneut versuchen.','Bitte den Link in der E-Mail öffnen.'],
 en:['Admin sign in','Email','Password','Sign in','Forgot password','Save new password','Sign out','Access requires the admin role. Contact the academy administrator.','Sign in failed. Please try again.','Check your email for the recovery link.'],
 es:['Acceso de administración','Correo electrónico','Contraseña','Acceder','Olvidé mi contraseña','Guardar nueva contraseña','Cerrar sesión','Se necesita el rol admin. Contacta con la administración.','No se pudo acceder. Inténtalo de nuevo.','Revisa tu correo para restablecer la contraseña.'],
 ar:['تسجيل دخول الإدارة','البريد الإلكتروني','كلمة المرور','دخول','نسيت كلمة المرور','حفظ كلمة المرور الجديدة','تسجيل الخروج','يلزم دور admin. تواصل مع إدارة الأكاديمية.','تعذر تسجيل الدخول. حاول مرة أخرى.','تحقق من بريدك الإلكتروني لرابط الاستعادة.'],
 ru:['Вход для администратора','Электронная почта','Пароль','Войти','Забыли пароль','Сохранить новый пароль','Выйти','Необходима роль admin. Обратитесь к администрации академии.','Не удалось войти. Попробуйте ещё раз.','Проверьте почту: отправлена ссылка для восстановления.']
};
function language(){try{return localStorage.getItem('unity-admin-language')||'de';}catch{return 'de';}}
export async function requireAdmin(root){
 const lang=language(),t=labels[lang]||labels.en;
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 let callback;
 try{callback=await handleAuthCallback();}catch{callback={error:true};}
 const passwordMode=callback?.type==='invite'||callback?.type==='recovery';
 if(!passwordMode){const user=await getUser();if(user){const response=await fetch('/api/auth',{cache:'no-store'});if(response.ok)return true;}}
 root.innerHTML=`<main class="admin-auth"><a href="/${lang}/"><img src="/assets/logo_01.png" width="220" height="74" alt="Unity Tennis"></a><p class="eyebrow">ACADEMY OS</p><h1>${t[0]}</h1><form id="admin-login"><label>${t[1]}<input name="email" type="email" autocomplete="username" ${passwordMode?'hidden':'required'}></label><label>${t[2]}<input name="password" type="password" autocomplete="${passwordMode?'new-password':'current-password'}" ${passwordMode?'minlength="10"':''} required></label><button class="button button-green" type="submit">${passwordMode?t[5]:t[3]}</button>${passwordMode?'':`<button class="button button-outline" type="button" data-recover>${t[4]}</button>`}<p id="auth-error" role="status">${callback?.error?t[8]:''}</p></form></main>`;
 const form=root.querySelector('form'),message=root.querySelector('#auth-error');
 form.addEventListener('submit',async event=>{
  event.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;message.textContent='';
  try{
   if(callback?.type==='invite')await acceptInvite(callback.token,form.elements.password.value);
   else if(callback?.type==='recovery')await updateUser({password:form.elements.password.value});
   else await login(form.elements.email.value,form.elements.password.value);
   const response=await fetch('/api/auth',{cache:'no-store'});
   if(!response.ok){message.textContent=t[7];await logout();return;}
   location.replace('/admin/');
  }catch{message.textContent=t[8];}finally{button.disabled=false;}
 });
 root.querySelector('[data-recover]')?.addEventListener('click',async event=>{
  if(!form.elements.email.reportValidity())return;event.target.disabled=true;
  try{await requestPasswordRecovery(form.elements.email.value);message.textContent=t[9];}catch{message.textContent=t[8];}finally{event.target.disabled=false;}
 });
 return false;
}
export async function signOut(){await logout();location.replace('/admin/');}
