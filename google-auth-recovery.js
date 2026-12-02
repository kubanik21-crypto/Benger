import {createGoogleAuth} from './google-auth.js';
/** Foreground-only single flight. Native policy owns pinned identity, consent and retry deadlines. */
export function createGoogleAuthRecovery({auth=createGoogleAuth(),now=Date.now,active=()=>!globalThis.document?.hidden,online=()=>globalThis.navigator?.onLine!==false,setTimer=setTimeout,clearTimer=clearTimeout,onChange=()=>{},onConnected=()=>{}}={}){
 let disposed=false,running=null,timer=null,last=null,signature=null,retry=60000;
 function cancel(){if(timer!==null)clearTimer(timer);timer=null;}
 function render(s){if(disposed)return;const key=JSON.stringify([s.connected,s.account,s.status,s.recoveryEnabled,s.interactionRequired]);last=s;onChange(s);if(key!==signature){const old=signature;signature=key;if(s.connected&&old!==null)onConnected(s);} }
 function arm(s){cancel();if(disposed||!active()||!online()||!s.recoveryEnabled||s.interactionRequired)return;const ms=s.connected?Math.max(60000,s.sessionExpiresAt-now()):Math.max(retry,s.recoveryAfter-now());timer=setTimer(()=>{timer=null;void wake();},ms);}
 function wake({interactive=false}={}){if(disposed||!active()||running)return running??Promise.resolve(last);cancel();running=(async()=>{let s=await auth.status();render(s);if(interactive)s=await auth.reconnect();else if(!s.connected&&s.recoveryEnabled&&!s.interactionRequired&&online()&&now()>=s.recoveryAfter)s=await auth.recover();render(s);if(s.connected)retry=60000;else retry=Math.min(1800000,retry*2);arm(s);return s;})().finally(()=>{running=null;});return running;}
 function pause(){cancel();}
 function stop(){disposed=true;cancel();}
 return{wake,pause,stop,snapshot:()=>last};
}
