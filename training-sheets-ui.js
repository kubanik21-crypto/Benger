import {syncCenter} from './sync-center-runtime.js';
import {isAndroidNative} from './native-platform.js';
import {createTrainingSheets} from './training-sheets.js';
import {createTrainingSheetsAuto} from './training-sheets-auto.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const messages={empty:'Brak opublikowanych planów READY.',unlinked:'Niepołączony',linked:'Połączony',authorization:'Połącz konto Google w Ustawieniach.',checking:'Sprawdzanie aktualizacji…',current:'Plan aktualny',available:'Dostępna aktualizacja',confirmation:'Zmiany wymagają potwierdzenia',offline:'Brak internetu. Lokalne plany są dostępne.','publication-error':'Błąd publikacji',error:'Nie potwierdzono odczytu źródła.'};
export function createTrainingSheetsUI({repository,review,native=isAndroidNative(),transport,autoOptions={}}={}){
 if(!native)return null;
 const root=node('section');root.id='training-sheets-source';root.append(node('h3','Plany z Google Sheets'));
 const status=node('p'),last=node('p'),notice=node('div');status.id='training-sheets-status';status.setAttribute('role','status');last.id='training-sheets-last-check';
 const button=(text,id)=>{const b=node('button',text);b.type='button';b.className='button-secondary';b.id=id;return b;};
 const check=button('Sprawdź aktualizacje','training-sheets-check');root.append(status,last,check,notice);
 const advanced=node('details');advanced.id='training-sheets-advanced';advanced.append(node('summary','Ustawienia zaawansowane'));
 const source=node('p'),pick=button('Połącz z Google Sheets','training-sheets-pick'),unlink=button('Odłącz źródło','training-sheets-unlink');
 const toggle=node('input');toggle.type='checkbox';toggle.id='training-sheets-auto';const label=node('label');label.append(toggle,document.createTextNode(' Automatycznie sprawdzaj i importuj bezpieczne przyszłe plany'));
 const autoState=node('p');autoState.id='training-sheets-auto-details';const localActions=node('div');localActions.id='training-sheets-local-actions';
 const technical=node('details');technical.append(node('summary','Szczegóły techniczne'),node('p','BENGER_TRAINING_PLANS · training-plan v1 · drive.file. Sprawdzanie co 30 minut przy aktywnej aplikacji. Dzisiejsze jednostki, wycofania i konflikty wymagają podglądu. Brak działania po zamknięciu aplikacji.'),node('small','Backup v10 zawiera plany. Benger 1.0.24 nie odczytuje v10.'));
 advanced.append(source,pick,unlink,label,autoState,localActions,technical);root.append(advanced);let acting=false,auto=null;
 function render(s){
  const a=auto?.snapshot();syncCenter.update('training',{state:s,auto:a??{},verified:s.verified===true});status.textContent=messages[s.status]??messages.error;last.textContent=`Ostatnie sprawdzenie: ${s.lastCheck?new Date(s.lastCheck).toLocaleString('pl-PL'):'brak'}.`;source.textContent=s.binding?.linked?s.binding.name:'Osobne źródło: Benger – Training Plans';
  pick.textContent=s.binding?.linked?'Zmień źródło':'Połącz z Google Sheets';for(const b of[pick,check,unlink])b.disabled=acting||s.busy||s.reviewing;check.disabled||=!s.binding?.linked;unlink.hidden=!s.binding?.linked;
  toggle.checked=!!a?.enabled;toggle.disabled=!!s.reviewing||acting&&!a?.enabled;autoState.textContent=a?.message??(a?.enabled?(a.waitingAuth?'Automatyzacja czeka na konto Google.':a.error?'Oczekiwanie na kontrolowaną ponowną próbę.':'Automatyzacja włączona — tylko podczas korzystania z aplikacji.'):'Automatyzacja wyłączona. Import ręczny pozostaje dostępny.');
  notice.replaceChildren();for(const message of s.issues)notice.append(node('p',message));
  for(const p of s.packages.filter(p=>p.changed||p.conflicts||p.requiresConfirmation)){const row=node('div'),b=button('Podgląd zmian','');b.dataset.trainingSourceReview=p.packageId;b.disabled=acting||s.busy||s.reviewing;b.onclick=()=>void act(()=>service.open(p.packageId));row.append(node('p',`${p.name} · v${p.version}`));if(p.autoReason)row.append(node('small',p.autoReason));row.append(b);notice.append(row);}
 }
 const service=createTrainingSheets({repository,review,transport,onChange:render});auto=createTrainingSheetsAuto({service,...autoOptions,onChange:()=>render(service.snapshot())});
 async function act(fn){if(acting)return;acting=true;render(service.snapshot());let error=null;try{await fn();}catch(e){error=e.message;}finally{acting=false;render(service.snapshot());if(error)status.textContent=error;}}
 pick.onclick=()=>void act(async()=>{auto.pause();try{const result=await service.bind();if(!result.cancelled)await auto.setEnabled(false);}finally{auto.resume();}});unlink.onclick=()=>void act(async()=>{await auto.setEnabled(false);await service.unlink();});check.onclick=()=>void act(()=>auto.manualCheck());
 toggle.onchange=()=>{if(!toggle.checked){void auto.setEnabled(false).then(()=>render(service.snapshot()));}else void act(()=>auto.setEnabled(true));};
 syncCenter.register('training',{check:()=>auto.manualCheck(),setAuto:v=>auto.setEnabled(v),element:root,review:id=>service.open(id)});void auto.start();render(service.snapshot());return{mount:(parent,{localActions:buttons=[]}={})=>{localActions.replaceChildren(...buttons);(document.getElementById('sync-card-training-controls')??parent).append(root);},service,auto};
}
