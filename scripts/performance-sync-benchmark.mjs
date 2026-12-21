import {scheduleRecipeImport as oldSchedule} from '../fixtures/performance-1.0.31/recipe-scheduler.mjs';
import {scheduleRecipeImport as newSchedule} from '../recipe-sheets-import.js';
async function measure(schedule){
 const win=new EventTarget(),doc=new EventTarget();doc.hidden=false;let checks=0,statusReads=0,intervals=0,listeners=0;const callbacks=[];
 for(const target of [win,doc]){const add=target.addEventListener.bind(target);target.addEventListener=(...a)=>{listeners++;add(...a);};}
 win.setInterval=fn=>{intervals++;callbacks.push(fn);return callbacks.length;};win.clearInterval=()=>{};
 const stop=schedule({check:async()=>{checks++;},refresh:async()=>{statusReads++;}},{window:win,document:doc});await Promise.resolve();
 for(let i=0;i<12;i++){win.dispatchEvent(new Event('benger:native-resume'));win.dispatchEvent(new Event('pageshow'));doc.dispatchEvent(new Event('visibilitychange'));}
 for(let i=0;i<16;i++)for(const f of callbacks)f();await Promise.resolve();stop();return{activeHours:8,resumes:12,scheduledSourceChecks:checks,statusReads,intervals,listeners};
}
console.log(JSON.stringify({before:await measure(oldSchedule),after:await measure(newSchedule)},null,2));
import {autoFixture,flushAuto} from '../fixtures/training-auto.mjs';
import {createTrainingSheetsAuto,TRAINING_AUTO_KEY} from '../training-sheets-auto.js';
const old=autoFixture();await old.auto.start();await old.auto.setEnabled(true);await flushAuto();const consent=old.values.get(TRAINING_AUTO_KEY);await old.advance(8*3600000);old.auto.stop();
const modern=autoFixture({enabledStorage:[[TRAINING_AUTO_KEY,consent]]});for(const k of Object.keys(modern.counters))modern.counters[k]=0;const manual=createTrainingSheetsAuto({service:modern.service,local:modern.local,window:null});await manual.start();for(let i=0;i<12;i++)await manual.resume();await manual.wake();manual.stop();
console.log(JSON.stringify({training:{before:old.counters,after:modern.counters,periodicChecksHours:8}},null,2));
