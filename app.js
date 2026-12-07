import {initSyncCenterUI} from './sync-center-ui.js';
import {initGoogleConnectionUI} from './google-connection-ui.js';
import {initViewportDiagnostics} from './viewport-diagnostics.js';
import {initDailyShell} from './daily-shell.js';
import {beginUserMutation,settleUserMutation} from './sync-intents.js';
import {rememberDiaryOrigins} from './diary-origins.js';
import {initMoreShell} from './more-shell.js';
import {initMealPlanUi} from './meal-plan-ui.js';
import {initSyncExportUi} from './sync-export-ui.js';
import {initWidget} from './widget-ui.js';
import {initManualMeal} from './manual-meal-ui.js';
import {initTrainingReminders} from './training-reminders-ui.js';
import {initNativePlatform} from './native-platform.js';
import {initProductPolish} from './product-polish-ui.js';
import {initTraining} from './training-ui.js';
import {initDashboard} from './dashboard-ui.js';
import {initProgress} from './progress-ui.js';
import { validDiaryEntry,copyDiaryEntry } from './diary-entry.js';
import {parseDiaryAmount,resizeDiaryEntry} from './diary-quantity.js';
import {createRecipeRepository} from './recipe-repository.js';
import {initRecipeDiary} from './recipe-diary-ui.js';
import {openConsumedIngredientEditor} from './recipe-execution-ui.js';
import {storageErrorMessage,initStorageHealth} from './storage-health.js';
import { initNavigation, navigate } from './navigation.js';
import { initRecipes } from './recipe-ui.js';
import { renderDiaryHistory } from './diary-history.js';
import { validPortionSnapshot, copyPortionSnapshot } from './portion-model.js';
import { initPortionSettings } from './portion-settings-ui.js';
import { recoverPendingImport } from './backup.js';
import { initBackupUi } from './backup-ui.js';
import { initPwa } from './pwa.js';
import { calculatePortion, sumNutrition } from './nutrition.js';
import { MEAL_LABELS } from './meal-understanding.js';
import { initVoiceEntry } from './voice-entry.js';
import { createProductRepository } from './product-repository.js';
import { initProductSearch } from './product-search-ui.js';
import { NUTRITION_STORAGE_KEY } from './app-storage.js';

await initNativePlatform();
await recoverPendingImport();
initGoogleConnectionUI();
const polish=await initProductPolish();
initNavigation({startRoute:polish.settings.startRoute});
const progressUI=initProgress();
const dashboardUI=initDashboard();
const trainingUI=initTraining();

const $ = id => document.getElementById(id);
const NUTRIENT_LABELS = { kcal: 'Energia', protein: 'Białko', fat: 'Tłuszcz', carbs: 'Węglowodany' };
const nutritionStorageKey = NUTRITION_STORAGE_KEY;
const formatter = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });
const amountFormatter = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 20 });
const dateInput = $('date');
let selectedProduct = null;
let manualBuilder;
const amountInput = $('amount');
const mealSelect = $('nutrition-meal');
const addButton = $('add-nutrition');
let nutritionEntries = [];
const expandedMeals = new Map();
let nutritionStorageOK = true;
let voiceEntry;
const diarySideEffects=new Set();
function sideEffect(promise){diarySideEffects.add(promise);void promise.finally(()=>diarySideEffects.delete(promise));}

function populateSelect(select, choices) {
  for (const [value, label] of choices) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
}

function fieldError(message, fieldId) {
  const error = new Error(message);
  error.fieldId = fieldId;
  return error;
}

function clearFieldError(fieldId) {
  $(fieldId).setAttribute('aria-invalid', 'false');
  $(`${fieldId}-error`).textContent = '';
}

function showError(error, focus = false) {
  if (error.fieldId) {
    $(error.fieldId).setAttribute('aria-invalid', 'true');
    $(`${error.fieldId}-error`).textContent = error.message;
    if (focus) {navigate(['date','nutrition-meal'].includes(error.fieldId)?'dziennik':'produkty');$(error.fieldId).focus();}
  } else {
    $('calculator-message').textContent = error.message;
  }
}

