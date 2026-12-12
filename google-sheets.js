import {syncCenter} from './sync-center-runtime.js';
import {operationSnapshot,acknowledgeUserMutations,readIntents} from './sync-intents.js';
import {proveUserChanges} from './sync-intent-proof.js';
import {isAndroidNative,getNativePlugin} from './native-platform.js';
import {SHEET_NAMES,SHEET_COLUMNS,SHEETS_TITLE,mapSheetExport,fingerprint,rowObject,fail,same,canonical} from './sheets-mapper.js';
import {validateSheetsState,prepareSheetsPlan,prepareSheetsBatchUpdate,acknowledgeSheetsPlan} from './sheets-reconcile.js';
const ERRORS={
 'confirmation-required':'Zmiany wymagają ręcznego potwierdzenia.',
 'authorization-required':'Połącz ponownie konto Google.',offline:'Brak internetu. Dane lokalne są bezpieczne.',
 'permission-denied':'Google odmówił dostępu. Sprawdź zgodę drive.file.',
 'file-not-private':'Arkusz nie jest prywatny. Usuń udostępnianie w Google Drive przed synchronizacją.',
 'wrong-owner':'Plik nie należy do tego konta i instalacji Bengera.',
 'schema-conflict':'Układ arkusza został zmieniony lub odczyt jest niekompletny. Niczego nie nadpisano.',
 'remote-changed':'Arkusz zmienił się po podglądzie. Przygotuj nowy plan.',
 'recovery-rejected':'Google odrzucił zabezpieczenie odzyskiwania. Pending i dane pozostają zachowane. Pobierz backup i przekaż bezpieczną diagnostykę; nie powtarzaj zapisu danych w ciemno.',
 'recovery-retry':'Odzyskiwanie nie jest jeszcze potwierdzone. Naciśnij ponownie „Odzyskaj synchronizację”. Ponowienie jest zabezpieczone przed podwójnym wykonaniem.',
 'recovery-ambiguous':'Nie można potwierdzić etapu odzyskiwania. Pending, kolejka i dane są zachowane. Pobierz backup i skopiuj bezpieczną diagnostykę z Centrum synchronizacji.',
 'recovery-diverged':'Arkusz różni się zarówno od poprzedniego stanu, jak i oczekiwanego zapisu. Niczego nie nadpisano. Zachowaj backup i przekaż bezpieczną diagnostykę do analizy.',
 'recovery-journal-invalid':'Metadane niedokończonej operacji wymagają analizy. Nie usunięto pending ani baseline. Pobierz backup i skopiuj bezpieczną diagnostykę.',
 'recovery-structure':'Arkusz zawiera dodatkowe elementy wymagające ręcznej analizy. Odzyskiwanie nie zmieniło danych. Pobierz backup i skopiuj bezpieczną diagnostykę.',
 'pending-operation':'Wynik poprzedniego zapisu jest niepotwierdzony. Użyj „Odzyskaj synchronizację”; nie ponawiam zapisu w ciemno.',
 'creation-unconfirmed':'Utworzenie arkusza jest niepotwierdzone. Ponów sprawdzanie; nie tworzę kolejnego pliku.',
 'other-device':'Znaleziono arkusz innej instalacji. Nie przejmuję jej historii.',
 'local-storage':'Nie zapisano lokalnego potwierdzenia. Sprawdź wynik przed kolejną operacją.',
 quota:'Google ograniczył liczbę żądań. Spróbuj później.',busy:'Trwa inna operacja Google.',
 unavailable:'Ten build nie obsługuje synchronizacji Google Sheets.',
 'api-error':'Google nie potwierdził operacji. Sprawdź status przed ponowieniem.',
};
export function sheetsError(error){return Object.assign(new Error(ERRORS[error?.code]??'Nie udało się bezpiecznie wykonać operacji. Niczego nie ponawiam automatycznie.'),{code:error?.code??'unknown'});}
export function parseGoogleSheets(data,binding){
 if(data?.spreadsheetId!==binding.spreadsheetId||data?.properties?.title!==SHEETS_TITLE||!Array.isArray(data?.sheets))fail('inny lub niekompletny arkusz.');
 const tables={};
 for(const name of SHEET_NAMES){const matches=data.sheets.filter(s=>s.properties?.title===name);if(matches.length!==1)fail('brak lub podwójna zakładka.');const sheet=matches[0],columns=SHEET_COLUMNS[name];
  if(!Array.isArray(sheet.data)||sheet.data.length!==1||(sheet.data[0].startRow??0)!==0||(sheet.data[0].startColumn??0)!==0)fail('niepełny odczyt siatki.');
  const source=sheet.data[0].rowData;if(!Array.isArray(source)||!source.length)fail('brak nagłówków.');
  const rows=source.map(r=>{
   if(r.values!==undefined&&!Array.isArray(r.values))fail('nieprawidłowe komórki.');
   const cells=(r.values??[]).map(c=>{if(c.userEnteredValue===undefined)return null;const v=c.userEnteredValue;if(!v||Object.keys(v).length!==1)fail('nieprawidłowa komórka.');const key=Object.keys(v)[0];if(!['numberValue','stringValue','boolValue'].includes(key))fail('formuła lub nieobsługiwany typ w RAW DATA.');const value=v[key];if(key==='numberValue'&&(typeof value!=='number'||!Number.isFinite(value))||key==='stringValue'&&typeof value!=='string'||key==='boolValue'&&typeof value!=='boolean')fail('nieprawidłowa wartość.');return value;});
   if(cells.slice(columns.length).some(v=>v!==null))fail('nieznane kolumny zawierają dane.');return Array.from({length:columns.length},(_,i)=>cells[i]??null);
  });
  if(!same(rows[0],columns))fail('niezgodne nagłówki.');const records=rows.slice(1).filter(r=>r.some(v=>v!==null));if(records.some(r=>r[1]!==binding.profileId))fail('inny profil w arkuszu.');
  tables[name]={sheetId:sheet.properties.sheetId,exists:true,columns:[...columns],rows:records};
 }
 return validateSheetsState({spreadsheetId:binding.spreadsheetId,title:SHEETS_TITLE,schemaVersion:1,tables});
}
export function createNativeSheetsTransport({native=isAndroidNative(),bridge}={}){
 async function call(method,args={}){if(!native)throw sheetsError({code:'unavailable'});try{return await (bridge??getNativePlugin('BengerGoogleSheets'))[method](args);}catch(e){throw sheetsError(e);}}
 return {setAutomation:(enabled,ticket)=>call('setAutomation',{enabled,ticket}),binding:()=>call('getBinding'),create:()=>call('createSheet'),read:()=>call('readSheet'),confirm:(ticket,receipt)=>call('confirmSheet',{ticket,receipt}),recover:args=>call('recoverSheet',args),finishRecovery:args=>call('finishRecovery',args),
  async write({ticket,body,journal,automatic=false}){
   if(new TextEncoder().encode(JSON.stringify(journal)).length>512*1024)throw new Error('Za dużo metadanych do bezpiecznego zapisu. Operacja została zatrzymana.');
   const opened=await call('beginWrite',{ticket,journal,automatic});let complete=false;
   try{const raw=JSON.stringify(body);for(let start=0;start<raw.length;){let end=Math.min(raw.length,start+128*1024);if(end<raw.length&&raw.charCodeAt(end-1)>=0xD800&&raw.charCodeAt(end-1)<=0xDBFF)end--;await call('appendWrite',{id:opened.id,data:raw.slice(start,end)});start=end;}
    const result=await call('finishWrite',{id:opened.id});complete=true;return result;
   }finally{if(!complete)await call('abortWrite',{id:opened.id}).catch(()=>{});}
  }};
}
let coordinatorBusy=false;
const exclusive=fn=>async(...args)=>{if(coordinatorBusy)throw sheetsError({code:'busy'});coordinatorBusy=true;try{return await fn(...args);}finally{coordinatorBusy=false;}};
export function createSheetsCoordinator({transport=createNativeSheetsTransport(),readFull}){
 async function observed(){const response=await transport.read();return {...response,current:parseGoogleSheets(response.data,response.binding)};}
 async function recover(){const state=await observed(),pending=state.binding.pending;
  if(!pending){if(state.binding.hasPendingOperation)throw sheetsError({code:'pending-operation'});return state;}if(state.binding.recovery)throw sheetsError({code:'pending-operation'});
  const hash=await fingerprint(state.current),status=state.current.tables.Synchronizacja.rows.map(r=>rowObject('Synchronizacja',r)).find(r=>r.profileId===state.binding.profileId);
  if(hash!==pending.targetHash||status?.operationId!==pending.operationId||pending.profileId!==state.binding.profileId||pending.deviceId!==state.binding.deviceId)throw sheetsError({code:'pending-operation'});
  const receipt={schemaVersion:1,spreadsheetId:state.binding.spreadsheetId,profileId:state.binding.profileId,deviceId:state.binding.deviceId,stateHash:hash,inventory:pending.inventory};
  await transport.confirm(state.ticket,receipt);syncCenter.completed('export',{outcome:'saved',count:null});return observed();
 }
 async function recoverSynchronization(){
  // Read/acknowledge first; no fence needed for an already proved completed write.
  const prior=await transport.binding();if(prior.hasPendingOperation&&!prior.pending||prior.pending&&(!/^[a-f0-9]{64}$/.test(prior.pending.operationId??'')||prior.pending.profileId!==prior.profileId||prior.pending.deviceId!==prior.deviceId))throw sheetsError({code:'recovery-journal-invalid'});if(prior.recovery&&!prior.pending)throw sheetsError({code:'recovery-journal-invalid'});try{const state=await recover();if(['accountKey','profileId','deviceId','spreadsheetId'].some(k=>state.binding[k]!==prior[k]))throw sheetsError({code:'authorization-required'});if(!prior.pending&&state.binding.baseline&&state.binding.baseline.stateHash!==await fingerprint(state.current))throw sheetsError({code:'remote-changed'});return{...state,recoveryOutcome:prior.pending?'applied':'checked'};}catch(e){if(!e.code)throw sheetsError({code:'recovery-diverged'});if(e.code!=='pending-operation')throw e;}
  if(!transport.recover||!transport.finishRecovery)throw sheetsError({code:'unavailable'});
  const response=await transport.recover({accountKey:prior.accountKey,profileId:prior.profileId,deviceId:prior.deviceId,spreadsheetId:prior.spreadsheetId,operationId:prior.pending.operationId});if(['accountKey','profileId','deviceId','spreadsheetId'].some(k=>response.binding[k]!==prior[k]))throw sheetsError({code:'authorization-required'});const current=parseGoogleSheets(response.data,response.binding),b=response.binding,p=b.pending,f=b.recovery;
  if(!p)return{...response,current,recoveryOutcome:'checked'};
  if(!f||f.operationId!==p.operationId||p.profileId!==b.profileId||p.deviceId!==b.deviceId)throw sheetsError({code:'recovery-journal-invalid'});
  const previous=structuredClone(current);for(const name of SHEET_NAMES){if(current.tables[name].sheetId!==f.newIds[name])throw sheetsError({code:'recovery-ambiguous'});previous.tables[name].sheetId=f.oldIds[name];}
  const hash=await fingerprint(previous),status=current.tables.Synchronizacja.rows.map(r=>rowObject('Synchronizacja',r)).find(r=>r.profileId===b.profileId);
  const applied=hash===p.targetHash&&status?.operationId===p.operationId,notApplied=hash===p.baseHash;
  if(!applied&&!notApplied)throw sheetsError({code:'recovery-diverged'});
  if(notApplied&&b.baseline&&b.baseline.stateHash!==p.baseHash)throw sheetsError({code:'recovery-diverged'});
  const inventory=applied?p.inventory:b.baseline?.inventory;
  const receipt=inventory?{schemaVersion:1,spreadsheetId:b.spreadsheetId,profileId:b.profileId,deviceId:b.deviceId,stateHash:await fingerprint(current),inventory}:null;
  const binding=await transport.finishRecovery({ticket:response.ticket,previousProof:canonical(previous),currentProof:canonical(current),receipt});
  if(binding.accountKey!==b.accountKey||binding.spreadsheetId!==b.spreadsheetId||binding.pending||binding.recovery||binding.hasPendingOperation)throw sheetsError({code:'recovery-ambiguous'});
  syncCenter.completed('export',{outcome:applied?'saved':'checked',count:null});return{binding,current,recoveryOutcome:applied?'applied':'not-applied'};
 }
 async function prepare(range,{deletionDigest=null,impactDigest=null,provenLostKeys=[],observation=null}={}){
  const fullExport=await readFull({}),state=observation??await recover(),b=state.binding;
  const plan=await prepareSheetsPlan({fullExport,current:state.current,baseline:b.baseline,profileId:b.profileId,deviceId:b.deviceId,range,initialize:b.baseline===null,confirmDeletionDigest:deletionDigest,confirmImpactDigest:impactDigest,provenLostKeys});
  const batch=plan.blockers.length?null:await prepareSheetsBatchUpdate(plan,state.current);if(plan.noop&&!plan.blockers.length&&[...plan.inventory,...(b.baseline?.inventory??[])].every(r=>r.date>=range.from&&r.date<=range.to))acknowledgeUserMutations(readIntents().operations.filter(o=>o.identity===null||o.identity===[b.accountKey,b.profileId,b.spreadsheetId].join('|')).map(o=>o.operationId),{manual:true});return {plan,current:state.current,binding:b,batch};
 }
 async function send(preview,{automatic=false}={}){
  const {plan,binding}=preview;const identity=[binding.accountKey,binding.profileId,binding.spreadsheetId].join('|'),intentState=operationSnapshot(identity),intentIds=preview.intentIds??readIntents().operations.filter(o=>o.identity===identity||o.identity===null).map(o=>o.operationId);
  if(plan.blockers.length||plan.noop)fail('plan nie wymaga lub nie dopuszcza zapisu.');
  const full=await readFull({}),source=mapSheetExport(full,{profileId:plan.profileId});if(await fingerprint({profileId:plan.profileId,rows:source.rows})!==plan.sourceHash)throw Object.assign(new Error('Dane lokalne zmieniły się po podglądzie.'),{code:'source-changed'});
  const state=await observed(),b=state.binding;if(b.pending)throw sheetsError({code:'pending-operation'});
  if(b.accountKey!==binding.accountKey||b.spreadsheetId!==binding.spreadsheetId||b.profileId!==plan.profileId||b.deviceId!==plan.deviceId)fail('zmieniono konto lub instalację.');
  const prepared=await prepareSheetsBatchUpdate(plan,state.current);
  if(prepared.alreadyApplied){if(b.baseline?.stateHash===plan.targetHash)return {saved:true,binding:b};throw sheetsError({code:'pending-operation'});}
  const latest=mapSheetExport(await readFull({}),{profileId:plan.profileId});if(await fingerprint({profileId:plan.profileId,rows:latest.rows})!==plan.sourceHash)throw Object.assign(new Error('Dane lokalne zmieniły się podczas odczytu arkusza.'),{code:'source-changed'});
  const journal={schemaVersion:1,operationId:plan.operationId,targetHash:plan.targetHash,baseHash:plan.baseHash,profileId:plan.profileId,deviceId:plan.deviceId,range:plan.range,inventory:plan.inventory,...(automatic&&preview.intentProof?.length?{authorizedDeletes:preview.intentProof}: {})};
  syncCenter.guard('export');const result=await transport.write({ticket:state.ticket,body:prepared.body,journal,automatic});if(result.cancelled)return {cancelled:true};
  const after=await observed();if(after.binding.accountKey!==b.accountKey)fail('zmieniono konto.');
  const receipt=await acknowledgeSheetsPlan(plan,after.current);await transport.confirm(after.ticket,receipt);const confirmed=await transport.binding();syncCenter.completed('export',{outcome:'saved',count:Object.values(plan.changes).reduce((n,c)=>n+c.added.length+c.updated.length+c.deleted.length,0)});if([...plan.inventory,...(binding.baseline?.inventory??[])].every(r=>r.date>=plan.range.from&&r.date<=plan.range.to))acknowledgeUserMutations(intentIds,{manual:!automatic});return {saved:true,binding:confirmed};
 }
 async function automatic({identity,knownSourceHash=null,seenSources=[],verifyRemote=false}={}){
  const b=await transport.binding();
  if(!b.initialized||!b.baseline||!b.automationEnabled||[b.accountKey,b.profileId,b.spreadsheetId].join('|')!==identity)throw Object.assign(new Error('Połącz właściwe konto i zweryfikuj punkt odniesienia.'),{code:'authorization-required'});
  const mapped=mapSheetExport(await readFull({}),{profileId:b.profileId}),sourceHash=await fingerprint({profileId:b.profileId,rows:mapped.rows});
  const intents=operationSnapshot(identity);if(intents.hold||intents.operations.some(o=>o.phase!=='committed'))throw Object.assign(new Error('Niepewna operacja lub przywrócenie danych wymaga weryfikacji.'),{code:'confirmation-required'});
  if(!verifyRemote&&sourceHash===knownSourceHash&&!b.pending&&!b.hasPendingOperation&&!intents.operations.length)return {sourceHash,binding:b,noop:true,checked:false};
  const observation=await recover();if([observation.binding.accountKey,observation.binding.profileId,observation.binding.spreadsheetId].join('|')!==identity)throw sheetsError({code:'authorization-required'});
  const dates=[...Object.values(mapped.rows).flatMap(rows=>rows.map(r=>r[3])),...Object.entries(observation.current.tables).filter(([n])=>n!=='Synchronizacja').flatMap(([,t])=>t.rows.map(r=>r[3])),...b.baseline.inventory.map(r=>r.date)].filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if(!dates.length)throw Object.assign(new Error('Pusty snapshot wymaga weryfikacji ręcznej.'),{code:'confirmation-required'});
  const range={from:dates[0],to:dates.at(-1)};let p=await prepare(range,{observation});
  const coverage=await proveUserChanges(p.current,p.plan.nextState,{identity,profileId:b.profileId});
  const deletes=Object.values(p.plan.changes).flatMap(c=>c.deleted),proved=new Set(coverage.proof.map(r=>r.key));
  if(p.plan.deletionDigest&&deletes.every(key=>proved.has(key))&&!coverage.blocked)p=await prepare(range,{observation,deletionDigest:p.plan.deletionDigest,provenLostKeys:coverage.primaryKeys});
  if(sourceHash!==knownSourceHash&&seenSources.includes(sourceHash)&&!coverage.fullyCovered)throw Object.assign(new Error('Wykryto powrót do wcześniejszego snapshotu bez pełnego rejestru intencji.'),{code:'rollback'});
  if(p.plan.sourceHash!==sourceHash)throw Object.assign(new Error('Dane lokalne zmieniły się podczas ustalania zakresu.'),{code:'source-changed'});
  if(p.plan.blockers.length||p.plan.deletionDigest&&!deletes.every(key=>proved.has(key))||p.plan.impactDigest)throw Object.assign(new Error(p.plan.blockers.join(' ')||'Zmiany wymagają potwierdzenia ręcznego.'),{code:'confirmation-required'});
  p.intentProof=coverage.proof;p.intentIds=coverage.operationIds;
  const result=p.plan.noop?{binding:p.binding,noop:true}:await send(p,{automatic:true});
  if(result.cancelled)throw Object.assign(new Error('Anulowano synchronizację.'),{code:'confirmation-required'});
  if(p.plan.noop)acknowledgeUserMutations(coverage.operationIds);
  return {...result,sourceHash:p.plan.sourceHash,checked:true};
 }
 return {binding:()=>transport.binding(),prepareAll:exclusive(async()=>{const b=await transport.binding(),mapped=mapSheetExport(await readFull({}),{profileId:b.profileId});const dates=[...Object.values(mapped.rows).flatMap(rows=>rows.map(r=>r[3])),...(b.baseline?.inventory??[]).map(r=>r.date)].filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();if(!dates.length)throw Object.assign(new Error('Brak danych do synchronizacji.'),{code:'confirmation-required'});return prepare({from:dates[0],to:dates.at(-1)});}),setAutomation:async enabled=>{if(!enabled)return transport.setAutomation(false);return exclusive(async()=>{const state=await recover();if(!state.binding.baseline||await fingerprint(state.current)!==state.binding.baseline.stateHash)throw sheetsError({code:'remote-changed'});return transport.setAutomation(true,state.ticket);})();},create:exclusive(()=>transport.create()),prepare:exclusive(prepare),send:exclusive(send),check:exclusive(recover),recover:exclusive(recoverSynchronization),automatic:exclusive(automatic)};
}
