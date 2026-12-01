import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
let app;
export function getAcademyApp() {
  if (!app) app=(async()=>{
    const response=await fetch('/__/firebase/init.json',{cache:'no-store'});
    if (!response.ok) throw new Error('firebase_configuration_unavailable');
    const config=await response.json();
    if (config.projectId!=='unity-tennis'||!config.apiKey) throw new Error('invalid_firebase_project');
    return initializeApp(config);
  })().catch(error=>{app=undefined;throw error;});
  return app;
}