function readPortionInput() {
  if(manualBuilder?.active)return manualBuilder.read();
  const product = selectedProduct;
  if (!product) throw fieldError('Wybierz produkt.', 'product');
  const rawAmount = amountInput.value.trim();
  if (rawAmount === '') throw fieldError('Podaj ilość produktu.', 'amount');
  if (!/^-?\d+(?:[.,]\d+)?$/.test(rawAmount)) {
    throw fieldError('Wpisz liczbę, np. 50 lub 50,5.', 'amount');
  }
  const amount = Number(rawAmount.replace(',', '.'));
  try {
    return { product, amount, nutrition: calculatePortion(product, amount) };
  } catch (error) {
    throw fieldError(error.message, 'amount');
  }
}

function writeNutritionFields(prefix, nutrition) {
  for (const nutrient of Object.keys(NUTRIENT_LABELS)) {
    $(`${prefix}-${nutrient}`).textContent = formatter.format(nutrition[nutrient]);
  }
}

function updatePortionPreview(showEmptyError = false) {
  $('portion-preview').hidden = true;
  for (const nutrient of Object.keys(NUTRIENT_LABELS)) $(`portion-${nutrient}`).textContent = '';
  clearFieldError('product');
  clearFieldError('amount');
  $('calculator-message').textContent = '';
  $('amount-unit').textContent = manualBuilder?.active?manualBuilder.product?.unit??'':selectedProduct?.unit??'';
  try {
    const { nutrition } = readPortionInput();
    writeNutritionFields('portion', nutrition);
    $('portion-preview').hidden = false;
  } catch (error) {
    if (amountInput.value.trim() !== '' || showEmptyError) showError(error);
  }
}

function isValidDiaryDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readDiaryDate() {
  if (!isValidDiaryDate(dateInput.value)) throw fieldError('Wybierz prawidłową datę dziennika.', 'date');
  return dateInput.value;
}

const isValidNutritionEntry=validDiaryEntry;

function loadNutritionEntries() {
  try {
    const raw = localStorage.getItem(nutritionStorageKey);
    const saved = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(saved) || !saved.every(isValidNutritionEntry)
        || new Set(saved.map(entry => entry.id)).size !== saved.length) {
      throw new Error('Nieprawidłowy format wpisów.');
    }
    nutritionEntries = saved;
    nutritionStorageOK = true;
    addButton.disabled = false;
    updateProposalButton();
    $('nutrition-storage-message').textContent = '';
    return true;
  } catch {
    nutritionStorageOK = false;
    addButton.disabled = true;
    updateProposalButton();
    $('nutrition-storage-message').textContent = 'Nie można odczytać dziennika. Zapis jest zablokowany, aby chronić dane. Nie zostały usunięte ani nadpisane. Sprawdź ustawienia pamięci przeglądarki. Notatki tekstowe są przechowywane oddzielnie.';
    return false;
  }
}

function updateNutritionEntries(change) {
  // Odczyt aktualnej listy jest potrzebny także przy usuwaniu z nieaktualnej karty.
  // localStorage nie zapewnia transakcji między kartami: równoczesny zapis może się ścigać.
  if (!loadNutritionEntries()) {
    renderNutritionEntries();
    return false;
  }
  const next = change(nutritionEntries);let intent=null;
  try {
    intent=beginUserMutation('food',nutritionEntries,next);
    rememberDiaryOrigins(nutritionEntries);
    localStorage.setItem(nutritionStorageKey, JSON.stringify(next));
  } catch (failure) {
    settleUserMutation(intent,false);
    renderNutritionEntries();
    $('nutrition-storage-message').textContent = storageErrorMessage(failure);
    return false;
  }
  settleUserMutation(intent,true);
  nutritionEntries = next;
  window.dispatchEvent(new Event('benger:diary'));
  window.dispatchEvent(new Event('benger:nutrition-changed'));
  renderNutritionEntries();
  return true;
}

function renderDaySummary(selectedEntries) {
  $('summary-error').textContent = '';
  try {
    const total = sumNutrition(selectedEntries.map(entry => entry.nutrition));
    writeNutritionFields('total', total);
    $('day-summary').hidden = false;
  } catch {
    $('day-summary').hidden = true;
    $('summary-error').textContent = 'Wartości są zbyt duże, aby obliczyć podsumowanie. Sprawdź ilości i usuń nieprawidłowy wpis.';
  }
}

