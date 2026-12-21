import {NUTRITION_STORAGE_KEY} from './app-storage.js';
export const TRAINING_AUTO_KEY=NUTRITION_STORAGE_KEY+'.training-sheets-auto.v1';
export const TRAINING_CHECK_INTERVAL=30*60*1000; // Compatibility for diagnostics; no timer uses this value.
/** Manual-only source controller. Tokens and source bindings remain owned by existing services. */
export function createTrainingSheetsAuto({service,local=globalThis.localStorage,window:win=globalThis.window,onChange=()=>{}}={}){
 let current=null,started=false,disposed=false;
 // Only retire old automation consent; retain timestamps, source identity and failures for diagnostics.
 try{const raw=local?.getItem(TRAINING_AUTO_KEY);if(raw){const old=JSON.parse(raw);if(old.enabled===true)local.setItem(TRAINING_AUTO_KEY,JSON.stringify({...old,enabled:false}));}}catch{/* Manual mode is unconditional even if preferences cannot be written. */}
 const snapshot=()=>({enabled:false,running:!!current,waitingAuth:false,message:'Import ręczny — użyj „Synchronizuj wszystko”.'});
 const publish=()=>onChange(snapshot());
 function manualCheck(){if(current)return current;if(disposed)return Promise.resolve(null);current=Promise.resolve().then(()=>service.check({automatic:false,forcePrepare:true})).finally(()=>{current=null;publish();});publish();return current;}
 const authChanged=()=>{service.authChanged();void service.refresh().catch(()=>{});};
 const localChanged=()=>service.localChanged();
 const restored=()=>authChanged();
 async function start(){if(started||disposed)return;started=true;for(const [event,fn]of events)win?.addEventListener(event,fn);try{await service.refresh();}catch{service.authChanged();}publish();}
 const events=[['benger:google-auth-state',authChanged],['benger:restore-started',restored],['benger:training',localChanged],['benger:training-plans',localChanged]];
 return{snapshot,manualCheck,setEnabled:async()=>snapshot(),wake:async()=>null,pause(){},resume(){},authChanged,restored,start,stop(){disposed=true;for(const[e,fn]of events)win?.removeEventListener(e,fn);}};
}
