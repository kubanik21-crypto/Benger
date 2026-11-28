import {canonicalImport} from './recipe-import-format.js';
/** Conservative: one complete block transaction, no automatic conflict choices or withdrawals. */
export function assessTrainingAutoImport(preview,{today,zoneMismatch=false,priorBlock=null,packet=null}={}){
 const reject=reason=>({allowed:false,reason});
 if(zoneMismatch)return reject('Strefa czasowa wymaga potwierdzenia.');
 for(const c of preview.changes){if(!['add','update','identical'].includes(c.type))return reject('Lokalne zmiany, konflikty lub wycofania wymagają podglądu.');if(c.type!=='identical'&&(!c.date||c.date<=today||c.previousDate!==null&&c.previousDate!==undefined&&c.previousDate<=today))return reject('Zmiana dzisiejszej lub historycznej jednostki wymaga potwierdzenia.');}
 if(priorBlock&&packet&&canonicalImport({...priorBlock,version:null})!==canonicalImport({...packet.block,version:null})&&preview.changes.some(c=>c.date<=today||c.previousDate&&c.previousDate<=today))return reject('Zmiana opisu lub celów bloku obejmującego dzisiejsze albo wcześniejsze jednostki wymaga potwierdzenia.');
 return{allowed:true,reason:null};
}
