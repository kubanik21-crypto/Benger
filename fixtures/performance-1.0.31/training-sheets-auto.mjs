import {NUTRITION_STORAGE_KEY} from '../../app-storage.js';
import {trainingSourceIdentity} from '../../training-sheets.js';
export const TRAINING_AUTO_KEY=NUTRITION_STORAGE_KEY+'.training-sheets-auto.v1';
export const TRAINING_CHECK_INTERVAL=30*60*1000;
const initial=()=>({version:1,enabled:false,identity:null,lastAttempt:0,lastSuccess:0,nextAttempt:0,failures:0,error:null});
const knownErrors=new Set(['offline','quota','authorization-required','source-unlinked','source-permission','publication-invalid','source-changing','error']);
function validate(v){const keys=Object.keys(initial());if(!v||Object.keys(v).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(v,k))||v.version!==1||typeof v.enabled!=='boolean'||v.identity!==null&&(typeof v.identity!=='string'||v.identity.length>1000)||v.enabled&&!v.identity||!['lastAttempt','lastSuccess','nextAttempt'].every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=8640000000000000)||!Number.isInteger(v.failures)||v.failures<0||v.failures>16||v.error!==null&&!knownErrors.has(v.error))throw Error('Nieprawidłowe ustawienia automatyzacji.');return v;}
/** One foreground timer. No interval loop, no background work and no idle source/database reads. */
export function createTrainingSheetsAuto({service,local,now=Date.now,visible=()=>!globalThis.document?.hidden,online=()=>globalThis.navigator?.onLine!==false,isReviewing=()=>!!globalThis.document?.getElementById?.('training-import-dialog')?.open,setTimer=setTimeout,clearTimer=clearTimeout,window:win=globalThis.window,document:doc=globalThis.document,onChange=()=>{}}={}){
 let state=initial(),storage,lastStored=null,message=null,timer=null,running=false,current=null,epoch=0,paused=false,disposed=false,started=false,waitingAuth=false;const listeners=[];
 try{storage=local??globalThis.localStorage;const raw=storage?.getItem(TRAINING_AUTO_KEY);if(raw){state=validate(JSON.parse(raw));lastStored=raw;}}catch{state=initial();message='Nie odczytano ustawień. Automatyzacja pozostaje wyłączona.';}
 const active=()=>!disposed&&!paused&&visible();
 const snapshot=()=>({...state,running,waitingAuth,message});const publish=()=>onChange(snapshot());
 function cancel(){if(timer!==null)clearTimer(timer);timer=null;}
 function persist(){try{if(!storage)throw Error();validate(state);const raw=JSON.stringify(state);if(raw!==lastStored){storage.setItem(TRAINING_AUTO_KEY,raw);lastStored=raw;}return true;}catch{state.enabled=false;epoch++;cancel();let cleared=false;try{storage?.removeItem(TRAINING_AUTO_KEY);lastStored=null;cleared=!!storage;}catch{}message=cleared?'Nie udało się zapisać ustawień. Usunięto zgodę automatyzacji; import ręczny pozostaje dostępny.':'Automatyzacja jest wstrzymana w tej sesji. Nie potwierdzono trwałego zapisu wyłączenia; ponów po odzyskaniu dostępu do pamięci.';publish();return false;}}
 function arm(delayOverride=null){cancel();if(!started||!state.enabled||!active()||waitingAuth||!online()||running)return;const delay=delayOverride??Math.max(1000,Math.min(TRAINING_CHECK_INTERVAL,state.nextAttempt-now()));timer=setTimer(()=>{timer=null;void wake();},delay);}
 async function setEnabled(value){const request=++epoch;cancel();if(!value){const wasEnabled=state.enabled;state.enabled=false;waitingAuth=false;if(wasEnabled||lastStored!==null)persist();publish();return snapshot();}if(service.snapshot().busy||service.snapshot().reviewing)throw Error('Poczekaj na zakończenie operacji treningowej.');const binding=await service.refresh(),id=trainingSourceIdentity(binding);if(request!==epoch||disposed)return snapshot();if(!id)throw Error('Najpierw połącz konto Google i źródło treningów.');state={...initial(),enabled:true,identity:id};message=null;waitingAuth=false;if(!persist())return snapshot();publish();void wake();return snapshot();}
 function permitted(binding,token){return active()&&!isReviewing()&&state.enabled&&epoch===token&&trainingSourceIdentity(binding)===state.identity;}
 function run({manual=false}={}){
  if(running)return current;
  if(disposed||!manual&&(!state.enabled||!active()))return Promise.resolve(null);
  if(service.snapshot().busy||service.snapshot().reviewing||isReviewing()){arm(TRAINING_CHECK_INTERVAL);return Promise.resolve(null);}
  const automatic=state.enabled,token=epoch;running=true;cancel();publish();
  current=Promise.resolve().then(async()=>{
   if(automatic){state.lastAttempt=now();state.nextAttempt=now()+TRAINING_CHECK_INTERVAL;if(!persist())return null;}
   try{
    const result=await service.check({automatic,forcePrepare:manual,beforePrepare:()=>!automatic||active()&&!isReviewing()&&epoch===token,beforeRead:binding=>{if(!automatic)return;if(trainingSourceIdentity(binding)!==state.identity)throw Object.assign(Error('Konto lub źródło zmieniło się. Włącz automatykę ponownie dla wybranego źródła.'),{code:'training-source-changed'});if(!permitted(binding,token))throw Object.assign(Error('Automatyzacja została wstrzymana.'),{code:'training-auto-paused'});},canApply:binding=>automatic&&permitted(binding,token)});
    if(result?.deferred){state.nextAttempt=now()+60000;persist();return result;}
    if(automatic&&epoch===token&&state.enabled){if(result?.status==='publication-error')throw Object.assign(Error('Publikacja wymaga poprawy.'),{code:'publication-invalid'});state.failures=0;state.error=null;state.lastSuccess=now();state.nextAttempt=now()+TRAINING_CHECK_INTERVAL;waitingAuth=false;persist();}
    return result;
   }catch(e){
    if(automatic&&epoch===token&&state.enabled){if(e.code==='training-source-changed'){state.enabled=false;message=e.message;epoch++;}
     else if(e.code==='training-auto-paused'){state.nextAttempt=now()+TRAINING_CHECK_INTERVAL;}
     else{state.failures=Math.min(16,state.failures+1);state.error=knownErrors.has(e.code)?e.code:'error';const quiet=['quota','publication-invalid','source-permission','authorization-required','source-unlinked'].includes(e.code);state.nextAttempt=now()+(quiet?TRAINING_CHECK_INTERVAL:Math.min(TRAINING_CHECK_INTERVAL,60000*2**(state.failures-1)));waitingAuth=['authorization-required','source-unlinked','source-permission'].includes(e.code);}
     persist();}
    if(manual)throw e;return null;
   }
  }).finally(()=>{running=false;current=null;publish();arm();});return current;
 }
 function wake(){if(!state.enabled||!active()||running)return current??Promise.resolve(null);if(waitingAuth)return Promise.resolve(null);if(!online()){cancel();service.offline?.();return Promise.resolve(null);}if(now()<state.nextAttempt){arm();return Promise.resolve(null);}return run();}
 function pause(){paused=true;epoch++;cancel();}
 function resume(){paused=false;void wake();}
 async function authChanged(){epoch++;service.authChanged();cancel();try{const b=await service.refresh(),id=trainingSourceIdentity(b);if(state.enabled&&id&&id!==state.identity){state.enabled=false;message='Konto lub źródło zmieniło się. Włącz automatykę ponownie.';persist();}waitingAuth=!id;if(id&&state.enabled&&['authorization-required','source-unlinked','source-permission'].includes(state.error)){state.nextAttempt=0;state.error=null;persist();}publish();void wake();}catch{waitingAuth=true;publish();}}
 function restored(){epoch++;cancel();const wasEnabled=state.enabled;state.enabled=false;waitingAuth=false;message='Po przywróceniu kopii automatyzacja wymaga ponownego włączenia.';if(wasEnabled||lastStored!==null)persist();service.authChanged();void service.refresh().catch(()=>{});publish();}
 function listen(target,event,fn){if(!target)return;target.addEventListener(event,fn);listeners.push(()=>target.removeEventListener(event,fn));}
 async function start(){if(started||disposed)return;started=true;listen(win,'pageshow',resume);listen(win,'pagehide',pause);listen(win,'benger:native-pause',pause);listen(win,'benger:native-resume',resume);listen(win,'online',()=>void wake());listen(win,'offline',()=>{epoch++;cancel();service.offline?.();});listen(doc,'visibilitychange',()=>{if(doc.hidden){epoch++;cancel();}else void wake();});listen(win,'benger:google-auth-state',()=>void authChanged());listen(win,'benger:restore-started',restored);listen(win,'benger:training',()=>service.localChanged());listen(win,'benger:training-plans',()=>service.localChanged());try{const b=await service.refresh();const id=trainingSourceIdentity(b);waitingAuth=!id;if(state.enabled&&id&&id!==state.identity){state.enabled=false;message='Konto lub źródło zmieniło się. Włącz automatykę ponownie.';persist();}}catch{waitingAuth=true;}publish();await wake();}
 function stop(){disposed=true;epoch++;cancel();for(const remove of listeners)remove();}
 return{snapshot,setEnabled,manualCheck:()=>run({manual:true}),wake,pause,resume,authChanged,restored,start,stop};
}