function createPortionArticle(entry) {
  const article = document.createElement('article');
  article.className = 'food-entry';
  const name = document.createElement('h4');
  name.textContent = (entry.recipeName??entry.productName);
  const amount = document.createElement('p');
  amount.className = 'entry-amount';
  amount.textContent = `${entry.displayPortion?.label ? entry.displayPortion.label+' · ' : ''}${entry.portionConversion?.estimated?'ok. ':''}${amountFormatter.format(entry.amount)} ${entry.unit==='serving'?'porcji':entry.unit}${entry.portionConversion?.estimated?' · typowa wartość':''}`;
  const values = document.createElement('p');
  values.className = 'entry-nutrition';
  values.textContent = `${formatter.format(entry.nutrition.kcal)} kcal · Białko: ${formatter.format(entry.nutrition.protein)} g · Tłuszcz: ${formatter.format(entry.nutrition.fat)} g · Węglowodany: ${formatter.format(entry.nutrition.carbs)} g`;
  article.append(name, amount, values);
  if (entry.kind==='RECIPE'||entry.brand || entry.source) {
    const provenance = document.createElement('p');
    provenance.className = 'entry-source';
    provenance.textContent = entry.kind==='RECIPE'?`Twój przepis · v${entry.recipeVersion}${entry.mealSnapshot?.variantName?' · '+entry.mealSnapshot.variantName:''}`:[entry.brand, entry.source === 'openfoodfacts' ? 'Open Food Facts' : entry.source === 'benger' ? 'Archiwalny produkt' : entry.source].filter(Boolean).join(' · ');
    article.append(provenance);
  }
  if(entry.kind==='RECIPE'&&entry.mealSnapshot){const detail=document.createElement('details'),heading=document.createElement('summary');heading.textContent='Rzeczywista porcja i składniki';detail.append(heading);for(const i of entry.mealSnapshot.ingredients){const line=document.createElement('p');line.textContent=`${i.productName??i.query}: ${formatter.format(i.amount)} ${i.unit}`;detail.append(line);}article.append(detail);}
  return article;
}

