import {syncCenter} from './sync-center-runtime.js';
import {isAndroidNative} from './native-platform.js';
import {createGoogleAuth} from './google-auth.js';
import {createGoogleAuthRecovery} from './google-auth-recovery.js';
import {AUTO_SYNC_KEY,AUTO_MESSAGES} from './sheets-auto.js';
export function initGoogleConnectionUI({native=isAndroidNative(),auth=createGoogleAuth()}={}){
 if(!native)return null;
 const box=document.createElement('aside');box.id='google-connection-health';box.className='card';box.setAttribute('aria-label','Połączenie Google i synchronizacja');
 const message=document.createElement('p'),sync=document.createElement('p'),button=document.createElement('button');message.setAttribute('role','status');button.type='button';button.textContent='Połącz ponownie';button.className='button-secondary';box.append(message,sync,button);document.querySelector('main')?.prepend(box);
 let state=null,queue={};try{queue=JSON.parse(localStorage.getItem(AUTO_SYNC_KEY)??'{}');}catch{}
 const date=t=>t?new Date(t).toLocaleString('pl-PL'):'jeszcze nie wykonano';
 function render(){const q=queue,global=syncCenter.snapshot();box.hidden=document.documentElement.dataset.route==='synchronizacja'||!q.enabled&&!state?.recoveryEnabled&&!state?.interactionRequired;if(box.hidden)return;message.textContent=state?.connected?'Google połączone. '+global.text:state?.status==='offline'?'Brak internetu. Dane pozostają na urządzeniu.':state?.status==='revoke-pending'?'Konto odłączone. Cofnięcie zgody Google oczekuje.':state?.recoveryEnabled&&!state.interactionRequired?'Odzyskiwanie połączenia Google…':'Google wymaga ponownego połączenia. Synchronizacja może być wstrzymana.';button.hidden=!!state?.connected||state?.status==='revoke-pending';sync.textContent=`${q.dirty?'Oczekujące zmiany. ':''}${q.enabled?'':'Automatyczny eksport RAW DATA wyłączony. '}Ostatni skuteczny zapis: ${date(q.lastWrite||q.lastSuccess)}. Ostatnie sprawdzenie bez zmian: ${date(q.lastCheck)}.${q.status&&q.status!=='current'&&AUTO_MESSAGES[q.status]?' '+AUTO_MESSAGES[q.status]:''}`;}
 let prior=null;function changed(s){state=s;syncCenter.setAuth(s);render();const key=JSON.stringify([s.connected,s.account]);if(key!==prior){prior=key;window.dispatchEvent(new CustomEvent('benger:google-auth-state',{detail:{connected:s.connected}}));}}
 const recovery=createGoogleAuthRecovery({auth,onChange:changed});button.onclick=()=>{button.disabled=true;void recovery.wake({interactive:true}).finally(()=>{button.disabled=false;});};
 syncCenter.register('auth',{check:()=>recovery.wake(),reconnect:()=>recovery.wake({interactive:true})});
 const wake=()=>void recovery.wake(),pause=()=>recovery.pause(),visibility=()=>document.hidden?pause():wake();
 for(const e of ['pageshow','online','benger:native-resume'])window.addEventListener(e,wake);for(const e of ['pagehide','offline','benger:native-pause'])window.addEventListener(e,pause);document.addEventListener('visibilitychange',visibility);
 window.addEventListener('benger:sync-status',e=>{queue=e.detail;render();});
 const stopSummary=syncCenter.subscribe(()=>render());window.addEventListener('benger:route',render);
 let listener;void (auth.watch?.(s=>{changed(s);wake();})??Promise.resolve(null)).then(h=>listener=h);render();wake();
 return{recovery,dispose(){stopSummary();window.removeEventListener('benger:route',render);recovery.stop();listener?.remove();box.remove();for(const e of ['pageshow','online','benger:native-resume'])window.removeEventListener(e,wake);for(const e of ['pagehide','offline','benger:native-pause'])window.removeEventListener(e,pause);document.removeEventListener('visibilitychange',visibility);}};
}
