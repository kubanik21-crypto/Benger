import {sumNutrition} from './nutrition.js';
let latest=null,watching=false;
const PAGE=50;
export function renderDiaryHistory(entries,onSelect){
 latest={entries,onSelect};
 if(!watching){watching=true;window.addEventListener('benger:route',e=>{if(e.detail.route==='historia'&&latest)renderDiaryHistory(latest.entries,latest.onSelect);});}
 if(document.documentElement.dataset.route!=='historia')return;
 const root=document.getElementById('diary-history');root.replaceChildren();const byDate=new Map();for(const e of entries){if(!byDate.has(e.date))byDate.set(e.date,[]);byDate.get(e.date).push(e);}const dates=[...byDate.keys()].sort().reverse(),n=new Intl.NumberFormat('pl-PL',{maximumFractionDigits:1});
 if(!dates.length){root.textContent='Historia pojawi się po dodaniu posiłku.';return;}
 let shown=0;const more=document.createElement('button');more.type='button';more.textContent='Pokaż wcześniejsze dni';
 function append(){more.remove();const fragment=document.createDocumentFragment(),end=Math.min(shown+PAGE,dates.length);for(;shown<end;shown++){const date=dates[shown],rows=byDate.get(date),button=document.createElement('button');button.type='button';button.className='history-day panel';try{const totals=sumNutrition(rows.map(e=>e.nutrition));button.textContent=`${date} · ${n.format(totals.kcal)} kcal · B ${n.format(totals.protein)} / T ${n.format(totals.fat)} / W ${n.format(totals.carbs)} g · pozycji: ${rows.length}`;}catch{button.textContent=`${date} · sprawdź wartości wpisów`;}button.onclick=()=>onSelect(date);fragment.append(button);}root.append(fragment);if(shown<dates.length)root.append(more);}
 more.onclick=append;append();
}