function createNutritionArticle(entry) {
  const article = createPortionArticle(entry);
  article.dataset.entryId = entry.id;
  if(entry.kind==='RECIPE'){
    const detail=[...article.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Rzeczywista porcja i składniki');
    if(entry.mealSnapshot){const editIngredients=document.createElement('button');editIngredients.type='button';editIngredients.className='button-secondary edit-ingredients';editIngredients.textContent='Edytuj składniki';editIngredients.onclick=()=>openConsumedIngredientEditor({entry,repository:productRepository,onSave:(original,next)=>{const saved=updateNutritionEntries(current=>{const latest=current.find(r=>r.id===original.id);if(!latest)throw Error('Wpis został usunięty. Zamknij edycję.');if(JSON.stringify(copyDiaryEntry(latest))!==JSON.stringify(original))throw Error('Wpis zmieniono w innej karcie. Otwórz edycję ponownie.');return current.map(r=>r.id===original.id?next:r);});if(!saved)throw Error($('nutrition-storage-message').textContent||'Nie zapisano zmiany.');$('diary-message').textContent='Zmieniono składniki spożytego posiłku.';}});detail.append(editIngredients);}
    else{const legacy=document.createElement('p');legacy.className='fine';legacy.textContent='Brak archiwalnego składu. Możesz zmienić ilość całej porcji; nie odtwarzamy składników z aktualnego przepisu.';article.append(legacy);}
  }

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'button-secondary remove-entry';
  remove.textContent = 'Usuń';
  remove.setAttribute('aria-label', `Usuń ${(entry.recipeName??entry.productName)}, ${amountFormatter.format(entry.amount)} ${entry.unit}, ${MEAL_LABELS[entry.meal]}`);
  remove.addEventListener('click', () => removeNutritionEntry(entry.id));
  const edit=document.createElement('button');
  edit.type='button';edit.className='button-secondary edit-entry';edit.textContent='Zmień ilość';
  edit.setAttribute('aria-label',`Zmień ilość: ${entry.recipeName??entry.productName}`);
  edit.onclick=()=>openEntryEditor(entry);
  const actions=document.createElement('div');actions.className='entry-actions';actions.append(edit,remove);
  article.append(actions);
  return article;
}

let entryEditor;let editorScroll=0;
function openEntryEditor(entry) {
  editorScroll=window.scrollY;
  if(!entryEditor)entryEditor=createEntryEditor();
  entryEditor.open(entry);
}

function createEntryEditor() {
  const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
  const dialog=el('dialog');dialog.id='diary-edit-dialog';dialog.className='diary-edit-dialog';
  dialog.setAttribute('aria-labelledby','diary-edit-title');
  const title=el('h2','Zmień ilość');title.id='diary-edit-title';
  const name=el('p'),info=el('p','Zmieniasz ten wpis, bez dodawania kolejnej pozycji. Wartości zostaną przeliczone z danych zapisanych we wpisie.');
  info.className='fine';
  const form=el('form'),label=el('label'),input=el('input');
  label.htmlFor=input.id='diary-edit-amount';input.type='text';input.inputMode='decimal';input.maxLength=32;
  const preview=el('p');preview.id='diary-edit-preview';preview.setAttribute('aria-live','polite');
  const error=el('p');error.id='diary-edit-error';error.className='field-error';error.setAttribute('role','alert');
  input.setAttribute('aria-describedby','diary-edit-error diary-edit-preview');
  const actions=el('div');actions.className='entry-actions';
  const save=el('button','Zapisz zmianę');save.type='submit';save.className='button-primary';save.id='diary-edit-save';
  const cancel=el('button','Anuluj');cancel.type='button';cancel.className='button-secondary';cancel.id='diary-edit-cancel';cancel.onclick=()=>finish();
  actions.append(save,cancel);form.append(label,input,preview,error,actions);dialog.append(title,name,info,form);document.body.append(dialog);
  let original=null,restoreId=null;
  const finish=()=>{restoreId=original?.id;original=null;dialog.close();};
  const updatePreview=()=>{
    error.textContent='';input.setAttribute('aria-invalid','false');preview.textContent='';
    try{
      const next=resizeDiaryEntry(original,parseDiaryAmount(input.value));
      preview.textContent=`${formatter.format(next.nutrition.kcal)} kcal · B ${formatter.format(next.nutrition.protein)} g · T ${formatter.format(next.nutrition.fat)} g · W ${formatter.format(next.nutrition.carbs)} g`;
      save.disabled=false;return next;
    }catch(failure){error.textContent=failure.message;input.setAttribute('aria-invalid','true');save.disabled=true;return null;}
  };
  input.oninput=updatePreview;
  form.onsubmit=event=>{
    event.preventDefault();if(!original)return;
    const next=updatePreview();if(!next)return;
    try{
      const saved=updateNutritionEntries(current=>{
        const latest=current.find(row=>row.id===original.id);
        if(!latest)throw new Error('Wpis został usunięty w innej karcie. Zamknij edycję.');
        if(JSON.stringify(copyDiaryEntry(latest))!==JSON.stringify(original))throw new Error('Wpis zmieniono w innej karcie. Zamknij edycję i otwórz go ponownie.');
        return current.map(row=>row.id===original.id?next:row);
      });
      if(!saved){error.textContent=$('nutrition-storage-message').textContent||'Nie udało się zapisać zmiany.';return;}
      $('diary-message').textContent=`Zmieniono ilość: ${original.recipeName??original.productName}, ${amountFormatter.format(next.amount)} ${next.unit==='serving'?'porcji':next.unit}.`;
      finish();
    }catch(failure){error.textContent=failure.message;}
  };
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    const id=restoreId??original?.id;original=null;restoreId=null;
    const article=[...document.querySelectorAll('#nutrition-entries article')].find(node=>node.dataset.entryId===id);
    const visible=[...document.querySelectorAll('#meal-plan-day [data-entry-id]')].find(n=>n.dataset.entryId===id);(visible?.querySelector('.edit-entry')??article?.querySelector('.edit-entry')??$('nutrition-title')).focus({preventScroll:true});window.scrollTo(0,editorScroll);
  });
  window.addEventListener('benger:route',()=>{if(dialog.open)finish();});
  return {open(entry){original=copyDiaryEntry(entry);name.textContent=original.recipeName??original.productName;label.textContent=`Ilość (${original.unit==='serving'?'porcje':original.unit})`;input.value=String(original.amount).replace('.',',');updatePreview();dialog.showModal();input.focus();input.select();}};
}

