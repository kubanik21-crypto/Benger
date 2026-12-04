export const SYNC_LANES=['recipes','meal','training','export'];
const number=v=>Number.isSafeInteger(v)&&v>=0?v:null;
export function projectSyncCenter({auth=null,owners={},running=false,summary=[],online=true}={}){
 const cards=SYNC_LANES.map(id=>{const o=owners[id]??{},s=o.state??{},a=o.auto??{},binding=s.binding??o.binding;let local=o.local??{},verified=o.verified===true&&online&&!s.running&&!s.busy&&!s.reviewing,decisions=[],error=null;
 if(id==='recipes'){local={available:o.local?.available??s.lastImport>0,publications:s.publications??[]};if(verified)for(const p of s.packages??[])if(p.newCount||p.updates)decisions.push({id:p.packageId,label:p.label||'Przepisy do przejrzenia',kind:p.warningKinds?.includes('product-conflict')?'product-conflict':p.updates?'recipe-update':'recipe-review'});}
 if(id==='meal'){local={available:!!s.plans?.length,plans:(s.plans??[]).map(r=>({label:r.plan.label,from:r.plan.from,to:r.plan.to,version:r.plan.version,count:r.items.length}))};if(verified)for(const p of s.pending??[])decisions.push({id:p.publicationId,label:p.plan.label,kind:s.decisionReasons?.[p.publicationId]==='recipe-missing'?'missing-recipe':'meal-review'});}
 if(id==='training'&&verified)for(const p of s.packages??[])if(p.changed||p.requiresConfirmation||p.conflicts)decisions.push({id:p.packageId,label:p.name,kind:'training-review'});
 const queue=id==='export'?(o.auto??{}):null;
 if(id==='export'&&o.preview&&(!o.preview.plan.noop||o.preview.plan.blockers?.length))decisions.push({id:'export-preview',label:'Podgląd eksportu',kind:'export-review'});
 if(id==='export'&&(['confirmation','conflict','restore','storage'].includes(queue.status)||queue.paused||queue.hold)&&!decisions.length)decisions.push({id:'export-hold',label:'Eksport wymaga weryfikacji',kind:'export-review'});
 const failure=['authorization','permission','unlinked','error','publication-error','publication-warning','storage-error','offline'];if(o.error)error=o.error;else if(failure.includes(s.status))error=s.status;else if((s.issues??[]).length)error='publication';else if(id==='export'&&['authorization','offline','retry','conflict','storage','restore'].includes(queue.status))error=queue.status;
 const busy=!!(s.running||s.busy||s.reviewing||a.running||queue?.status==='syncing');
 const configured=id==='meal'?!!(owners.recipes?.state?.binding?.linked||o.configured):!!(binding?.linked||binding?.initialized);
 const pending=id==='export'?!!queue.dirty:false;
 const status=busy?'running':!online?'offline':error?'attention':decisions.length?'decision':!configured?'unlinked':!verified?'unknown':pending?'pending':'current';
 return{id,status,configured,verified,local,decisions,pending,error,busy,autoEnabled:id==='recipes'||id==='meal'?!!s.auto:!!a.enabled,lastCheck:number(o.lastCheck??s.lastCheck??a.lastCheck),lastImport:number(o.lastImport??s.lastImport),lastWrite:number(a.lastWrite||a.lastSuccess),counts:verified?{new:number(s.pendingNew),updates:number(s.pendingUpdates)}:null};
 });
 const authRequired=!!auth&&!auth.connected&&(auth.interactionRequired||cards.some(c=>c.configured||c.autoEnabled||c.pending));
 const attention=authRequired||cards.some(c=>c.error||c.decisions.length);
 const current=online&&!!auth?.connected&&cards.every(c=>c.configured&&c.verified&&c.status==='current');
 return{online,auth:auth?{connected:!!auth.connected,status:auth.status,interactionRequired:!!auth.interactionRequired}:null,cards,decisions:cards.flatMap(c=>c.decisions.map(d=>({...d,lane:c.id}))),running,summary,authRequired,status:!online?'offline':attention?'attention':running||cards.some(c=>c.busy)?'running':current?'current':'incomplete',text:!online?'Brak internetu. Dane lokalne i kolejki są zachowane.':attention?'Synchronizacja wymaga uwagi.':running||cards.some(c=>c.busy)?'Synchronizacja w toku…':current?'Wszystkie dane aktualne.':'Nie wszystkie źródła zostały zweryfikowane.'};
}
