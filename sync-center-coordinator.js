import {syncCenter} from './sync-center-runtime.js';
export function createSyncCenterCoordinator({runtime=syncCenter,timeoutMs=90000,record=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let current=null,cancelled=false,activeAbort=null;
 function run(){if(current)return current;if(runtime.snapshot().running)return Promise.resolve([{lane:'auth',outcome:'deferred',code:'busy'}]);cancelled=false;runtime.begin();current=(async()=>{const results=[],start=runtime.getEpoch();
  for(const id of ['auth','recipes','meal','training','export']){
   if(cancelled){results.push({lane:id,outcome:'blocked',code:'cancelled'});continue;}
   if(id!=='auth'&&runtime.getEpoch()!==start&&runtime.snapshot().auth?.connected!==true){results.push({lane:id,outcome:'blocked',code:'account-changed'});continue;}
   const service=runtime.service(id);if(!service){results.push({lane:id,outcome:'unavailable'});continue;}
   if(id!=='auth'&&runtime.isBusy(id)){results.push({lane:id,outcome:'deferred',code:'busy'});continue;}
   const abort=new AbortController();activeAbort=abort;const close=runtime.context(id,abort.signal);let timer;const epoch=runtime.getEpoch();
   const job=Promise.resolve().then(()=>service.check({signal:abort.signal})).finally(close);job.catch(()=>{});
   try{const r=await Promise.race([job,new Promise((_,reject)=>{timer=setTimer(()=>{abort.abort();reject(Object.assign(Error('Nie potwierdzono zakończenia etapu.'),{code:'timeout'}));},timeoutMs);})]);
    const state=runtime.snapshot();const card=state.cards.find(c=>c.id===id);results.push({lane:id,outcome:r?.deferred?'deferred':r?.outcome??(id==='auth'?(state.auth?.connected?'checked':'blocked'):card?.error?'attention':card?.decisions.length?'decision':'checked'),count:Number.isSafeInteger(r?.count)?r.count:null,needsDecision:!!card?.decisions.length});
   }catch(e){if(id!=='auth')runtime.update(id,{error:['timeout','offline','authorization-required','busy'].includes(e.code)?e.code:'operation-error',verified:false});results.push({lane:id,outcome:e.code==='timeout'?'unconfirmed':'failed',code:['timeout','busy','offline','authorization-required','cancelled'].includes(e.code)?e.code:'operation-error'});}finally{clearTimer(timer);}
   record(results.at(-1));if(id==='auth'&&!runtime.snapshot().auth?.connected){for(const rest of ['recipes','meal','training','export'])results.push({lane:rest,outcome:'blocked',code:'authorization-required'});break;}
   if(id!=='auth'&&runtime.getEpoch()!==epoch){for(const rest of ['recipes','meal','training','export'].slice(['recipes','meal','training','export'].indexOf(id)+1))results.push({lane:rest,outcome:'blocked',code:'account-changed'});break;}
  }runtime.finish(results);return results;
 })().finally(()=>{current=null;});return current;}
 return{run,cancel(){cancelled=true;activeAbort?.abort();}};
}