function renderNutritionEntries() {
  renderDiaryHistory(nutritionStorageOK?nutritionEntries:[],date=>{dateInput.value=date;dateInput.dispatchEvent(new Event('change'));navigate('dziennik');});
  if($('manual-date'))$('manual-date').textContent=`Dzień zapisu: ${dateInput.value}`;
  const box = $('nutrition-entries');
  for(const group of box.querySelectorAll('details.meal-group'))expandedMeals.set(`${group.dataset.date}:${group.dataset.meal}`,group.open);
  box.replaceChildren();
  $('day-summary').hidden = true;
  $('summary-error').textContent = '';
  if (!nutritionStorageOK) return;
  if (!isValidDiaryDate(dateInput.value)) {
    box.textContent = 'Wybierz datę, aby zobaczyć dziennik.';
    return;
  }
  const selectedEntries = nutritionEntries.filter(entry => entry.date === dateInput.value);
  renderDaySummary(selectedEntries);
  if (selectedEntries.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Nie masz jeszcze wpisów na ten dzień.';
    const add=document.createElement('a');add.href='#/produkty';add.textContent='Dodaj produkt';empty.append(document.createElement('br'),add);box.append(empty);
  }
  for (const [meal, label] of Object.entries(MEAL_LABELS)) {
    const items = selectedEntries.filter(entry => entry.meal === meal);
    if (items.length === 0) continue;
    const group = document.createElement('details');
    group.className = 'meal-group';
    group.dataset.meal = meal;
    group.dataset.date = dateInput.value;
    group.open = expandedMeals.get(`${dateInput.value}:${meal}`)??false;
    const summary=document.createElement('summary');
    const summaryContent=document.createElement('span');summaryContent.className='meal-heading';
    const heading = document.createElement('h3');
    heading.textContent = `${label} (${items.length})`;
    const total=document.createElement('span');total.className='meal-total';
    try{total.textContent=`${formatter.format(sumNutrition(items.map(item=>item.nutrition)).kcal)} kcal`;}catch{total.textContent='Sprawdź wartości';}
    summaryContent.append(heading,total);summary.append(summaryContent);
    group.append(summary, ...items.map(createNutritionArticle));
    box.append(group);
  }
}

function createEntryId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues !== 'function') {
    throw new Error('Ta przeglądarka nie obsługuje bezpiecznego tworzenia identyfikatorów. Spróbuj w aktualnej przeglądarce.');
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function appendNutritionPortions(portions, meal, date) {
  if (!isValidDiaryDate(date)) throw fieldError('Wybierz prawidłową datę dziennika.', 'date');
  if (!portions.length || portions.some(portion => !Object.hasOwn(MEAL_LABELS, portion.meal ?? meal))) throw fieldError('Wybierz posiłek.', 'nutrition-meal');
  const createdAt = new Date().toISOString();
  // Cały zestaw przygotowujemy przed zapisem. Jeden błąd oznacza brak zapisu.
  const entries = portions.map(portion=>{if(portion.kind==='RECIPE')return copyDiaryEntry({...portion,sourceType:'recipe',id:createEntryId(),date,createdAt,meal:portion.meal??meal});const { product, amount, nutrition, meal: rowMeal, displayPortion, portionConversion }=portion;return ({
    id: createEntryId(), date, createdAt, meal: rowMeal ?? meal,
    productId: product.id, productName: product.name, brand: product.brand, source: product.source,
    sourceId: product.sourceId, barcode: product.barcode, amount, unit: product.unit,
    nutrition: { ...nutrition },
    ...copyPortionSnapshot({displayPortion,portionConversion,productId:product.id,amount,unit:product.unit}),
  });});
  if (!entries.every(isValidNutritionEntry) || new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error('Nie można przygotować poprawnych wpisów. Żadna pozycja nie została zapisana.');
  const saved = updateNutritionEntries(current => {
    if (entries.some(entry => current.some(previous => previous.id === entry.id))) throw new Error('Identyfikator wpisu już istnieje. Spróbuj ponownie.');
    return [...current, ...entries];
  });
  // Awaria cache nie cofa poprawnego zapisu dziennika ani nie powoduje ponownego dodania.
  if (saved) sideEffect(productSearch.recordUsed(portions.filter(p=>p.kind!=='RECIPE').map(portion => portion.product)).catch(() => {
    $('catalog-storage-message').textContent = 'Wpis zapisany. Nie udało się zaktualizować ostatnich produktów.';
  }));
  const recipeIds=portions.filter(p=>p.kind==='RECIPE').map(p=>p.recipeId);
  if(saved&&recipeIds.length)sideEffect(recipeRepository.recordUsed(recipeIds).catch(()=>{$('diary-message').textContent='Wpis zapisany. Nie udało się zaktualizować ostatnich przepisów.';}));
  return saved;
}

function addNutritionEntry(event) {
  event.preventDefault();
  if (!nutritionStorageOK) return;
  $('calculator-message').textContent = '';
  clearFieldError('date');
  $('manual-meal').value=mealSelect.value;
  clearFieldError('nutrition-meal');
  try {
    const date = readDiaryDate();
    const meal = mealSelect.value;
    if (!Object.hasOwn(MEAL_LABELS, meal)) throw fieldError('Wybierz posiłek.', 'nutrition-meal');
    const portion=readPortionInput(),{product,amount,nutrition}=portion;
    if(manualBuilder?.active){const wasEditing=manualBuilder.editing,before=new Set(nutritionEntries.map(e=>e.id));const saved=wasEditing?manualBuilder.edit(portion):appendNutritionPortions([portion],manualBuilder.meal(),manualBuilder.date());if(saved){sideEffect(manualBuilder.added(portion,nutritionEntries.filter(e=>!before.has(e.id))));productSearch.clear();selectedProduct=null;amountInput.value='';$('catalog-message').textContent='Zapisano. Wyszukaj kolejny produkt.';updatePortionPreview();$('product-search-form').tabIndex=-1;$('product-search-form').focus({preventScroll:true});}return;}
    if (appendNutritionPortions([portion], meal, date)) {
      amountInput.value = '';
      updatePortionPreview();
      $('calculator-message').textContent = `Dodano: ${product.name}, ${amountFormatter.format(amount)} ${product.unit} — ${MEAL_LABELS[meal]}.`;
      amountInput.focus();
    }
  } catch (error) {
    updatePortionPreview(true);
    showError(error, true);
  }
}

function updateProposalButton() {
  voiceEntry?.setStorageAvailable(nutritionStorageOK);
}

function removeNutritionEntry(id) {
  const entry = nutritionEntries.find(item => item.id === id);
  if(!entry||!confirm(`Usunąć wpis „${entry.recipeName??entry.productName}” z dziennika?`))return;
  if (updateNutritionEntries(current => current.filter(item => item.id !== id))) {
    $('diary-message').textContent = `Usunięto: ${entry?.recipeName ?? entry?.productName ?? 'produkt'}.`;
    const nextButton = $('nutrition-entries').querySelector('.meal-group[open] .edit-entry')??$('nutrition-entries').querySelector('summary');
    (nextButton ?? $('nutrition-title')).focus();
  }
}

const now = new Date();
dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
populateSelect(mealSelect, Object.entries(MEAL_LABELS));
populateSelect($('manual-meal'),Object.entries(MEAL_LABELS));
$('manual-meal').onchange=()=>{mealSelect.value=$('manual-meal').value;mealSelect.dispatchEvent(new Event('change'));};
$('recipe-add-selected').onclick=async()=>{try{const portion=readPortionInput();await recipesUI.addSelected(portion);$('recipe-selected-status').textContent='Dodano składnik do szkicu.';}catch(error){$('recipe-selected-status').textContent=error.message;}};
$('scan-shortcut').onclick=()=>$('scan-barcode').click();
window.addEventListener('benger:native-pause',()=>{if($('scanner-dialog').open)$('cancel-scanner').click();});
window.addEventListener('benger:route',event=>{if(event.detail.route!=='produkty'&&$('scanner-dialog').open)$('cancel-scanner').click();});
const productRepository = createProductRepository();
const recipeRepository=createRecipeRepository();
const recipeDiary=initRecipeDiary({repository:productRepository,recipes:recipeRepository,readDate:readDiaryDate,getMeal:()=>mealSelect.value,onSave:(portions,date)=>appendNutritionPortions(portions,null,date)});
const recipesUI=initRecipes({repository:productRepository,recipes:recipeRepository,onAddToDiary:recipeDiary.open});
initStorageHealth();
initPortionSettings(productRepository);
const productSearch = initProductSearch({ repository: productRepository, onSelect(product,parsed) {
  selectedProduct = product;
  if(manualBuilder?.active){void manualBuilder.select(product,parsed);return false;}
  updatePortionPreview();
} });
manualBuilder=initManualMeal({repository:productRepository,readDate:readDiaryDate,setDate:value=>{if(!isValidDiaryDate(value))throw new Error('Wybierz prawidłowy dzień.');dateInput.value=value;dateInput.dispatchEvent(new Event('change'));},getMeal:()=>mealSelect.value,setMeal:value=>{mealSelect.value=value;mealSelect.dispatchEvent(new Event('change'));},readEntries:()=>nutritionEntries,replaceEntry:(original,next)=>updateNutritionEntries(current=>{const latest=current.find(e=>e.id===original.id);if(!latest||JSON.stringify(latest)!==JSON.stringify(original))throw new Error('Wpis zmienił się w innej karcie. Otwórz go ponownie.');if(!validDiaryEntry(next))throw new Error('Nieprawidłowe wartości.');return current.map(e=>e.id===next.id?next:e);}),removeEntry:id=>updateNutritionEntries(current=>current.filter(e=>e.id!==id)),onRefresh:updatePortionPreview,onFinish:()=>{$('nutrition-title').focus();}});
voiceEntry = initVoiceEntry({ repository: productRepository, readDate: readDiaryDate, getMeal: () => mealSelect.value,
  onSave: (portions, date) => appendNutritionPortions(portions, null, date), onDateError: error => showError(error, true),recipes:recipeRepository });
amountInput.addEventListener('input', () => updatePortionPreview());
mealSelect.addEventListener('change', () => {
  $('manual-meal').value=mealSelect.value;
  clearFieldError('nutrition-meal');
  voiceEntry.invalidateContext();
});
$('nutrition-form').addEventListener('submit', addNutritionEntry);
dateInput.addEventListener('change', () => {
  voiceEntry.invalidateContext();
  clearFieldError('date');
  $('diary-message').textContent = '';
  if (!isValidDiaryDate(dateInput.value)) showError(fieldError('Wybierz prawidłową datę dziennika.', 'date'));
  renderNutritionEntries();
});
window.addEventListener('storage', event => {
  if (event.storageArea === localStorage && (event.key === nutritionStorageKey || event.key === null)) {
    loadNutritionEntries();
    renderNutritionEntries();
  }
});
updatePortionPreview();
loadNutritionEntries();
renderNutritionEntries();
void productSearch.seedRecent(nutritionEntries).catch(() => {});

let remindersUI;const remindersReady=initTrainingReminders().then(value=>{remindersUI=value;}).catch(()=>{const panel=document.getElementById('training-reminders');if(panel){const message=document.createElement('p');message.setAttribute('role','status');message.textContent='Nie udało się uruchomić przypomnień. Otwórz aplikację ponownie; Twoje dane pozostają zapisane.';panel.append(message);}});
const widgetReady=initWidget().catch(()=>null);
void initPwa();

const beforeDataRead=async()=>{await remindersReady;await remindersUI?.flush?.();await trainingUI.flush();await dashboardUI.flush();await progressUI.flush();await recipesUI.flush();await voiceEntry.flush();await Promise.all([...diarySideEffects]);await (await widgetReady)?.flush?.();};
initBackupUi({beforeRead:beforeDataRead});
initSyncExportUi({beforeRead:beforeDataRead});
initMealPlanUi({readEntries:()=>nutritionEntries,updateEntries:updateNutritionEntries,readDate:readDiaryDate,renderActual:createNutritionArticle,editEntry:openEntryEditor});

initMoreShell();
initSyncCenterUI();
initViewportDiagnostics();

initDailyShell({readEntries:()=>nutritionEntries,readDate:readDiaryDate});
