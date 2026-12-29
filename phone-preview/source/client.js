import {storeLogos} from './uae-filters.js';
import {orangeIcons} from './orange-icons.js';
import {recipeNeedsCorrection,currentRecipeRevision} from './recipe-corrections.js';
import {recipeOnHold,planHasHeldRecipe} from './recipe-hold.js';
import {loadCalorieTracker} from './lazy-calories.js';
import {ingredientPicture} from './ingredient-pictures.js';
import {publicImage} from './catalogue-schema.js';
import {illustratedPhotoIds} from './illustrated-photo-ids.js';
import {recipeLabel} from './recipe-labels.js';
import {carryoverRows,confirmLeftovers} from './meal-carryover.js';
import {mountGoogleSignIn} from './google-signin.js';
import {createOnboardingMotion} from './onboarding-motion.js';
import {savingsComparison} from './savings.js';
const settingsToolsUrl='/settings-tools.js?v=3';
import {createCloudBackup} from './cloud-backup.js';
import {createCookingTimer,timerText} from './cooking-timer.js';
import {COOKING_HISTORY_KEY,emptyHistory,loadHistory,hasCooked,recordCook,undoCookedMark,historyEntries} from './cooking-history.js';
import {filterSavedRecipes} from './recipe-filters.js';
import {personalizedApi as api} from './lazy-api.js';
const $ = (selector, root = document) => root.querySelector(selector);
// The core app stays usable if an optional interface script failed to load.
const emptyUI=()=>'',retryUI=()=>notify('Reload Mealday to use this option.');
const M=window.MealdayPricing;
const UX=window.MealdayUX||{bindMoves:emptyUI,budget:emptyUI,moveHandle:emptyUI,step:emptyUI,matches:()=>[],index:async()=>{},suggest:emptyUI,expand:(q,read)=>read('/api/recipes?'+q)};
const kitchenTools=window.MealdayKitchen||{notice:emptyUI,dateField:emptyUI,save:()=>true,photo:retryUI,review:retryUI};
const languages=window.MealdayLanguages||{name:()=>'English',choose:retryUI,manage:retryUI};
const screen = $('#screen');
const dialog = $('#dialog');
const toast = $('#toast');
const feedbackAttempts=new WeakMap();
const feedbackDraftKey='mealday.feedback-draft.v1';
const onboardingMotion=createOnboardingMotion(window);
let previousWizardStep=-1;
let wizardStory=null,storyCardsPaused=false;
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const ICONS = {
  recipeMore:'<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
  recipeInfo:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
  locked:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  unlocked:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0m-4 8v2"/>',
  bolt:'<path d="M13.5 2 4 14h7l-.5 8L20 10h-7z"/>',
  camera:'<rect x="2.5" y="6.5" width="19" height="14" rx="3"/><path d="M7 6.5l2-3h6l2 3"/><circle cx="12" cy="13.5" r="3.25"/>',
  week:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-14 5h2m4 0h2"/>',
  recipes:'<path d="M4 4h7c2 0 3 1 3 3v14c0-2-1-3-3-3H4zm16 0h-3c-2 0-3 1-3 3v14c0-2 1-3 3-3h3z"/>',
  shopping:'<path d="M3 9h18l-2 11H5L3 9Zm4 0 4-6m6 6-4-6m-5 9v5m4-5v5m4-5v5"/>',
  pantry:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 11h16m-9-4h2m-2 8h2"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  settings:'<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
  refresh:'<path d="M20 7v5h-5m-11 5v-5h5m-4-3a8 8 0 0 1 13-3l2 2M4 16l2 2a8 8 0 0 0 13-3"/>',
  swap:'<path d="M4 7h15m-4-4 4 4-4 4m5 6H5m4-4-4 4 4 4"/>',
  right:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3c0-3 12-3 12 0v3m0-15c4 0 4 6 0 6m2 3c3 0 4 2 4 4v2"/>',
  heart:'<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1Z"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  external:'<path d="M14 3h7v7m0-7L10 14M10 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5"/>',
  exportList:'<path d="M12 15V3m-5 5 5-5 5 5M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
  wallet:'<path d="M20 8V5H6a3 3 0 0 0 0 6h15v9H6a3 3 0 0 1-3-3V8m18 6h-5v3h5"/>',
  leaf:'<path d="M19 4c-5 0-13 2-13 9 0 4 2 6 6 6 7 0 9-8 7-15ZM5 20l9-9"/>',
  hob:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="3"/><circle cx="16.5" cy="12" r="2.3"/>',
  oven:'<rect x="4" y="2" width="16" height="20" rx="2"/><rect x="7" y="10" width="10" height="8" rx="1"/><path d="M4 7h16m-12-2h.1m4 0h.1m4 0h.1"/>',
  microwave:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 5v14m3-10h.1m0 4h.1M6 12c2 3 4-3 6 0"/>',
  fryer:'<path d="M8 3h8a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm-4 9h16m-8 3v4"/><circle cx="12" cy="8" r="1.5"/>',
  plate:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="3.5"/><path d="M2 3v5c0 2 3 2 3 0V3m-1.5 7v11M22 3v18m0-18c-2 2-2 5-2 8h2"/>',
  edit:'<path d="m4 20 4-.8L20 7l-3-3L5 16l-1 4ZM14 7l3 3"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  back:'<path d="M19 12H5m6-6-6 6 6 6"/>',
  gear:'<path d="M10 3h4l.6 2.5 1.6.9 2.5-.7 2 3.4-1.9 1.8v2.2l1.9 1.8-2 3.4-2.5-.7-1.6.9L14 21h-4l-.6-2.5-1.6-.9-2.5.7-2-3.4 1.9-1.8v-2.2L3.3 9.1l2-3.4 2.5.7 1.6-.9L10 3Z"/><circle cx="12" cy="12" r="3"/>',
};
Object.assign(ICONS,{cloud:'<path d="M6 18a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 1 1 0 9Z"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',bell:'<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5Zm5 3h4"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18m0-18c5 5 5 13 0 18"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4m-6 8 6 4"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>'});
Object.assign(ICONS,orangeIcons);
const labels = {home:'Home',week:'My week',recipes:'Meals',shopping:'Shopping',pantry:'Kitchen',plan:'Preferences',calories:'Camera',settings:'Settings',history:'Cooking history',day:'Day plan','shop-share':'Shop or share','shop-week':'Shop ingredients','quick-delivery':'Quick delivery'};
function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||'')+'</svg>';}
const esc = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money = amount => new Intl.NumberFormat('en-AE',{minimumFractionDigits:0,maximumFractionDigits:2}).format(amount);
const quantity = n => new Intl.NumberFormat('en-AE',{maximumFractionDigits:2}).format(n);
const cap = word => word.charAt(0).toUpperCase()+word.slice(1);
const defaults = {name:'',city:'Dubai',shop:'Any supermarket',people:2,budget:150,minutes:30,cuisine:'UAE mix',diet:'Any',days:[0,1,2,3,4],mealTypes:['dinner'],allergies:[],appliances:['Hob'],cuisines:['UAE mix'],priorities:['Everyday']};
const key = 'mealday.android.v1';
function read() {
  try { const value=JSON.parse(localStorage.getItem(key)||'null'); return value&&value.profile&&value.pantry?value:null; }
  catch { return null; }
}
let state = read() || {profile:{...defaults},pantry:{},result:null,checked:[],favorites:[],seed:0};
let storedCookingHistory;
try{storedCookingHistory=JSON.parse(localStorage.getItem(COOKING_HISTORY_KEY)||'null');}catch{}
let cookingHistory=loadHistory(storedCookingHistory,state.cooked,[...(state.result?.meals||[]),...(state.favorites||[])]);
let options=null, view=state.result?'week':'welcome', day=state.profile.days[0], busy=false, error='', toastTimer, requestId=0, recipeSequence=0;
let library={recent:[],respectPreferences:true,q:'',cuisine:'',diet:'',saved:false,rows:[],count:0,next:null,loading:false,error:''};
let libraryDelay, swapPreview=null, swapUndo=null, placementPreview=null, carryoverPlan=null, carryoverFormRows=[], swapIndex=null,shoppingFilter='all',shoppingPricesOpen=false;
let recipeLoadError='', detail=null, recipeServings=null, recipeVisual='dish', detailTab='ingredients', guidedStep=null, pausedStep=null, recipeOrigin='week', recipeScroll=0, recipeSequenceId=0;
const cookingTimer=createCookingTimer({onTick:updateTimerDisplay,onComplete:()=>{notify('Time’s up!');if(detail&&view==='recipe')renderRecipeDetail(detail);}});
let cloudApplying=false,deletingAccount=false;
const cloudBackup=createCloudBackup({snapshot:()=>({state:structuredClone(state),history:structuredClone(cookingHistory)}),apply:data=>{
  cloudApplying=true;swapUndo=null;state=data.state;cookingHistory=loadHistory(data.history);persist();persistHistory();cloudApplying=false;detail=null;guidedStep=null;library.rows=[];library.count=0;
  if(view==='settings'||view==='quick-delivery')render();else if(view!=='calories')setView(state.result?'week':'welcome',false);
},changed:()=>{if(['settings','account'].includes(view))render();if(view==='calories')calorieTracker?.syncAccount();}});
let calorieTracker=null;
async function openCalories(){
 if(calorieTracker)return calorieTracker;
 const factory=await loadCalorieTracker();
 if(!calorieTracker)calorieTracker=factory({screen,escape:esc,request,account:()=>cloudBackup.info().account,notify});
 return calorieTracker;
}
function renderCalories(){
 if(calorieTracker){calorieTracker.show();return;}
 screen.innerHTML='<section class="calorie-card"><h1>Calorie tracker</h1><p>Opening your meal log…</p></section>';
 openCalories().then(t=>{if(view==='calories')void t.enter();}).catch(()=>{
  if(view==='calories')screen.innerHTML='<section class="calorie-card"><h1>Calorie tracker</h1><p>Could not load the tracker.</p>'+button('Try again','retry-calories','green')+'</section>';
 });
}

function persist(){try{localStorage.setItem(key,JSON.stringify(state));if(!cloudApplying)cloudBackup.localChanged();}catch{notify('Browser storage is unavailable. Changes work until this page closes.');}}
function persistHistory(){try{localStorage.setItem(COOKING_HISTORY_KEY,JSON.stringify(cookingHistory));if(!cloudApplying)cloudBackup.localChanged();return true;}catch{notify('Cooking history could not be saved. Keep this page open and allow browser storage.');return false;}}
function logCook(recipe){cookingHistory=recordCook(cookingHistory,recipe,new Date().toISOString(),crypto.randomUUID());persistHistory();}
function notify(message){clearTimeout(toastTimer);toast.textContent=message;toastTimer=setTimeout(()=>toast.textContent='',3500);}
function recommendationSignals(){
  return {ratings:Object.entries(state.recipeJournal||{}).filter(([,entry])=>Number.isInteger(entry.rating)&&entry.rating>=1&&entry.rating<=5).slice(-500).map(([id,entry])=>[id,entry.rating]),saved:state.favorites.map(r=>r.id).slice(-500),cooked:(state.suggestionsReset?[]:historyEntries(cookingHistory)).filter(e=>e.cookedAt).slice(0,80).map(e=>[e.recipeId,e.cookedAt]),previous:(state.suggestionsReset?[]:state.result?.meals||[]).map(r=>r.id),plans:(state.planHistory||[]).slice(-6)};
}
function rememberPlan(result){
  return [...(state.planHistory||[]),{at:new Date().toISOString(),ids:result.meals.map(r=>r.id)}].slice(-8);
}
let lastCatalogueMode='live';
const allocationUrl='/pantry-allocation.js';
async function allocated(raw,ledger=state.pantryDinners){
  if(!ledger)return {pantry:raw,extras:state.extraGroceries};
  return (await import(allocationUrl)).dinnerBasket(state,raw,ledger);
}
async function request(path,body,offline=false,ledger=state.pantryDinners,useStorePrices=state.result?.pricingMode==='store-estimate') {
  if(body?.pantry && ledger)body={...body,pantry:(await allocated(body.pantry,ledger)).pantry};
  const retailerSwap=!useStorePrices&&state.result?.pricingMode!=='estimate'&&state.result?.pricingMode!=='store-estimate';
  if(body&&retailerSwap&&['/api/swaps','/api/store-swaps','/api/swap'].includes(path))body={...body,priceSource:'retailer'};
  if(body&&['/api/plan','/api/swaps','/api/swap'].includes(path))body={...body,signals:recommendationSignals()};
  const url=new URL(path,location.origin);
  const init=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{};
  // Recipe cards need summaries only. Load the offline planner only if the network fails.
  if(!offline&&!body&&['/api/recipes','/api/saved-recipes'].includes(url.pathname)){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
    try{
      const response=await fetch('/api/browse',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({saved:url.pathname==='/api/saved-recipes',query:url.search}),signal:controller.signal});
      if(response.ok){
        const data=await response.json();
        if(Array.isArray(data.recipes)){lastCatalogueMode='live';return data;}
      }
    }catch{/* Fall back to the last synced or packaged catalogue. */}
    finally{clearTimeout(timeout);}
    offline=true;
  }
  const res=await api(new Request(url,init),url,offline,useStorePrices&&/^(?:\/api\/(?:plan|quote|swap|swaps))$/.test(path));
  const mode=res.headers.get('X-Mealday-Catalogue');
  if(mode&&mode!==lastCatalogueMode){
    if(mode==='cached-offline')notify('Recipe service unavailable. Using your last synced catalogue; recent edits may be missing.');
    if(mode==='bundled-offline')notify('Recipe service unavailable. Using the packaged offline recipes; recent edits may be missing.');
    lastCatalogueMode=mode;
  }
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Mealday could not finish this action. Please try again.');
  if(path==='/api/swap'){
    if(retailerSwap){await loadStorePricing();await storePricing.verifyPlanEdit(data,state);}
    else data.pricingMode ||= 'estimate';
  }

  return data;
}
function button(label,action,style='ghost',symbol='',extra=''){
  return '<button type="button" class="button '+style+'" data-action="'+action+'" '+extra+'>'+(symbol?icon(symbol):'')+label+'</button>';
}
function catalogueNotice(){
  if(lastCatalogueMode==='live')return '';
  return '<p class="notice" role="status">'+(lastCatalogueMode==='cached-offline'?'Showing your last synced recipe catalogue.':'Showing packaged offline recipes.')+' Recent changes may be missing. '+button('Retry live recipes','refresh-recipes','ghost small')+'</p>';
}
function cardPhoto(meal){
 const url=photo(meal);
 return /^\/recipes\/[\w-]+\.webp$/.test(url)?url+'?card':url;
}
function photo(meal){
  const image=meal.imageUrl;
  return publicImage((image==='/recipe-image-unavailable.svg'||!image)&&illustratedPhotoIds.has(meal.id)?'/recipes/'+meal.id+'.webp':image);
}
function meta(meal){return '<div class="meta"><span>'+icon('time')+esc(meal.minutes)+' min</span><span>'+esc(meal.cuisine)+'</span><span>'+esc(cap(meal.diet))+'</span></div>';}
// Home uses the same catalogue, restrictions and favourite IDs as the library.
let featured=[], homeRequest=0;
const navStyle={home:['House','Home'],week:['CalendarDays','Plan'],pantry:['Refrigerator','Kitchen'],shopping:['ShoppingBag','Shop'],settings:['UserRound','Profile']};
function homeCard(r){
 const saved=state.favorites.some(x=>x.id===r.id), attrs='data-id="'+esc(r.id)+'"';
 const rating=state.recipeJournal?.[r.id]?.rating;
 return '<article class="md-card"><button '+attrs+' data-action="recipe"><img loading="lazy" decoding="async" src="'+esc(cardPhoto(r))+'" alt="">'+
 '<span class="md-badge">'+(rating?icon('Star')+esc(rating):esc(r.cuisine))+'</span>'+
 '<strong>'+esc(recipeLabel(r.id,r.componentNames?.[0]||r.name))+'<small>'+icon('Clock')+esc(r.minutes)+' min · '+esc(cap(r.diet))+'</small></strong></button>'+
 button('','md-save','md-save','Heart',attrs+' aria-label="'+(saved?'Unsave':'Save')+' recipe" aria-pressed="'+saved+'"')+'</article>';
}
async function loadHome(){
 const token=++homeRequest;
 const current=()=>view==='home'&&token===homeRequest;
 featured=[];
 screen.innerHTML=skeleton('Opening your day');
 const url='/dashboard.js?v=3';
 const cards=request('/api/recipes?'+new URLSearchParams({featured:'1',...recipeRestriction(true)})).catch(()=>null);
 try{
  const {dashboard}=await import(url);
  if(!current())return;
  const paint=status=>{screen.innerHTML=dashboard({state,budget:UX.budget(state,weeklySummary()),expiry:kitchenTools.notice(state),featured,status,esc,icon,button,photo,recipeLabel,mealSlot,homeCard,catalogueNotice});};
  paint();
  const data=await cards;
  if(!data){
   if(current())paint('Recipes unavailable.');
   return;
  }
  if(!current())return;
  featured=data.recipes;
  paint(featured.length?'':'No matching recipes.');
 }catch{
  if(current())screen.innerHTML=button('Retry home','md-home','green');
 }
}
function saveRecipe(r){
 const found=state.favorites.some(x=>x.id===r.id);
 state.favorites=found?state.favorites.filter(x=>x.id!==r.id):[...state.favorites,{id:r.id,name:r.name,minutes:r.minutes,cuisine:r.cuisine,diet:r.diet}];
 persist();return !found;
}
function initNavigation(){
  for(const b of document.querySelectorAll('.nav button')) {
    const name=b.dataset.view;
    if(navStyle[name]){b.innerHTML=icon(navStyle[name][0])+'<span>'+navStyle[name][1]+'</span>';continue;}
    b.innerHTML=icon(name==='calories'?'camera':name==='plan'?'plate':name==='settings'?'gear':name==='recipes'?'plate':name)+'<span>'+labels[name]+'</span>';
  }
}
const qualityFoodName='QualityFood';
let leaveQuickDelivery,leaveShopWeek, directShopRequest=false, reviewStoreOverride=null;
const hasStoreEstimate=shop=>supermarkets.includes(shop)&&shop!==qualityFoodName&&shop!=='Any supermarket';
function selectedReviewStore(){
  const preferred=state.profile.shop;
  return reviewStoreOverride||(retailers.has(preferred)?preferred:qualityFoodName);
}
let activeStoreBasket, storePricing;
const pricingUrl='/qualityfood-basket.js';
async function loadStorePricing(){
  storePricing ||= await import(pricingUrl);
}
function getStoreBasket(){
  const remaining=shoppingItems().filter(row=>!state.checked.includes(row.key));
  const extras=storePricing.extraLines(state.extraGroceries);
  const ingredients=[...remaining,...extras], signature=storePricing.basketSignature(ingredients,state.profile);
  if(activeStoreBasket?.signature!==signature || activeStoreBasket.budget!==(Number(state.profile.budget)||0)){
    activeStoreBasket?.dispose();
    activeStoreBasket=storePricing.createStoreBasket(ingredients,state.profile,signature);
    activeStoreBasket.subscribe(()=>{
      const target=screen.querySelector('[data-store-quote]');
      if(target)target.innerHTML=weekQuote(activeStoreBasket);
      if(view==='shopping'&&selectedReviewStore()===qualityFoodName&&!activeStoreBasket.loading)screen.innerHTML=shopping();
    });
  }else activeStoreBasket.refreshIfStale();
  return activeStoreBasket;
}
function storeEstimateNote(budget){
  if(!budget?.reviewed)return 'Catalogue estimates · No reviewed packs available for this plan';
  return budget.reviewed+' of '+budget.items+' items use reviewed '+budget.shop+' packs'+(budget.locationName?' · '+budget.locationName:'');
}
function budgetSummary(source, amount, {partial=false, status='', note='',actual=false}={}){
  const limit=Number(state.profile.budget),usual=Number(state.profile.usualWeeklySpend);
  const valid=Number.isFinite(limit)&&limit>0;
  const priced=Number.isFinite(amount)&&amount>=0;
  const compare=valid&&priced&&!partial;
  const baseline=!actual&&usual>0&&Number.isFinite(usual)?usual:null;
  const difference=compare?(Math.round((baseline||limit)*100)-Math.round(amount*100))/100:null;
  const caption=baseline?(difference<0?'Extra vs usual':'Est. savings'):(difference<0?'Over budget':'Budget left');
  const over=valid&&priced&&amount>limit;
  const value=n=>n===null?'—':'AED '+priceMoney(n);
  const values=[valid?value(limit):'—',priced?value(amount):'—',value(difference===null?null:Math.abs(difference))];
  const context=[];
  if(compare&&baseline)context.push('Usual spend AED '+money(baseline));
  if(compare&&over&&baseline)context.push('AED '+money((Math.round(amount*100)-Math.round(limit*100))/100)+' over budget');
  const description=[note,...context].filter(Boolean).join(' · ');
  return `<button type="button" class="uae-difference" data-action="uae-filters" title="${esc(description||'Edit budget and filters')}">
    <span class="budget-source">${icon('wallet')}<span>${esc(status||source)}</span>${icon('edit')}</span>
    <span class="budget-stats${values.some(v=>v.length>10)?' wide-values':''}">
      <span>Budget<strong>${values[0]}</strong></span>
      <span>${actual?'Checkout':partial?'Subtotal':'Est. cost'}<strong class="overview-cost">${values[1]}</strong></span>
      <span class="${difference<0?'negative':''}">${caption}<strong>${values[2]}</strong></span>
    </span>
    ${compare?'<progress aria-label="Grocery budget used" max="'+limit+'" value="'+Math.min(amount,limit)+'"></progress>':''}
    ${context.length?'<span class="budget-note">'+esc(context.join(' · '))+'</span>':''}
  </button>`;
}
function weekQuote(cart){
  const partial=cart.loading||!!cart.quote.missing;
  const bought=state.result.items.some(i=>i.packs>0&&state.checked.includes(i.key))||state.extraGroceries?.some(i=>i.checked);
  const priced=!cart.loading&&(!cart.quote.total||cart.quote.items);
  const source=partial?'QualityFood · selected packs only':bought?'QualityFood · remaining items':'QualityFood product subtotal';
  return budgetSummary(source,priced?cart.quote.subtotal/100:null,{partial:partial||bought,status:priced?'':storePricing.quoteAmount(cart)});
}
function weeklySummary(){return window.MealdayPricing?.summary(state,priceInput().locationId,currentStorePrices()?.data,groceryTotal);}
function quoteCard(){
  const summary=weeklySummary();
  if(summary)return budgetSummary(...summary);
  const budget=state.result?.storeBudget;
  if(budget||state.result?.pricingMode==='estimate'||selectedReviewStore()!==qualityFoodName){
    const source=budget?.reviewed&&budget.shop===state.profile.shop&&budget.city===state.profile.city?budget.shop+' weekly grocery estimate':'Weekly grocery estimate';
    return budgetSummary(source,state.result.total,{note:storeEstimateNote(budget)});
  }
  loadStorePricing().then(()=>{
    const target=screen.querySelector('[data-store-quote]');
    if(target)target.innerHTML=weekQuote(getStoreBasket());
  }).catch(()=>{
    const target=screen.querySelector('[data-store-quote]');
    if(target)target.innerHTML=budgetSummary('QualityFood prices unavailable',null);
  });
  return '<div data-store-quote>'+budgetSummary('Checking prices…',null)+'</div>';
}
function renderShopWeek(){
  const retailer=selectedReviewStore();
  const rows=shoppingItems().filter(row=>!state.checked.includes(row.key));
  const extras=(state.extraGroceries||[]).filter(row=>!row.checked);
  const revision=JSON.stringify([retailer,M?.identity(state.profile),state.profile.city,state.profile.allergies,state.profile.diet,state.profile.budget,rows,extras]);
  if(screen.querySelector('.shop-week')?.dataset.revision===revision)return;
  leaveShopWeek?.();leaveShopWeek=null;
  const host=document.createElement('section');
  host.className='shop-week';
  host.dataset.revision=revision;
  host.textContent='Opening store products…';
  screen.replaceChildren(host);
  const qualityFood=retailer===qualityFoodName;
  const moduleUrl=qualityFood?'/shop-week.js':'/retailer-review.js?v=delivery2';
  const direct=directShopRequest;directShopRequest=false;
  const back=()=>setView('shopping');
  Promise.all([import(moduleUrl),qualityFood?loadStorePricing():refreshStorePrices()]).then(([module])=>{
    if(!host.isConnected)return;
    leaveShopWeek=qualityFood
      ? module.mount(host,{cart:getStoreBasket(),profile:state.profile,direct,back,plan:state.result,replaceMeal:swaps})
      : module.mount(host,{retailer,url:retailers.get(retailer),rows,extras,profile:state.profile,back,pricing:currentStorePrices()?.data,online:luluCatalogueView(),delivery:delivery(),deliveryLine});
  }).catch(()=>{
    if(host.isConnected)host.innerHTML='<p>Store products could not open.</p>'+button('Grocery list','go-shopping','ghost');
  });
}
const quickModule='/quick-delivery.js?v=1';
const quickStores=new Map([
  ['noon Minutes','https://minutes.noon.com/uae-en/categories/'],
  ['talabat mart','https://www.talabat.com/uae/talabat-mart'],
  ['Deliveroo HOP','https://deliveroo.ae/en/deliveroo-hop'],
  ['Careem Quik','https://www.careem.com/en-ae/quik/']
]);
let quickStore=location.hash.startsWith('#quick-delivery/')?'Careem Quik':'noon Minutes';
function deliveryOptions(qualityFoodPrimary){
  const ar=document.documentElement.lang==='ar';
  const quick=button('<span><strong>'+(ar?'توصيل سريع':'Quick delivery')+'</strong>'+(qualityFoodPrimary?'<small dir="ltr">noon · talabat · Deliveroo · Careem</small>':'<small>'+(ar?'اختر المتجر':'Choose a store')+'</small>')+'</span><b aria-hidden="true">›</b>',
    'quick-delivery','quick-entry','bolt','data-no-translate');
  if(qualityFoodPrimary)return quick;
  // A separate checkout never borrows the selected supermarket's total or changes its prices.
  const quality=button('<img src="/stores/qualityfood.webp" width="36" height="36" alt=""><span><strong>QualityFood</strong><small>'+(ar?'افتح السلة':'Open cart')+'</small></span><b aria-hidden="true">›</b>',
    'order-week','quality-entry','','data-no-translate');
  return '<div class="grocery-delivery-options">'+quality+quick+'</div>';
}
function remainingGroceries(){
  return [...shoppingItems().filter(i=>!state.checked.includes(i.key)),...(state.extraGroceries||[]).filter(i=>!i.checked)];
}
function renderQuickDelivery(){
  const items=remainingGroceries();
  const revision=JSON.stringify([priceOwner(),state.profile.city,state.profile.allergies,items]);
  if(screen.querySelector('.quick-shop')?.dataset.revision===revision)return;
  leaveQuickDelivery?.();
  const host=document.createElement('section');
  host.className='quick-shop';host.dataset.revision=revision;host.dataset.noTranslate='';
  host.textContent=document.documentElement.lang==='ar'?'جارٍ التحميل…':'Opening quick delivery…';
  screen.replaceChildren(host);
  if(!document.getElementById('quick-style')){
    const styles=document.createElement('link');
    styles.id='quick-style';styles.rel='stylesheet';styles.href='/quick-delivery.css?v=1';
    document.head.append(styles);
  }
  import(quickModule).then(module=>{
    if(!host.isConnected)return;
    leaveQuickDelivery=module.mount(host,{items,stores:quickStores,initial:quickStore,select:name=>{quickStore=name;},
      esc,icon,quantity,thumbnail:groceryThumbnail,city:state.profile.city,back:()=>setView('shopping'),login:()=>showFilters(true)});
  }).catch(()=>{
    if(host.isConnected)host.innerHTML='<p>Quick delivery is unavailable. Please try again.</p>'+button('Grocery list','go-shopping','ghost');
  });
}
const heldPlanView=()=>['week','day','shopping','shop-week','shop-share','add-grocery','quick-delivery'].includes(view)&&planHasHeldRecipe(state.result);
function render(){
  dueReminders();
  onboardingMotion.cancel();
  document.body.dataset.view=view;
  $('.nav').hidden=['welcome','quick-start','setup','recipe','account','add-grocery','shop-week','quick-delivery'].includes(view);
  for(const b of document.querySelectorAll('.nav button')){
    const active=b.dataset.view===view||(b.dataset.view==='week'&&view==='day')||(b.dataset.view==='shopping'&&view==='shop-share')||(b.dataset.view==='settings'&&view==='plan')||(b.dataset.view==='home'&&view==='recipes')||(b.dataset.view==='pantry'&&['history','calories'].includes(view));b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }
  screen.setAttribute('aria-busy',String(busy&&view!=='setup'));
  if(view==='home'){void loadHome();}
  if((view==='home'||view==='week')&&state.result&&delivery()&&(!currentStorePrices()||!storePriceState.at)){
    refreshStorePrices();
  }
  if(view==='welcome')screen.innerHTML=welcome();
  if(view==='quick-start')screen.innerHTML=quickStart();
  if(view==='setup'){
    if(busy)screen.innerHTML=renderGeneration();
    else renderWizard();
  }
  if(heldPlanView()){
    leaveShopWeek?.();leaveShopWeek=null;
    leaveQuickDelivery?.();leaveQuickDelivery=null;
    if(view==='shop-week'||view==='add-grocery'||view==='quick-delivery')$('.nav').hidden=false;
    screen.innerHTML='<section class="page-head"><h1>Your plan needs an update</h1><p role="alert">'+
      esc(error||'A recipe’s ingredients have changed. Rebuild to update your meals and grocery list.')+'</p>'+
      button(busy?'Planning…':'Rebuild plan','generate','green','refresh',busy?'disabled':'')+planRecovery()+'</section>';
    return;
  }
  if(view==='week')screen.innerHTML=week();
  if(view==='day')screen.innerHTML=dayPlan();
  if(view==='shop-week')renderShopWeek();
  if(view==='quick-delivery')renderQuickDelivery();
  if(view==='shop-share')screen.innerHTML=shopOrShare();
  if(view==='recipes')renderRecipes();
  if(view==='shopping'){screen.innerHTML=shopping();refreshStorePrices();checkProduce();}
  if(view==='add-grocery')screen.innerHTML=addGrocery();
  if(view==='pantry')screen.innerHTML=pantry();
  if(view==='plan')screen.innerHTML=planSettings();
  if(view==='calories')renderCalories();
  if(view==='settings')screen.innerHTML=settings();
  if(view==='history')screen.innerHTML=cookingHistoryPage();
  if(view==='account'){
    screen.innerHTML=onboardingAccount();
    const holder=screen.querySelector('[data-google-signin]');
    if(holder){const chosen=structuredClone(wizardDraft);mountGoogleSignIn(holder,{onSuccess:async()=>{await cloudBackup.init();wizardDraft=chosen;await finishOnboarding();}});}
  }
  if(view==='recipe'){
    if(detail)renderRecipeDetail(detail);
    else screen.innerHTML='<section class="recipe-loading">'+button('Back','recipe-back','ghost','back')+
      (recipeLoadError?'<h1>Couldn’t open this recipe</h1><p role="alert">'+esc(recipeLoadError)+'</p>'+button('Try again','retry-recipe','green'):skeleton('Opening recipe'))+'</section>';
  }
}
function heading(title,description){return '<div class="page-head"><h1>'+title+'</h1><p>'+description+'</p></div>';}
function mealSlot(meal){
 const flags=state.profile.ramadanMeals||[];
 return meal==='breakfast'&&flags.includes('suhoor')?'Suhoor':meal==='dinner'&&flags.includes('iftar')?'Iftar':cap(meal);
}
UX.bindMoves({get:()=>view==='week'?state.result:null,locked:()=>busy||isPlanLocked(),open:openDialog,notify,dialog,
 commit:result=>{swapUndo=null;state={...state,result};persist();render();}});
function week(){
  const result=state.result,p=state.profile;
  const perDay=new Map(), seenDays=new Set();
  for(const m of result?.meals||[])perDay.set(m.day,(perDay.get(m.day)||0)+1);
  const rows=result?.meals.map((m,index)=>{
    const first=!seenDays.has(m.day);seenDays.add(m.day);
    const selected=priorities.find(([id])=>m.matchedStyles?.includes(id));
    const tag=hasCooked(cookingHistory,m.id)?'Cooked':selected?.[2]||m.cuisine;
    const cost=Number.isFinite(m.ingredientCost)?'<span title="Estimated cost of ingredients used">AED '+money(m.ingredientCost*p.people)+'</span>':'';
    const dayLabel=first?button(DAYS[m.day],'open-day','meal-day','','data-id="'+m.day+'" aria-label="View '+DAYS[m.day]+' meal plan"'):'';
    const slot=perDay.get(m.day)>1||p.ramadanMeals?.length?mealSlot(m.meal):'';
    const badge=slot||tag;
    return `<article class="meal-row${first?'':' meal-row-continuation'}">
      ${dayLabel}${!isPlanLocked()&&result.meals.length>1?UX.moveHandle(index,m):""}
      <button class="meal-open" type="button" data-action="recipe" data-id="${esc(m.id)}">
        <img loading="${index<3?'eager':'lazy'}" src="${cardPhoto(m)}" alt="">
        <div class="meal-body">
          ${badge?'<span class="meal-tag">'+esc(badge)+'</span>':''}
          <h3 class="meal-name">${esc(recipeLabel(m.id,m.componentNames?.[0]||m.name))}</h3>
          ${mealComponents(m)}
          <div class="meta"><span>${icon('time')}${m.minutes} min</span><span>${icon('people')}${p.people}</span>${cost}</div>
          ${m.recommendationReason?'<p class="meal-recommendation">'+esc(m.recommendationReason)+'</p>':''}
        </div>
      </button>
      ${button('','swaps','plan-meal-swap','swap','data-index="'+index+'" aria-label="Swap '+esc(DAYS[m.day]+' '+m.meal)+'" title="Swap meal" '+(busy?'disabled':''))}
    </article>`;
  }).join('');
  const items=result?.items.filter(item=>item.packs>0)||[];
  const extras=state.extraGroceries||[],total=items.length+extras.length;
  const bought=items.filter(item=>state.checked.includes(item.key)).length+extras.filter(i=>i.checked).length;
  const preferred=p.shop||'Any supermarket';
  const locked=isPlanLocked();
  const lockLabel=locked?'Unlock plan':'Lock plan';
  const lockControl=result?.plan?.length?button('','toggle-plan-lock','week-lock',locked?'locked':'unlocked','aria-label="'+lockLabel+'" title="'+lockLabel+'" aria-pressed="'+locked+'" '+(busy?'disabled':'')):'';
  const mark=storeLogos[preferred]?'<img src="/stores/'+storeLogos[preferred]+'.webp" alt="">':icon('shopping');
  return '<header class="plan-greeting"><h1>My week</h1>'+
    button(mark+'<span>'+esc(preferred==='Any supermarket'?'Any store':preferred)+'</span>'+icon('right'),'go-plan','shop-pill','','aria-label="Supermarket preferences, '+esc(preferred)+'"')+lockControl+'</header>'+
    '<section class="plan-overview" aria-label="Weekly budget and groceries">'+quoteCard()+
    '<div class="overview-card week-shopping"><button class="grocery-link" type="button" data-action="go-shopping"><strong>Grocery list '+icon('right')+'</strong><small>'+bought+'/'+total+' items bought</small></button>'+
    (bought<total?button('Shop ingredients','shop-week','week-shop','shopping','aria-label="Shop ingredients at '+esc(selectedReviewStore())+'"'):'')+'</div></section>'+
    (error?'<p class="notice" role="alert">'+esc(error)+'</p>'+planRecovery():'')+
    '<div class="md-days" role="group" aria-label="View day">'+[...perDay.keys()].map(d=>button(DAYS[d].slice(0,3),'open-day','ghost','','data-id="'+d+'"')).join('')+'</div>'+
    '<section class="meal-list" aria-label="Planned meals">'+(rows||emptyState('Your week is ready to plan','Build my week','uae-filters'))+'</section>'+
    '<div class="week-bottom">'+button(busy?'Planning…':'Rebuild plan','generate','green wide','refresh',busy?'disabled':'')+button('','go-plan','ghost icon-only','settings','aria-label="Plan preferences"')+'</div>'+
    '<div class="week-extras">'+pantryUsedSummary(result)+(rows?button('Share plan','share-plan','week-share-link','share'):'')+'</div>';
}
function dayPlan(){
 const meals=(state.result?.meals||[]).map((meal,index)=>({meal,index})).filter(({meal})=>meal.day===day);
 return '<div class="day-plan">'+button('My week','go-week','ghost day-back','back')+
  '<header class="day-heading"><h1 tabindex="-1">'+esc(DAYS[day])+' · Meal plan</h1>'+button('Share plan','share-plan','week-share','share',!meals.length?'disabled':'')+'</header>'+
  (meals.length?meals.map(({meal,index})=>'<article class="day-meal surface-card"><button class="meal-open" type="button" data-action="recipe" data-id="'+esc(meal.id)+'"><img src="'+cardPhoto(meal)+'" alt=""><span><small>'+esc(mealSlot(meal.meal))+'</small><strong>'+esc(recipeLabel(meal.id,meal.name))+'</strong><span class="meta">'+icon('time')+esc(meal.minutes)+' min · '+state.profile.people+' servings</span></span></button>'+mealComponents(meal)+'<div class="day-actions">'+button('View recipe','recipe','ghost small','','data-id="'+esc(meal.id)+'"')+button('Swap '+mealSlot(meal.meal),'swaps','ghost small','swap','data-index="'+index+'" aria-label="Swap '+esc(DAYS[day]+' '+meal.meal)+'"')+'</div></article>').join(''):emptyState('No meals planned for this day','Find a meal','open-recipes'))+
  button('Grocery list','go-shopping','green wide','shopping')+'</div>';
}
function isPlanLocked(){
 return state.planLocked??shoppingItems().some(item=>state.checked.includes(item.key));
}
function confirmRecipeVersions(previous,next){
 for(const [id,old] of Object.entries(previous?.recipes||{})){
  const latest=next.recipes?.[id];
  if(!latest)continue;
  for(const field of ['items','steps','appliances','name']){
   if(JSON.stringify(old[field])!==JSON.stringify(latest[field]))throw Error('A saved recipe has changed in the catalogue. Your current plan is safe. Rebuild your plan to use the new recipe.');
  }
  next.recipes[id]=old;
 }
}
function pantryUsedSummary(result){
 const rows=(result?.items||[]).filter(i=>i.have>0&&i.required>0);
 if(!rows.length)return '';
 const covered=rows.filter(i=>i.packs===0).length;
 return '<details class="surface-card pantry-used"><summary>Using '+rows.length+' '+(rows.length===1?'ingredient':'ingredients')+' you already have</summary>'+
  '<p>These amounts are used in this plan. '+(covered?covered+' '+(covered===1?'item needs':'items need')+' no purchase.':'Buy only what is still needed.')+'</p><ul>'+
  rows.map(i=>'<li><strong>'+esc(i.name)+'</strong><span>'+quantity(Math.min(i.have,i.required))+' '+esc(i.unit)+' from home</span><small>'+(i.packs===0?'No purchase needed':quantity(i.need)+' '+esc(i.unit)+' still needed')+'</small></li>').join('')+'</ul></details>';
}
function swapCostText(cents){
  return cents>0?'Estimated saving AED '+priceMoney(cents/100):cents<0?'Costs AED '+priceMoney(-cents/100)+' more':'No change in estimated grocery spend';
}
function leftoverRows(){return carryoverRows(state.result?.items||[],state.carryoverCandidates||[]);}
function reviewLeftovers(){
  if(busy)return;
  carryoverPlan=state.result;carryoverFormRows=leftoverRows();
  if(!carryoverPlan||!carryoverFormRows.length)return;
  openDialog('Confirm pantry amounts','Only amounts you confirm are carried into the next plan.',
   '<form id="leftover-form"><p>Estimates assume you buy the planned packs and cook all the planned meals. Check what you actually have and can still use. For ingredients already in your pantry, enter the remaining amount or 0.</p>'+
   '<div class="carryover-rows">'+carryoverFormRows.map(row=>'<label class="carryover-row"><span><strong>'+esc(row.name)+'</strong><small>'+(row.expected==null?'Removed from a recent plan':('Expected: '+quantity(row.expected)+' '+esc(row.unit)))+'</small></span><span><input class="control" type="number" inputmode="decimal" name="leftover-'+esc(row.key)+'" aria-label="'+esc(row.name+' remaining in '+row.unit)+'" min="0" max="100000" step=".01" '+(state.pantry[row.key]>0?'required':'')+'><small>'+esc(row.unit)+'</small></span></label>').join('')+'</div>'+
   '<p id="form-error" role="alert" hidden></p><button class="button green wide" type="submit">Confirm and plan next week</button></form>');
}
function showSwapImpact(impact){
  const changed=swapChangeRows(impact);
  openDialog('Swap updated','',
   '<div class="carryover-card">'+swapEstimate(impact)+changed+'</div>'+button('View updated grocery list','placement-groceries','green wide','shopping')+button('Undo swap','undo-swap','ghost wide'));
}
function swapChangeRows(impact){
  const changed=impact.rows.map(row=>'<li><strong>'+esc(row.name)+'</strong> · '+row.fromPacks+' → '+row.toPacks+' planned packs<br><small>Expected remaining: '+quantity(row.beforeLeft)+' → '+quantity(row.afterLeft)+' '+esc(row.unit)+'</small></li>').join('');
  return changed?'<h3>Pack and leftover changes</h3><ul class="swap-impact-list">'+changed+'</ul>':'<p>The planned grocery packs and ingredient amounts stay the same.</p>';
}
function swapEstimate(impact){
 if(Number.isFinite(impact.retailSubtotal))return '<strong>QualityFood product subtotal · AED '+priceMoney(impact.retailSubtotal)+'</strong><p>Delivery and checkout fees are shown by QualityFood.</p>';
 return '<strong>'+esc(swapCostText(impact.savedCents))+'</strong><p>Estimated weekly groceries: AED '+priceMoney(impact.beforeCents/100)+' → AED '+priceMoney(impact.afterCents/100)+'. Based on catalogue packs. Delivery and amounts already paid are excluded.</p>';
}
function boughtSwapNote(previous,result){
 const before=new Map(previous.items.map(item=>[item.key,item]));
 const after=new Map(result.items.map(item=>[item.key,item]));
 const changed=state.checked.flatMap(key=>{
  const bought=before.get(key),next=after.get(key);
  if(!bought)return [];
  const samePack=next?.pack===bought.pack;
  if(samePack&&next.packs===bought.packs)return [];
  if(samePack&&next.packs>bought.packs)return ['<li>'+esc(bought.name)+' · '+(next.packs-bought.packs)+' more '+(next.packs-bought.packs===1?'pack':'packs')+' needed</li>'];
  if(!next||samePack)return ['<li>'+esc(bought.name)+' · '+(bought.packs-(next?.packs||0))+' bought '+(bought.packs-(next?.packs||0)===1?'pack':'packs')+' beyond the new list</li>'];
  return ['<li>'+esc(bought.name)+' · pack size changed. Check what you already bought.</li>'];
 });
 return changed.length?'<h3>Items marked bought</h3><ul class="swap-impact-list">'+changed.join('')+'</ul>':'';
}
function keepChecked(previous,next,checked){
  const before=new Map((previous?.items||[]).map(item=>[item.key,item]));
  return checked.filter(id=>next.items.some(item=>item.key===id&&item.packs===before.get(id)?.packs&&item.pack===before.get(id)?.pack));
}
let planRetry;
function planRecovery(){
  if(!planRetry || planRetry.state!==state || planRetry.view!==view || busy)return '';
  return '<div class="plan-recovery">'+
    (planRetry.retry?button('Retry store prices','retry-plan-prices','ghost small','refresh'):'')+
    button('Continue with estimated plan','estimate-plan','green small')+'</div>';
}
async function generate(profile=state.profile,rollover=null,estimate=false){

  if(busy)return;
  if(isPlanLocked()&&!rollover&&!planHasHeldRecipe(state.result)){
    error='Your plan is locked. Unlock it from My week before rebuilding.';
    notify(error);if(!dialog.open)render();return;
  }
  const previous=state;
  const attempt=++requestId;
  dialog.querySelector('.plan-recovery')?.remove();
  busy=true;error='';planRetry=null;
  if(!dialog.open)render();
  try{
    const seed=state.seed+1;
    const onboarding=['quick-start','setup','account'].includes(view);
    if(onboarding)await new Promise(resolve=>setTimeout(resolve,40));
    await loadStorePricing();
    const raw=rollover?.pantry??state.pantry, allocation=await allocated(raw);
    const useStorePrices=!estimate&&hasStoreEstimate(profile.shop);
    const result=estimate||useStorePrices
      ? await request('/api/plan',{profile,pantry:raw,seed},false,state.pantryDinners,useStorePrices)
      : await storePricing.buildStoreWeek((path,body)=>request(path,body,false,state.pantryDinners,false),profile,raw,seed,recommendationSignals(),allocation.extras,allocation.pantry);
    result.pricingMode ||= 'estimate';
    if(attempt!==requestId||state!==previous)return;
    if(rollover&&state.result!==rollover.plan)throw Error('Your plan changed. Reopen the pantry update to try again.');
    if(onboarding&&['setup','account'].includes(view)){
      screen.innerHTML=renderGeneration(true);
      await new Promise(resolve=>setTimeout(resolve,720));
    }
    if(attempt!==requestId||state!==previous)return;
    storePricing.clearPriorCart();activeStoreBasket?.dispose();activeStoreBasket=null;
    swapUndo=null;
    const checked=planHasHeldRecipe(previous.result)&&!rollover
      ?keepChecked(previous.result,result,previous.checked).filter(key=>{
        const before=previous.result.items.find(item=>item.key===key),after=result.items.find(item=>item.key===key);
        return before?.need===after?.need&&before?.unit===after?.unit;
      }):[];
    state={...state,extraGroceries:allocation.extras,planLocked:false,...(rollover?{pantry:rollover.pantry,carryoverCandidates:[]}:{}),profile,result,seed,checked,suggestionsReset:false,planHistory:rememberPlan(result)};
    day=profile.days[0];persist();
    if(onboarding)clearPendingSetup();
    if(dialog.open)dialog.close();
    setView('week');
    notify(rollover?'Next week planned with your confirmed pantry.':'Your '+result.meals.length+' meals are planned.');
  }catch(err){
    if(attempt!==requestId||state!==previous)return;
    error=err.message;
    if(['store-unavailable','store-coverage','store-budget'].includes(err.code)){
      planRetry={profile,rollover,state,view,retry:err.code==='store-unavailable'};
    }
    if(dialog.open){
      const message=$('#form-error',dialog);
      if(message){
        message.hidden=false;message.textContent=error;
        dialog.querySelector('.plan-recovery')?.remove();
        busy=false;
        message.insertAdjacentHTML('afterend',planRecovery());
      }else notify(error);
    }
  }finally{busy=false;if(heldPlanView()||['week','quick-start','setup','plan'].includes(view))render();}
}
function dropdown(name,values,value){
  return '<select class="control" name="'+name+'"'+(name==='shopping-store'?' id="shopping-store"':'')+'>'+values.map(v=>'<option '+(String(v)===String(value)?'selected':'')+' value="'+esc(v)+'">'+esc((name==='minutes'||name==='wizard-minutes')?(v===1440?'Plan ahead':v+' minutes'):v)+'</option>').join('')+'</select>';
}
function chips(name,values,selected){
  return '<div class="choice-chips">'+values.map(([value,label])=>'<label><input name="'+name+'" value="'+esc(value)+'" type="checkbox" '+(selected.includes(value)?'checked':'')+'> '+esc(label)+'</label>').join('')+'</div>';
}
function openDialog(title,description,body){
  if(!dialog.open)dialog.showModal();
  dialog.classList.toggle('rating-dialog',false);
  dialog.classList.toggle('swap-sheet',false);
  dialog.innerHTML='<div class="dialog-head"><div><h2 id="dialog-title">'+esc(title)+'</h2>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+button('','close','ghost icon-only','close','aria-label="Close"')+'</div><div class="dialog-body">'+body+'</div>';
  dialog.setAttribute('aria-labelledby','dialog-title');
}
async function preferences(){
  try{options??=await request('/api/options');}catch(err){notify(err.message);return;}
  const p=state.profile;
  const inputs=[
    ['City','city',options.cities],['Supermarket','shop',options.shops],
    ['Diet','diet',options.diets],['Cuisine','cuisine',options.cuisines],
    ['Max cooking time','minutes',[15,20,30,45,60,90,120,240,1440]],
  ].map(([label,name,opts])=>'<label class="field">'+label+dropdown(name,opts,p[name])+'</label>').join('');
  const sets=[['Planning days','days',DAYS.map((d,i)=>[i,d.slice(0,3)])],['Meals','mealTypes',options.meals.map(x=>[x,cap(x)])],['Appliances','appliances',options.appliances.map(x=>[x,x])],['Ingredients to avoid','allergies',options.allergies.map(x=>[x,x])]];
  openDialog('Plan your meals','Choose your kitchen and cooking routine.',
    '<form id="preferences" class="pref-form"><div class="pref-grid">'+inputs+
    '<label class="field">People<input class="control" type="number" name="people" min="1" max="12" required value="'+esc(p.people)+'"></label>'+
    '<label class="field">Grocery budget (AED)<input class="control" type="number" name="budget" min="20" max="5000" step=".01" required value="'+esc(p.budget)+'"></label></div>'+
    sets.map(([label,name,values])=>'<fieldset><legend>'+label+'</legend>'+chips(name,values,p[name])+'</fieldset>').join('')+
    '<p class="subtle">Check packaged ingredients if you have an allergy.</p><p class="notice" hidden id="form-error" role="alert"></p><div class="bottom">'+button('Cancel','close')+'<button class="button primary">Generate plan</button></div></form>');
}
const cuisineCollections=[
  ['Emirati','Emirati','Local comfort food','uae-salona'],
  ['Arab','Arab','Levantine & Arabic classics','arab-adas-complete'],
  ['South Asian','Desi','Roti, dals & family dinners','mealday-quick-paneer-bhurji'],
  ['Turkish','Turkish','Pide, pilafs & mezze','mealday-quick-turkish-menemen']
];
function cuisineTiles(){
 return '<section class="cuisine-discover" aria-labelledby="cuisine-discover-title"><div class="cuisine-heading"><div><p>RECIPE COLLECTIONS</p><h2 id="cuisine-discover-title">Explore by cuisine</h2></div>'+button('All cuisines','cuisine-tile','ghost small','','data-id="" aria-pressed="'+(!library.cuisine&&!library.saved)+'"')+'</div><div class="cuisine-discover-grid">'+
  cuisineCollections.map(([value,label,desc,img])=>'<button type="button" class="cuisine-tile" data-action="cuisine-tile" data-id="'+esc(value)+'" aria-pressed="'+(value===library.cuisine&&!library.saved)+'"><img src="/recipes/'+img+'.webp?card" alt="" loading="lazy" width="768" height="768"><span><strong>'+esc(label)+'</strong><small>'+esc(desc)+'</small></span></button>').join('')+'</div></section>';
}
function syncCuisineTiles(){
 for(const tile of screen.querySelectorAll('[data-action="cuisine-tile"]'))tile.setAttribute('aria-pressed',String(!library.saved&&tile.dataset.id===library.cuisine));
}
function recipeRestriction(always=false){
 if(!always&&!library.respectPreferences)return {};
 const planDiet=state.profile.diet||'Any',avoid=(state.profile.allergies||[]).join(',');
 return {planDiet,avoid,foodRules:(state.profile.foodRules||[]).join(',')};
}
function restrictionsHint(){
 const active=(state.profile.diet&&state.profile.diet!=='Any')||state.profile.allergies?.length;
 if(!active||library.saved)return '';
 return '<div class="browse-restrictions"><small>'+esc(library.respectPreferences?'Filtered by your diet and ingredient exclusions. Always check labels.':'All dietary options shown. Check ingredients before cooking.')+'</small>'+
  button(library.respectPreferences?'Show all recipes':'Use my preferences','toggle-browse-rules','ghost small')+'</div>';
}
function recentRecipes(){
 const rows=library.recent;
 if(library.saved||library.q||!rows.length)return '';
 return '<section class="recent-discover"><h2>Recently viewed</h2><div class="recent-recipe-rail" tabindex="0" aria-label="Recently viewed recipes">'+
  rows.map(r=>'<button class="recent-recipe" type="button" data-action="recipe" data-id="'+esc(r.id)+'"><img src="'+cardPhoto(r)+'" alt="" loading="lazy"><span><strong>'+esc(recipeLabel(r.id,r.name))+'</strong><small>'+esc(r.minutes)+' min</small></span></button>').join('')+'</div></section>';
}
function skeleton(label){
 return '<div class="md-loading" role="status" aria-label="'+esc(label)+'"><i></i><i></i><i></i></div>';
}
function emptyState(title,cta,action){
 return '<div class="md-blank"><img src="/mealday-welcome-chef.webp" alt=""><strong>'+esc(title)+'</strong>'+button(cta,action,'ghost small','right')+'</div>';
}
function collectionOf(id){
 const value=state.recipeJournal?.[id]?.collection;
 return typeof value==='string'?value.slice(0,32):'';
}
function collections(){
 return [...new Set(state.favorites.map(r=>collectionOf(r.id)).filter(Boolean))].sort();
}
function collectionBar(){
 const labels=collections();
 if(!labels.includes(library.collection))library.collection='';
 const options=(labels,current)=>labels.map(s=>'<option value="'+esc(s)+'" '+(s===current?'selected':'')+'>'+esc(s)+'</option>').join('');
 return '<div class="saved-tools">'+
 '<select id="saved-category" class="control" aria-label="Meal category"><option value="">All meals</option>'+options(['Breakfast','Lunch','Dinner','Under 30 min'],library.category)+'</select>'+
 '<select id="saved-collection" class="control" aria-label="Collection"><option value="">All collections</option>'+options(labels,library.collection)+'</select></div>';
}
function savedMatches(){
 const ids=new Set(UX.matches(library.q)),q=library.q.toLowerCase().trim();
 return filterSavedRecipes(state.favorites,{...library,q:''}).filter(r=>(!q||r.name.toLowerCase().includes(q)||ids.has(r.id))&&
   (!library.collection||collectionOf(r.id)===library.collection)&&
   (!library.category||(library.category==='Under 30 min'?r.minutes<30:(r.meals||r.mealTypes||[]).includes(library.category.toLowerCase()))));
}
function editCollection(id){
 const r=state.favorites.find(r=>r.id===id);if(!r)return;
 openDialog('Save to collection',r.name,'<form id="collection-form" data-id="'+esc(id)+'"><label class="field">Collection name<input class="control" maxlength="32" name="collection" placeholder="Weekend favourites" value="'+esc(collectionOf(id))+'"></label><div class="shelf-tags">'+collections().map(c=>button(esc(c),'shelf-pick','ghost small','','data-id="'+esc(c)+'"')).join('')+'</div><button type="submit" class="button green wide">Save</button>'+(collectionOf(id)?button('Remove from collection','shelf-remove','ghost wide'):'')+'</form>');
}
const recentKey=()=> 'mealday.recent-searches.v1.'+(cloudBackup.info().account?.id||'guest');
function recentQueries(){
 try{return JSON.parse(localStorage.getItem(recentKey())||'[]').filter(q=>typeof q==='string').slice(0,6);}catch{return [];}
}
function rememberSearch(){
 const q=library.q.trim().slice(0,100);if(!q)return;
 try{localStorage.setItem(recentKey(),JSON.stringify([q,...recentQueries().filter(s=>s.toLowerCase()!==q.toLowerCase())].slice(0,6)));}catch{}
}
function suggestRecipes(){
 const box=$('#quick-results'),input=$('#search');
 if(!box||document.activeElement!==input)return;
 const q=input.value.trim().toLowerCase();
 const rows=library.saved?savedMatches():library.rows;
 const ids=new Set(UX.matches(q));
 const results=q?rows.filter(r=>!r.unavailable&&(r.name.toLowerCase().includes(q)||ids.has(r.id))).slice(0,4):[];
 const recent=recentQueries().filter(s=>s.toLowerCase().includes(q)).slice(0,q?2:5);
 box.innerHTML=(recent.length?'<div class="recent-heading">Recent searches'+button('Clear','forget-search','ghost small')+'</div><div class="shelf-tags">'+recent.map(s=>button(esc(s),'recent-query','ghost small','','data-id="'+esc(s)+'"')).join('')+'</div>':'')+
 UX.suggest(q,state)+results.map(r=>button('<img src="'+cardPhoto(r)+'" alt="">'+esc(recipeLabel(r.id,r.name)),'recipe','quick-recipe','','data-id="'+esc(r.id)+'"')).join('');
 box.hidden=!box.innerHTML;
}
document.addEventListener('focusin',e=>{
 if(e.target.id==='search')suggestRecipes();
 else if(!e.target.closest('.quick-search')&&$('#quick-results'))$('#quick-results').hidden=true;
});
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.quick-search')&&$('#quick-results'))$('#quick-results').hidden=true;
});
function compareOptions(slot,choices){
 const pending=new Map();
 const facts=id=>{
   if(!pending.has(id))pending.set(id,readRecipe(id).then(x=>x.recipe.nutrition).catch(()=>null));
   return pending.get(id);
 };
 const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(!entry.isIntersecting)continue;
     const el=entry.target;observer.unobserve(el);
     const r=choices[Number(el.dataset.compare)];
     Promise.all([facts(slot.recipeId),facts(r.id)]).then(pair=>{
       if(!el.isConnected)return;
       el.innerHTML=[['kcal','Calories'],['protein','Protein'],['carbs','Carbs'],['fat','Fat']].map(([key,label])=>
         '<tr><th>'+label+'</th>'+pair.map(n=>'<td>'+(n?.complete&&Number.isFinite(n.totals[key])?Math.round(n.totals[key])+(key==='kcal'?' kcal':' g'):'—')+'</td>').join('')+'</tr>').join('');
       if(pair.some(n=>!n?.complete))el.closest('table').insertAdjacentHTML('afterend','<small>— Nutrition unavailable</small>');
     });
   }
 },{root:dialog.querySelector('.swap-track')});
 dialog.querySelectorAll('[data-compare]').forEach(el=>observer.observe(el));
 dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
}
function renderRecipes(snapshot=false){
  if(!snapshot)UX.index().then(()=>{if(view==='recipes')suggestRecipes();});
  if(!snapshot){
    screen.innerHTML=heading(library.saved?'Saved recipes':library.meal?cap(library.meal):'Explore recipes','')+(library.meal?button('All recipes','md-meal','ghost small','back'):'')+
      '<div class="filter-row"><div class="quick-search"><input class="control" type="search" id="search" maxlength="100" autocomplete="off" enterkeyhint="search" aria-controls="quick-results" aria-label="Search recipes" placeholder="Recipe or ingredients" value="'+esc(library.q)+'"><div id="quick-results" hidden></div></div>'+
      '<select class="control" id="cuisine" aria-label="Filter cuisine"><option value="">All cuisines</option>'+['Emirati','Arab','South Asian','Turkish'].map(c=>'<option '+(c===library.cuisine?'selected':'')+'>'+c+'</option>').join('')+'</select>'+
      '<select class="control" id="diet" aria-label="Filter diet"><option value="">All diets</option>'+['Vegan','Vegetarian','Pescatarian','Non-vegetarian'].map(d=>'<option '+(d===library.diet?'selected':'')+'>'+d+'</option>').join('')+'</select>'+
      button(library.saved?'Show all':'Saved recipes','saved','ghost','heart')+'</div>'+(library.saved?'':cuisineTiles())+'<div id="recipe-results" aria-live="polite"></div>';
  }
  const holder=$('#recipe-results');if(!holder)return;syncCuisineTiles();
  const tiles=screen.querySelector('.cuisine-discover');if(tiles)tiles.hidden=!!library.q.trim();
  const shelf=library.saved?collectionBar():'';
  const rows=library.saved?savedMatches():library.rows;
  const empty=library.saved?(state.favorites.length?'No saved recipes match your search and filters.':'Save recipes you like to find them here.'):'No recipes matched. Try another search or filter.';
  holder.innerHTML=shelf+catalogueNotice()+recentRecipes()+restrictionsHint()+(library.saved?'<p class="saved-result-count">'+rows.length+' of '+state.favorites.length+' saved recipes</p>':'')+(library.error&&!library.saved?'<p role="alert" class="notice">'+esc(library.error)+'</p>':'')+
    (rows.length?'<div class="cards">'+rows.map(r=>'<article class="recipe-card"><img loading="lazy" src="'+cardPhoto(r)+'" alt=""><div class="recipe-card-body"><span class="meal-type">'+esc(r.cuisine)+'</span><h3>'+esc(recipeLabel(r.id,r.name))+'</h3>'+meta(r)+button(r.unavailable?'No longer published':'View recipe','recipe','ghost small','right','data-id="'+esc(r.id)+'"'+(r.unavailable?' disabled':''))+(library.saved?button(esc(collectionOf(r.id)||'+ Collection'),'collection-edit','ghost small shelf-edit','','data-id="'+esc(r.id)+'"'):'')+'</div></article>').join('')+'</div>':
    library.loading?skeleton('Loading recipes'):library.saved&&!state.favorites.length?emptyState(empty,'Explore recipes','open-recipes'):emptyState(empty,'Clear filters','clear-recipe-filters'))+
    (!library.saved&&library.next!==null?'<div class="more">'+button(library.loading?'Loading…':'More recipes','more','ghost','right',library.loading?'disabled':'')+'</div>':'');
  if(!library.loading)suggestRecipes();
}
async function loadRecipes(append=false){
  const seq=++recipeSequence;
  if(library.saved){
    library.loading=true;library.error='';renderRecipes(true);
    try{const data=await request('/api/saved-recipes?ids='+encodeURIComponent(state.favorites.map(r=>r.id).join(',')));
      if(seq===recipeSequence){const current=new Map(data.recipes.map(r=>[r.id,r]));state.favorites=state.favorites.map(r=>current.get(r.id)||{...r,unavailable:true});}
    }catch(error){if(seq===recipeSequence)library.error=error.message;}
    finally{if(seq===recipeSequence){library.loading=false;if(view==='recipes'){renderRecipes(true);suggestRecipes();}}}
    return;
  }
  library.loading=true;library.error='';
  if(!append){library.rows=[];library.next=null;library.recent=[];}
  renderRecipes(true);
  try{
    const q=new URLSearchParams({meal:library.meal||'',q:library.q,cuisine:library.cuisine,diet:library.diet,offset:String(append?library.next||0:0),...recipeRestriction()});
    const ids=(state.recentRecipeIds||[]).slice(0,10);
    const recent=new URLSearchParams({ids:ids.join(','),...recipeRestriction()});
    const [data,history]=await Promise.all([UX.expand(q,request,recipeRestriction()),!append&&ids.length&&!library.q?request('/api/saved-recipes?'+recent).catch(()=>null):null]);
    if(seq!==recipeSequence)return;
    library.rows=append?[...library.rows,...data.recipes]:data.recipes;library.next=data.next;
    if(!append)library.recent=history?.recipes||[];
  }catch(err){if(seq===recipeSequence)library.error=err.message;}
  finally{if(seq===recipeSequence){library.loading=false;if(view==='recipes'){renderRecipes(true);suggestRecipes();}}}
}
let storePriceState={key:'',data:null,error:'',loading:false,at:0},priceLocation='',priceRequestSequence=0,priceContext='',priceExpiryTimer;
function delivery(){return M?.active(state.profile);}
function priceInput(){const context=JSON.stringify([priceOwner(),state.profile.shop,state.profile.city,M?.identity(state.profile)]);if(priceContext!==context){priceContext=context;priceLocation='';}return {shop:state.profile.shop,city:state.profile.city,locationId:priceLocation,...M?.scope(state.profile),items:(state.result?.items||[]).filter(i=>i.packs>0).map(i=>({key:i.key,need:i.need,unit:i.unit}))};}
function priceKey(){return JSON.stringify([priceInput(),priceContext]);}
async function refreshStorePrices(force=false){
 if(!state.result)return;
 const input=priceInput(),key=priceKey();
 if(!force&&currentStorePrices()&&(storePriceState.loading||Date.now()-storePriceState.at<60000))return;
 const sequence=++priceRequestSequence;
 storePriceState={key,data:null,error:'',loading:true,at:Date.now()};if(view==='shopping')screen.innerHTML=shopping();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('/api/store-prices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:controller.signal});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Price records unavailable.');
  if(input.delivery&&(!data.delivery||data.locationId!==input.locationId||data.shop!==input.shop||data.city!==input.city))throw Error();
  if(!Array.isArray(data.items)||!Number.isInteger(data.matched))throw Error('Invalid price response.');
  if(input.delivery&&data.items.some(i=>i.guide||i.status==='recorded-price'&&(!input.locationId||!data.locationVerified||!(Date.parse(i.validUntil)>Date.now()))))throw Error();
  if(sequence===priceRequestSequence&&priceKey()===key&&storePriceState.key===key){
    storePriceState={key,data,error:'',loading:false,at:Date.now()};clearTimeout(priceExpiryTimer);
    const expiry=Math.min(...data.items.filter(i=>i.status==='recorded-price'||i.guide).map(i=>Date.parse(i.guide?.validUntil||i.validUntil)).filter(Number.isFinite));
    if(Number.isFinite(expiry))priceExpiryTimer=setTimeout(()=>{if(storePriceState.key!==key||sequence!==priceRequestSequence)return;storePriceState={key,data:null,error:'Price records expired. Check again for dated prices.',loading:false,at:0};if(view==='shopping')refreshStorePrices(true);else if(delivery()&&['home','week'].includes(view))render();},Math.max(1,expiry-Date.parse(data.calculatedAt)));
  }
 }catch{if(sequence===priceRequestSequence&&storePriceState.key===key)storePriceState={key,data:null,error:'Price records could not be checked. Catalogue estimates are shown.',loading:false,at:Date.now()};}
 finally{clearTimeout(timer);if(input.delivery&&sequence===priceRequestSequence&&priceKey()===key&&['home','week'].includes(view))render();
  if(view==='shopping'&&priceKey()===key){
   screen.innerHTML=shopping();
   if(sequence===priceRequestSequence)checkProduce();
  }}
}
// Limit automatic matches to the exact ingredient identities and units in the catalogue.
const luluProduceNames=new Map([
 ['carrot',/^carrots?$/i],['onion',/^onions?$/i],['pepper',/^bell pepper$/i],
 ['kg-f43412c70665',/^green bell pepper \(capsicum\)$/i],['lemon',/^lemon$/i],
 ...['kg-b981e5a260df','kg-f370339ada05','beans'].map(id=>[id,/^green beans(?: \(french beans\))?$/i]),
 ...['cucumber','kg-8ce8bc528d64'].map(id=>[id,/^cucumber$/i]),
 ...['eggplant','kg-0a15368abfdb','kg-9988ed3c64cb'].map(id=>[id,/^(?:aubergine|brinjal|eggplant)$/i]),
 ...['tomato','kg-2ee50908bbed','kg-05f2678bd869'].map(id=>[id,/^tomato(?:es)?$/i])
]);
async function checkProduce(){
 const data=currentStorePrices()?.data;
 if(view!=='shopping'||!data||!luluCatalogueView()||!window.MealdayPricing)return;
 const pending=await window.MealdayPricing.matches(shoppingItems().filter(i=>!state.checked.includes(i.key)),state.profile,data,luluProduceNames);
 if(pending.length&&view==='shopping'&&data===currentStorePrices()?.data&&luluCatalogueView())return window.MealdayLuluPrices?.check(pending);
}
function currentStorePrices(){
 if(storePriceState.key!==priceKey())return null;
 if(storePriceState.data?.delivery&&storePriceState.data.items.some(i=>i.status==='recorded-price'&&!(Date.parse(i.validUntil)>Date.now())))return null;
 return storePriceState;
}
function priceMoney(value){return Number(value).toFixed(2);}
function storePricePanel(){
 const status=currentStorePrices(),data=status?.data;
 let copy=status?.loading?'Checking product-price records…':status?.error||'No checked product prices for this store and city. Catalogue estimates are shown.';
 if(data?.status==='no-purchases')copy='No products need buying.';
 else if(data?.status==='choose-location')copy='Choose the location these recorded prices apply to.';
 else if(data?.matched)copy=data.matched+' of '+data.totalLines+' items have reviewed prices. This is not a live checkout quote.';
 if(data?.items.some(i=>i.guide))copy='Dated pack estimates only. Check local stock and prices before buying.';
 if(luluCatalogueView())copy='The LuLu subtotal includes matched online packs only. Check final prices and delivery fees at checkout.';
 if(delivery())copy=status?.loading?'Checking delivery prices…':status?.error?'Delivery prices unavailable.':M.copyForDelivery(data);
 const total=data?.recordedSubtotal;
 const location=delivery()?'':(data?.locations?.length>1||data?.locations?.length&&!data.locationName)?'<label class="field">Price location<select id="store-price-location" class="control"><option value="">Choose location</option>'+data.locations.map(l=>'<option value="'+esc(l.id)+'" '+(l.id===priceLocation?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select></label>':data?.locationName?'<p>'+esc(data.locationName)+' · '+esc(data.city)+'</p>':'';
 return '<section class="surface-card store-prices" aria-label="Supermarket price records"><h2>Supermarket price records</h2><p class="store-price-status" role="status">'+esc(copy)+'</p>'+location+(total!==null&&total!==undefined?'<p class="recorded-price-total"><strong>AED '+priceMoney(total)+'</strong> · recorded product subtotal</p>':data?.matched?'<p class="known-price-subtotal">AED '+priceMoney(data.knownSubtotal)+' · matched items only</p>':'')+'<p>Checkout totals, delivery availability and fees are unverified. Extra groceries are unpriced.</p>'+button(status?.loading?'Checking…':'Check price records','check-store-prices','ghost small','refresh',status?.loading?'disabled':'')+'</section>';
}
function priceDate(value){return new Date(value).toLocaleString('en-AE',{timeZone:'Asia/Dubai',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' UAE';}
function storePriceRow(item){
 const record=currentStorePrices()?.data?.items.find(r=>r.key===item.key);
 if(record?.guide){
  const g=record.guide;
  return '<div class="store-product-record"><a href="'+esc(g.url)+'" target="_blank" rel="noopener noreferrer">'+esc(g.source)+'</a> · '+esc(g.date)+'<br>'+esc(g.name)+' · '+g.packs+' × AED '+priceMoney(g.price)+'</div>';
 }
 if(record?.status==='recorded-price')return '<div class="store-product-record"><a href="'+esc(record.productUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(record.productName)+'</a><p>'+record.packs+' × '+esc(record.packLabel)+' · AED '+priceMoney(record.price)+' per pack</p><p>'+esc(record.quantityBasis)+'</p><small>Price checked '+esc(priceDate(record.checkedAt))+' · valid until '+esc(priceDate(record.validUntil))+'</small><small>Reported in stock'+(record.stockPacks===null?' · available quantity not confirmed':' · '+record.stockPacks+' packs reported')+' · <a href="'+esc(record.source.url)+'" target="_blank" rel="noopener noreferrer">'+esc(record.source.name)+'</a></small></div>';
 const reasons={'stale':'Price record expired.','out-of-stock':'Reported out of stock.','stock-unknown':'Availability not confirmed.','insufficient-stock':'Not enough stock reported.','ingredient-changed':'Ingredient match needs review.','price-overflow':'Price calculation needs review.','choose-location':'Choose a price location.','no-reviewed-match':'No reviewed product match.'};
 return '<div class="store-product-record catalogue-record"><small>'+esc((record?.status&&record.status!=='no-reviewed-match'?(reasons[record.status]||'Price record needs a recheck.'):'')+(record?.checkedAt?' Last observation '+priceDate(record.checkedAt):''))+'</small></div>';
}
function shoppingItems(){return (state.result?.items||[]).filter(i=>i.packs>0);}
function shoppingVisible(bought){return shoppingFilter==='all'||(shoppingFilter==='bought'?bought:!bought);}
function groceryGroupHeader(title, actions=''){
 return '<div class="grocery-group-head"><h3>'+esc(title)+'</h3>'+actions+'</div>';
}
const groceryPhotos=[
 [/^(?:red |white |yellow |brown )?onions?$/i,'onion'],[/green chill?i/i,'chilli'],[/^lemons?$/i,'lemon'],
 [/^(?:fresh )?garlic(?: cloves?)?$/i,'garlic'],[/^(?:fresh |red )?tomato(?:es)?$/i,'tomato'],
 [/^(?:fresh )?(coriander|cilantro)( leaves)?$/i,'coriander'],[/^(?:white |basmati |long grain )?rice$/i,'rice'],
 [/^(?:large |medium |brown )?eggs?$/i,'egg'],[/chicken breast/i,'chicken'],[/^(?:fresh )?ginger$/i,'ginger'],
 [/^potato(?:es)?$/i,'potato'],[/^carrots?$/i,'carrot'],[/^cucumbers?$/i,'cucumber'],
 [/^broccoli/i,'broccoli'],[/red lentils/i,'lentil'],[/^bananas?$/i,'banana']
];
function groceryPhoto(name){
 const photo=groceryPhotos.find(([pattern])=>pattern.test(name));
 return photo?'/groceries/'+photo[1]+'.webp':ingredientPicture(name);
}
const ingredientTilesUrl='/ingredient-tiles.js';
let groceryTiles;
function groceryThumbnail(name,product){
 const src=product?.image||groceryPhoto(name);
 const useTile=!product?.image&&src.startsWith('/ingredients/');
 if(useTile&&!groceryTiles){
   groceryTiles=import(ingredientTilesUrl).then(module=>{
     groceryTiles=module;
     for(const img of screen.querySelectorAll('[data-grocery-photo]')){
       const thumb=module.photoTile(img.dataset.groceryPhoto);
       if(thumb)img.outerHTML=thumb;
     }
   }).catch(()=>{groceryTiles=null;});
 }
 const tile=useTile&&groceryTiles?.photoTile?.(name);
 const fallback=useTile&&!groceryTiles?.photoTile?' data-grocery-photo="'+esc(name)+'"':'';
 return tile||'<img class="ingredient-image" alt="" src="'+esc(src)+'"'+fallback+' width="30" height="30" loading="lazy" decoding="async">';
}
function groceryQuote(){
 if(selectedReviewStore()!==qualityFoodName)return null;
 if(storePricing)return getStoreBasket();
 loadStorePricing().then(()=>{
   if(view==='shopping'&&selectedReviewStore()===qualityFoodName)screen.innerHTML=shopping();
 }).catch(()=>{});
 return null;
}
function groceryProduct(cart,item){
 if(!cart||cart.loading)return null;
 const index=cart.ingredients.findIndex(i=>item.key!=null?i.key===item.key:i.id===item.id&&i.key==null);
 const row=cart.rows.find(r=>r.indices.includes(index));
 if(!row||row.status!=='ready'||!row.count)return null;
 const packs=row.mix||[row];
 const product=packs[0]?.option;
 if(!product)return null;
 return {image:product.image,label:packs.map(p=>p.count+' × '+(p.option.variant||p.option.name)).join(' + '),
   price:row.indices[0]===index?packs.reduce((sum,p)=>sum+p.count*p.option.cents,0)/100:null,shared:row.indices.length>1};
}
// Private shelf prices stay on this device. They never enter shared store records.
function priceOwner(){
 const {account,status}=cloudBackup.info();
 if(account?.id)return account.id;
 if(status==='checking'){try{return JSON.parse(localStorage.getItem('mealday.cloud.v1'))?.owner||'guest';}catch{}}
 return 'guest';
}
M?.setOwner(priceOwner);
const priceStorage=()=> 'mealday.local-packs.v1.'+priceOwner();
const packId=i=>JSON.stringify([state.profile.shop,state.profile.city,M?.identity(state.profile)||priceInput().locationId||priceInput().branchId||'',i.key,i.name,i.unit]);
const editableStore=()=>retailers.has(state.profile.shop)&&state.profile.shop!==qualityFoodName;
const dayMs=86400000;
let packExpiryTimer;
function localPacks(){
 try{
  const data=JSON.parse(localStorage.getItem(priceStorage())||'{}'),now=Date.now();
  return Object.fromEntries(Object.entries(data).filter(([,r])=>r&&(!r.offer||r.offer.session===M?.pinSession&&r.offer.expires>now)&&r.at<=now&&now-r.at<dayMs&&Number.isSafeInteger(r.cents)&&r.cents>0&&r.cents<=1e7&&Number.isFinite(r.pack)&&r.pack>=0.001&&r.pack<=1e6));
 }catch{return {};}
}
function localPack(item){
 if(!editableStore())return null;
 const row=localPacks()[packId(item)];
 if(!row)return null;
 const packs=Math.ceil(Math.ceil(item.need*1e6-1e-7)/Math.round(row.pack*1e6));
 if(!Number.isSafeInteger(packs*row.cents))return null;
 return {...row,packLabel:quantity(row.pack)+' '+item.unit,packs,subtotal:packs*row.cents/100};
}
function savePacks(entries){
 const data=localPacks();
 for(const {item,price,pack,offer} of entries){
  const key=packId(item);
  if(price===null)delete data[key];
  else{
   const cents=Math.round(price*100);
   if(!Number.isFinite(pack)||pack<0.001||pack>1e6||!Number.isInteger(cents)||cents<1||cents>1e7||Math.abs(price*100-cents)>1e-7)return notify('Check the pack size and AED amount.');
   data[key]={pack,cents,at:Date.now(),offer};
  }
 }
 try{localStorage.setItem(priceStorage(),JSON.stringify(data));}catch{return notify('Can’t save prices on this device.');}
 dialog.close();screen.innerHTML=shopping();
 if(entries.some(r=>r.offer)&&!currentStorePrices())refreshStorePrices();
}
function editPack(item){
 const identity=packId(item),owner=priceOwner();
 const current=()=>view==='shopping'&&priceOwner()===owner&&identity===packId(item)&&shoppingItems().some(r=>r.key===item.key&&r.need===item.need);
 const online=luluCatalogueView();
 M.edit({item,local:localPack(item),p:state.profile,current,onlineView:online,pin:currentStorePrices()?.data?.pinLookup,
  link:retailers.get(state.profile.shop),dialog,openDialog,priceMoney,priceDate,esc,button,savePacks});
}
// Shared price suggestions require confirmation and must match the active list.
function sharedPacks(){
 const params=new URLSearchParams(location.search);
 if(delivery()||!editableStore()||params.get('shop')!==state.profile.shop)return [];
 const seen=new Set(),entries=[];
 for(const value of params.getAll('pack').slice(0,10)){
  const [id,unit,size,price]=value.split(',');
  const item=shoppingItems().find(i=>i.key===id&&i.unit===unit&&i.pack===Number(size));
  if(!item||seen.has(id)||!/^\d{1,5}(\.\d{1,2})?$/.test(price)||Number(price)<=0)continue;
  entries.push({item,pack:item.pack,price:Number(price)});seen.add(id);
 }
 return entries;
}
function previewPacks(){
 const entries=sharedPacks(),owner=priceOwner(),key=priceKey();
 if(!entries.length)return;
 openDialog('Review your prices',state.profile.shop+' · '+state.profile.city,
 entries.map(({item,pack,price})=>'<p>'+esc(item.name)+' · '+quantity(pack)+' '+esc(item.unit)+' <strong>AED '+priceMoney(price)+'</strong></p>').join('')+
 '<p class="subtle">Shared prices are unverified. Confirm the amounts at your store. Saved here for 24 hours.</p>'+
 button('Save my prices','confirm-packs','green wide'));
 dialog.querySelector('[data-action="confirm-packs"]').onclick=()=>{
  if(view!=='shopping'||owner!==priceOwner()||key!==priceKey()){dialog.close();return;}
  const url=new URL(location.href);url.searchParams.delete('pack');url.searchParams.delete('shop');history.replaceState(history.state,'',url);
  savePacks(entries);
 };
}

function luluCatalogueView(){
 const data=currentStorePrices()?.data;
 return !delivery()&&state.profile.shop==='LuLu'&&!priceInput().branchId&&!data?.branch?.id&&!priceInput().locationId&&!data?.locationId&&!data?.locations?.length;
}
function deliveryLine(i){
 const line=currentStorePrices()?.data?.items.find(l=>l.key===i.key&&l.status==='recorded-price');
 return localPack(i)||line;
}
function groceryTotal(cart){
 if(delivery())return M.deliveryTotal(shoppingItems(),state.extraGroceries||[],state.checked,deliveryLine);
 if(luluCatalogueView()){
  const remaining=shoppingItems().filter(i=>!state.checked.includes(i.key));
  const count=remaining.length+(state.extraGroceries||[]).filter(i=>!i.checked).length;
  const prices=remaining.map(i=>window.MealdayLuluPrices?.choice(i.key)?.quote?.subtotal).filter(Number.isFinite);
  return ['Subtotal · '+prices.length+'/'+count+' priced',prices.length?prices.reduce((sum,amount)=>sum+Math.round(amount*100),0):null];
 }
 if(cart&&!cart.loading&&cart.quote.items){
   return [cart.quote.missing?'Matched subtotal':'Product subtotal',cart.quote.subtotal];
 }
 let cents=0,missing=(state.extraGroceries||[]).some(x=>!x.checked),estimated=false,priced=0;
 const records=currentStorePrices()?.data?.items||[];
 for(const item of shoppingItems()){
   if(state.checked.includes(item.key))continue;
   const local=localPack(item);
   const line=records.find(r=>r.key===item.key);
   const checked=line?.status==='recorded-price'?line:null;
   const amount=local?.subtotal??checked?.subtotal??line?.guide?.subtotal??(item.storeReference||item.branchReference||item.onlineExpiry?null:item.cost);
   if(!Number.isFinite(amount)){missing=true;continue;}
   if(!local&&!checked)estimated=true;
   cents+=Math.round(amount*100);priced++;
 }
 return [priced?(estimated?'Est. ':'')+(missing?'subtotal':'total'):'Price pending',priced?cents:null];
}
function groceryBar(cart,store){
 const ar=document.documentElement.lang==='ar';
 const quality=store===qualityFoodName;
 const status=quality&&cart?storePricing.checkoutStatus(cart,ar):null;
 const [caption,cents]=status?[status.caption,status.cents]:quality?[qualityFoodName,null]:groceryTotal(cart);
 const direct=quality&&(status?.direct??true);
 const title=status?.title||(quality?'Open cart':'Shop ingredients');
 const shopLabel=quality&&ar?title+' QualityFood':direct?'Checkout at QualityFood':'Shop at '+esc(store);
 return `<div class="grocery-sticky"><aside class="grocery-bar">
   <div aria-live="polite" class="grocery-amount"><span>${caption}</span><strong>${cents===null?'—':'AED '+priceMoney(cents/100)}</strong></div>
   ${button(title,direct?'order-week':'shop-week','grocery-shop-week','shopping','aria-label="'+shopLabel+'"')}</aside></div>`;
}
window.MealdayLuluPrices?.setPricing({
  personal:key=>{const item=shoppingItems().find(i=>i.key===key);return item&&localPack(item);},
  catalogue:luluCatalogueView,
  refresh:checkProduce,
  eligible:()=>['shopping','shop-week'].includes(view)&&luluCatalogueView()
});
window.MealdayLuluPrices?.subscribe(()=>{
 const bar=screen.querySelector('.grocery-bar');
 if(!bar||view!=='shopping'||state.profile.shop!=='LuLu')return;
 const [label,cents]=groceryTotal(null);
 const amount=cents===null?'—':'AED '+priceMoney(cents/100);
 const caption=bar.querySelector('.grocery-amount span'),value=bar.querySelector('.grocery-amount strong');
 if(caption.textContent!==label)caption.textContent=label;
 if(value.textContent!==amount)value.textContent=amount;
});
function shopping(){
 const cart=groceryQuote();
 const items=shoppingItems(),extras=state.extraGroceries||[],total=items.length+extras.length;
 clearTimeout(packExpiryTimer);
 const nextExpiry=Math.min(...items.map(i=>{const r=localPack(i);return r?.offer?.expires??(r?r.at+dayMs:Infinity);}));
 if(Number.isFinite(nextExpiry))packExpiryTimer=setTimeout(()=>{if(view==='shopping')screen.innerHTML=shopping();else if(delivery()&&['home','week'].includes(view))render();else if(view==='shop-week'){leaveShopWeek?.();screen.replaceChildren();renderShopWeek();}},Math.max(1,nextExpiry-Date.now()+10));
 const bought=items.filter(i=>state.checked.includes(i.key)).length+extras.filter(i=>i.checked).length;
 const listActions='<div class="grocery-actions" role="group" aria-label="Share grocery list">'+
   button('','copy','grocery-copy','copy','aria-label="Copy list" title="Copy list"')+
   button('','shopping-share','grocery-share','exportList','aria-label="Share" title="Share list"')+'</div>';
 const groups=new Map();for(const item of items){const category=item.category||'Pantry';if(!groups.has(category))groups.set(category,[]);groups.get(category).push(item);}
 const ordered=[...groups].sort(([a],[b])=>((/vegetable/i.test(a)?0:/pantry|groc|grain/i.test(a)?1:2)-(/vegetable/i.test(b)?0:/pantry|groc|grain/i.test(b)?1:2)));
 let shown=0;
 const rows=ordered.map(([name,list])=>{
  const visible=list.filter(i=>shoppingVisible(state.checked.includes(i.key)));if(!visible.length)return '';
   const heading=groceryGroupHeader(name==='Vegetables'?'Fruit & veg':name==='Pantry'?'Herbs, spices & pantry':name,shown?'':listActions);
   shown+=visible.length;
  return '<section class="grocery-group">'+heading+'<div class="basket-items">'+visible.map(i=>{
   const record=currentStorePrices()?.data?.items.find(r=>r.key===i.key),recorded=record?.status==='recorded-price',checked=state.checked.includes(i.key);
   const product=checked?null:groceryProduct(cart,i);
   const local=localPack(i);
   const unpriced=(delivery()||luluCatalogueView())&&!local&&!recorded;
   const price=unpriced?null:local?local.subtotal:product?product.price:recorded?record.subtotal:record?.guide?.subtotal??(i.storeReference||i.branchReference||i.onlineExpiry?null:i.cost);
   const source=unpriced?'':local?.offer?'At pin':local?'Your price':delivery()&&recorded?'Zone price':product?(product.shared?'Shared pack':'QualityFood'):recorded?'Recorded':record?.guide?.branchId?'Branch est.':record?.guide?'Pack est.':i.storeReference||i.branchReference||i.onlineExpiry?'Recheck':'Est.';
   const packs=local?local.packs:recorded?record.packs:unpriced?i.packs:record?.guide?.packs??i.packs,pack=local?local.packLabel:recorded?record.packLabel:(!unpriced&&record?.guide?record.guide.packLabel:null)??quantity(i.pack)+' '+i.unit;
   const have=Number(i.have)||0,remaining=i.need,totalNeeded=i.required??remaining+have;
   const tag=editableStore()?'button':'span';
   const edit=editableStore()?' type="button" data-action="edit-pack" data-id="'+esc(i.key)+'" aria-label="Edit '+esc(i.name)+' price, '+(unpriced?'Check price':source+' '+(Number.isFinite(price)?'AED '+priceMoney(price):''))+'"':'';
   return '<div class="priced-grocery-item"><div class="basket-row '+(checked?'checked':'')+'"><input id="bought-'+esc(i.key)+'" aria-label="Bought '+esc(i.name)+'" type="checkbox" data-grocery="'+esc(i.key)+'" '+(checked?'checked':'')+'>'+groceryThumbnail(i.name,product)+'<label class="basket-copy" for="bought-'+esc(i.key)+'"><strong>'+esc(i.name)+'</strong><small class="basket-needed">('+quantity(remaining)+' '+esc(i.unit)+' needed)</small><small class="basket-quantities">Recipe '+quantity(totalNeeded)+' · At home '+quantity(have)+' · Needed '+quantity(remaining)+' '+esc(i.unit)+'</small><small class="basket-price-kind">'+(local?'Your price per pack · AED '+priceMoney(local.cents/100):recorded?'Recorded product price':delivery()?'Delivery price pending':record?.guide?'Dated pack estimate':i.storeReference?'Pack price needs a recheck':'Catalogue estimate')+'</small></label><span class="basket-buy-quantity">'+(product?esc(product.label):(packs>1?packs+' × ':'')+esc(pack))+'</span><'+tag+edit+' class="price" data-source="'+source+'">'+(Number.isFinite(price)?'AED '+priceMoney(price):unpriced?'Check price':product?'Included':'—')+'</'+tag+'></div>'+(local?'<div class="store-product-record">'+(local.offer?esc(local.offer.name)+' · QuickCommerceAPI':'Your price')+' · '+esc(priceDate(local.at))+'</div>':storePriceRow(i))+'</div>';
  }).join('')+'</div></section>';
 }).join('');
 const extraRows=extraGroceryList(cart,shown?'':listActions);shown+=extras.filter(i=>shoppingVisible(i.checked)).length;
 const tabs=[['all','All'],['todo','To buy'],['bought','Bought']].map(([id,label])=>button(label,'shopping-filter','shopping-tab'+(shoppingFilter===id?' selected':''),'','data-id="'+id+'" aria-pressed="'+(shoppingFilter===id)+'"')).join('');
 const emptyText=shoppingFilter==='bought'?'No items bought yet.':shoppingFilter==='todo'?'Everything is bought. You’re ready to cook!':state.result?'You have enough ingredients for your plan.':'Plan your meals to build a shopping list.';
 const store=state.profile.shop||'Any supermarket';
 const reviewStore=retailers.has(store)?store:qualityFoodName;
 const pricing=currentStorePrices()?.data;
 const [basketLabel,basketCents]=groceryTotal(cart);
 const planOnly=basketLabel==='Est. total'&&!pricing?.matched&&!pricing?.items.some(i=>i.guide)&&!items.some(i=>localPack(i));
 const toolsOpen=screen.querySelector('.list-tools')?.open;
 const logo=storeLogos[store];
 const scope=shoppingFilter==='all'?'This week':shoppingFilter==='todo'?'To buy':'Bought';
 const storeMarkup=logo?'<img src="/stores/'+logo+'.webp" alt="'+esc(store)+'">':icon('shopping');
 const filterActive=shoppingFilter!=='all'||shoppingPricesOpen;
 return '<div class="shopping-page clean-grocery-list '+(shoppingPricesOpen?'show-prices':'')+'">'+
  '<header class="grocery-header">'+button('','go-week','grocery-back','back','aria-label="Back to my week"')+
  '<div><p>'+scope+'</p><h1>Grocery list</h1></div>'+
  '<details class="list-tools" '+(toolsOpen?'open':'')+'><summary class="'+(filterActive?'filtered':'')+'" aria-label="More list options">•••</summary>'+
  '<div class="list-menu"><div class="shopping-tabs" role="group" aria-label="Filter shopping list">'+tabs+'</div>'+
  button(shoppingPricesOpen?'Hide price details':'Prices & product options','shopping-prices','ghost','','aria-expanded="'+shoppingPricesOpen+'"')+
  (bought<total?button(cart?.quote.canOpenDirect?'Review QualityFood products':'Order matched items at QualityFood',cart?.quote.canOpenDirect?'shop-week':'order-week','ghost','shopping'):'')+
  button('Shop or share','shop-share','ghost','share')+(state.result?button('Compare with my checkout','compare-checkout','ghost'):'')+
  '</div></details></header>'+
  (bought<total?groceryBar(cart,reviewStore):'')+
  '<div class="grocery-controls"><div class="grocery-store-picker" title="'+esc(store)+'">'+storeMarkup+
  '<i aria-hidden="true"></i><label hidden for="shopping-store">Supermarket</label>'+dropdown('shopping-store',supermarkets,store)+
  '<span class="grocery-done">'+bought+'/'+total+' done</span></div>'+
  button('Uncheck all','shopping-reset','shopping-reset','','aria-label="Reset bought items" '+(!bought?'disabled':''))+
  button('Add groceries','grocery-add','grocery-add','plus','aria-label="+ Add groceries"')+'</div>'+
  '<span class="shopping-progress-label" aria-live="polite">'+bought+' / '+total+' items bought</span><progress class="shopping-progress" value="'+bought+'" max="'+Math.max(1,total)+'" aria-label="Shopping progress"></progress>'+
  (bought<total?deliveryOptions(reviewStore===qualityFoodName):'')+
  (items.length?'<div class="market-tools">'+(M?.zoneControl(state.profile,pricing)||'')+(window.MealdayPricing?.controls(pricing?.branch,esc)||'')+button(currentStorePrices()?.loading?'Checking…':'Refresh prices','refresh-market','ghost small','refresh',currentStorePrices()?.loading?'disabled':'')+'</div>':'')+
  (sharedPacks().length?button('Review shared prices','review-packs','green wide'):'')+
  (!delivery()&&pricing?.status==='choose-location'&&!shoppingPricesOpen?button(esc(state.profile.city)+' · Choose price location','shopping-prices','ghost small'):'')+
  (shoppingFilter!=='all'?button('Show all items','shopping-filter','clear-list-filter','','data-id="all"'):'')+
  '<section class="shopping-list-card"><div class="shopping-groups">'+rows+extraRows+(!shown?emptyState(emptyText,'Add groceries','grocery-add'):'')+'</div></section>'+
  pantryUsedSummary(state.result)+
 (state.result?'<section class="shopping-price-area" aria-label="Grocery pricing"><div class="surface-card shopping-head"><div><p class="section-caption">'+esc(planOnly?'Planning catalogue estimate':basketLabel)+'</p><strong>'+(basketCents===null?'—':'AED '+priceMoney(basketCents/100))+'</strong><p class="subtle">'+esc(state.profile.shop)+' · '+esc(state.profile.city||'Dubai')+'<br>Delivery and checkout fees not included</p></div></div>'+storePricePanel()+'<details class="surface-card price-explanation"><summary>Estimate &amp; pack details</summary><p>Catalogue estimates use assumed pack prices. Reviewed products include their source and the date checked.</p></details></section>':'')+'</div>';

}
const retailers=new Map([
 [qualityFoodName,'https://www.qualityfood.ae/'],
 ['LuLu','https://gcc.luluhypermarket.com/en-ae/grocery/'],
 ['Carrefour','https://www.carrefouruae.com/mafuae/en/'],
 ['Spinneys','https://www.spinneys.com/en-ae/'],
 ['Waitrose','https://www.waitrose.ae/'],
 ['Union Coop','https://www.unioncoop.ae/'],
 ['Nesto','https://nestogroup.com/'],
 ['Choithrams','https://www.choithrams.com/'],
 ...quickStores,
 ['InstaShop','https://instashop.com/en-ae/vertical/grocery'],
]);
let shoppingRetailer=null;
function shopOrShare(){
 const retailer=shoppingRetailer||(retailers.has(state.profile.shop)?state.profile.shop:retailers.keys().next().value);
 const remaining=remainingGroceries();
 const count=remaining.length;
 const quality=retailer===qualityFoodName&&count>0;
 const ar=document.documentElement.lang==='ar';
 const openStore=quality?button(ar?'افتح سلة QualityFood':'Open QualityFood cart','order-week','green'):
   '<a class="button green" href="'+retailers.get(retailer)+'" target="_blank" rel="noopener noreferrer">Open '+esc(retailer)+'</a>';
 const hint=quality?(ar?'يؤكد QualityFood توفر المنتجات ورسوم التوصيل عند الدفع.':'QualityFood confirms stock and delivery fees at checkout.'):'Use your list to add items in the store. Check current prices and delivery with the retailer.';
 const productLinks=retailer==='LuLu'&&count?'<ul class="retailer-item-search">'+remaining.map(item=>
   '<li><span>'+esc(item.name)+'</span><a href="https://gcc.luluhypermarket.com/en-ae/list/?search_text='+esc(encodeURIComponent(item.name))+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc('Find '+item.name+' at LuLu')+'">Find at LuLu</a></li>').join('')+'</ul>':'';
 return '<section class="shop-share-page">'+button('Grocery list','go-shopping','ghost day-back','back')+
  '<header class="shop-share-hero"><h1>Shop or share</h1></header>'+
  '<article class="surface-card shopping-together"><img src="/chef.png" alt="" width="60" height="73"><div><h2>Shopping together?</h2><p>Share your grocery list with someone.</p>'+button('Share grocery list','shopping-share','ghost small','share')+'</div></article>'+
  '<section class="surface-card retailer-card"><h2>Choose a store</h2><p>'+count+' '+(count===1?'item':'items')+' left to buy · '+esc(state.profile.city)+'</p>'+
  '<div class="retailer-grid" role="group" aria-label="Grocery stores">'+[...retailers.keys()].map(name=>button(esc(name),'retailer','ghost','','data-id="'+esc(name)+'" aria-pressed="'+(name===retailer)+'"')).join('')+'</div>'+
  '<div class="retailer-actions">'+button('Copy list','copy','ghost','copy')+openStore+'</div>'+
  '<p class="quick-help">'+hint+'</p>'+productLinks+'</section></section>';
}
function openCheckoutComparison(){
  openDialog('Compare with my checkout',delivery()?.label||'Enter your retailer’s total. Saving is optional.',
    '<form id="checkout-comparison"><p>Enter the full week’s groceries for this store. Exclude unrelated purchases and put delivery fees below.</p>'+
    '<label class="field">Retailer grocery subtotal (AED)<input class="control" type="number" name="subtotal" min="0" max="50000" step=".01" required></label>'+
    '<label class="field">Delivery and checkout fees (AED)<input class="control" type="number" name="fees" min="0" max="10000" step=".01" placeholder="0"></label>'+
    (window.MealdayPricing?.fields(state,priceInput().locationId)||'')+
    '<button type="submit" class="button green wide">Compare totals</button><p><output aria-live="polite"></output></p></form>');
}
function addGrocery(){
 return '<section class="add-grocery-page"><header class="add-grocery-header">'+button('','grocery-cancel','grocery-back','back','aria-label="Back to grocery list"')+'<h1>Add groceries</h1></header><form id="extra-grocery-form"><label class="field" for="grocery-item">Item</label><input id="grocery-item" class="control" name="item" required maxlength="80" placeholder="e.g. Bananas" autocomplete="off"><label class="field" for="grocery-quantity">Quantity (optional)</label><input id="grocery-quantity" class="control" name="quantity" maxlength="80" placeholder="e.g. 2 lb" autocomplete="off"><button class="button green wide" type="submit" disabled>Add to list</button></form></section>';
}
function extraGroceryList(cart,actions){
 const items=(state.extraGroceries||[]).filter(i=>shoppingVisible(i.checked));
 if(!items.length)return '';
 const rows=items.map(i=>{
   const product=i.checked?null:groceryProduct(cart,i);
   const price=product?(product.price===null?'Included':'AED '+priceMoney(product.price)):'—';
   return `<div class="priced-grocery-item"><label class="basket-row ${i.checked?'checked':''}">
     <input aria-label="Bought ${esc(i.name)}" type="checkbox" data-extra="${esc(i.id)}" ${i.checked?'checked':''}>
     ${groceryThumbnail(i.name,product)}
     <span class="basket-copy"><strong>${esc(i.name)}</strong></span>
     <span class="basket-buy-quantity">${esc(product?.label||i.quantity||'Extra item')}</span>
     <span class="price" data-source="${product?'QualityFood':'Unpriced'}">${price}</span>
   </label></div>`;
 }).join('');
 return '<section class="grocery-group extra-groceries">'+groceryGroupHeader('Extra essentials',actions)+'<div class="basket-items">'+rows+'</div></section>';
}
function groceryListText(){
 const lines=shoppingItems().map(i=>{
  const choice=window.MealdayLuluPrices?.choice(i.key),r=currentStorePrices()?.data?.items.find(x=>x.key===i.key),mark=state.checked.includes(i.key)?'[x] ':'[ ] ';
  const local=localPack(i);
  if(local&&!choice?.quote)return mark+i.name+' — '+local.packs+' × '+local.packLabel+' ('+state.profile.shop+', your price AED '+priceMoney(local.subtotal)+')';
  if(luluCatalogueView()&&!choice?.quote){
    const pack=choice?.choosePacks&&choice.products[0];
    return mark+i.name+' — '+quantity(i.need)+' '+i.unit+(pack?' needed · AED '+priceMoney(pack.price)+' per '+pack.packLabel+' · select packs':' · check price at LuLu');
  }
  if(r?.guide&&!choice?.quote)return mark+r.guide.name+' — '+r.guide.packs+' × '+r.guide.packLabel+' (pack estimate AED '+priceMoney(r.guide.subtotal)+')';
  if(choice?.quote){const p=choice.products[0];return mark+i.name+' — '+choice.quote.packs+' × '+p.packLabel+' ('+p.name+', LuLu UAE online AED '+priceMoney(choice.quote.subtotal)+', retrieved '+choice.checkedAt+')';}
  if((i.branchReference||i.storeReference||i.onlineExpiry)&&r?.status!=='recorded-price')return mark+i.name+' — '+quantity(i.need)+' '+i.unit+' · Check price';
  return mark+(r?.status==='recorded-price'?i.name+' — '+r.packs+' × '+r.packLabel+' ('+r.productName+', recorded AED '+priceMoney(r.subtotal)+', checked '+r.checkedAt+')':i.name+' — '+i.packs+' × '+i.pack+' '+i.unit+' (catalogue estimate AED '+priceMoney(i.cost)+')');
 });
 for(const i of state.extraGroceries||[])lines.push((i.checked?'[x] ':'[ ] ')+i.name+(i.quantity?' — '+i.quantity:'')+' (extra item, unpriced)');
 return 'Mealday shopping list\n'+lines.join('\n');
}
async function shareGroceries(){
 const text=groceryListText();
 try{if(navigator.share){await navigator.share({title:'Mealday shopping list',text});return;}}catch(e){if(e.name==='AbortError')return;}
 try{if(window.MealdayAndroid)window.MealdayAndroid.copy(text);else await navigator.clipboard.writeText(text);notify('Grocery list copied.');}catch{openDialog('Share grocery list','Copy your list below.','<textarea class="control" rows="12" readonly aria-label="Grocery list to share">'+esc(text)+'</textarea>');}
}
let kitchenTab='home',kitchenQuery='',kitchenLoadError='';
const kitchenOrder=['bakingpowder','beef','besan','bread','brownlentils','bulgur','bzar','cardamom','carrot','cheese'];
const markedPantry=()=>Array.isArray(state.pantryMarked)?state.pantryMarked:[];
const dislikedPantry=()=>Array.isArray(state.profile.dislikedIngredients)?state.profile.dislikedIngredients:[];
const atHome=id=>state.pantry[id]>0||markedPantry().includes(id);
function kitchenRows(){
 const data=options?.pantry;
 if(!data)return kitchenLoadError?'<p class="kitchen-empty" role="status">Could not load ingredients. '+button('Try again','kitchen-retry','ghost small')+'</p>':'<p class="kitchen-empty" role="status">Loading ingredients…</p>';
 const query=kitchenQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matches=data.filter(i=>query.every(word=>(i.name+' '+i.id+' '+(languages.ingredient?.(i.name)||'')).toLowerCase().includes(word)));
 if(!matches.length)return '<p class="kitchen-empty" role="status">No ingredients match your search.</p>';
 const rank=id=>kitchenOrder.includes(id)?kitchenOrder.indexOf(id):kitchenOrder.length;
 return matches.sort((a,b)=>rank(a.id)-rank(b.id)).map(i=>{
  const home=kitchenTab==='home', checked=home?atHome(i.id):dislikedPantry().includes(i.id);
  const amount=state.pantry[i.id],saved=home&&checked;
  const hint=saved?(amount>0?quantity(amount)+' '+i.unit+' at home':'Amount not set'):(i.pack>0?quantity(i.pack)+' '+i.unit:i.unit);
  const label=(home?'At home: ':"Don’t like: ")+i.name;
  return '<div class="kitchen-item"><label class="kitchen-item-main"><input type="checkbox" aria-label="'+esc(label)+'" data-kitchen-item="'+esc(i.id)+'" '+(checked?'checked ':'')+(busy?'disabled':'')+'><img src="'+ingredientPicture(i.name)+'" alt="" width="30" height="30" loading="lazy" decoding="async"><span><strong>'+esc(i.name)+'</strong><small>'+esc(hint)+'</small></span></label>'+
    (saved?button(amount>0?'Edit':'Set amount','kitchen-amount','ghost small','', 'data-id="'+esc(i.id)+'" aria-label="'+esc('Set amount for '+i.name)+'"'):'')+'</div>';
 }).join('');
}
function pantry(){
  const count=new Set([...Object.keys(state.pantry).filter(id=>state.pantry[id]>0),...markedPantry()]).size;
  const canCarryOver=Boolean(state.result?.plan?.length&&leftoverRows().length);
  const home=kitchenTab==='home';
  return '<section class="kitchen-page"><header class="kitchen-head"><div>'+heading('My kitchen','')+'</div>'+
    (canCarryOver?button('','review-leftovers','ghost icon-only kitchen-rollover','week','aria-label="Update pantry for next week" title="Update pantry for next week"'):'')+'</header>'+
    '<div class="md-pantry"><div class="kitchen-summary">'+icon('Refrigerator')+'<div><strong>'+count+' '+(count===1?'ingredient':'ingredients')+' at home</strong><p>Add amounts to deduct them from your grocery list.</p></div></div>'+
    (home?kitchenTools.notice(state,true)+button('Find a dinner','pantry-dinners','green wide','plate'):'')+
    '</div><div class="kitchen-links">'+button('Fridge photo','fridge-photo','ghost')+button('Scan a meal','kitchen-scan','ghost')+button('Cooking history','go-history','ghost')+'</div><div class="kitchen-tabs" role="group" aria-label="Kitchen lists">'+button('At home','kitchen-tab','kitchen-tab','','data-id="home" aria-pressed="'+home+'"')+
    button('Don’t like','kitchen-tab','kitchen-tab','','data-id="dislike" aria-pressed="'+!home+'"')+'</div>'+
    '<p class="kitchen-hint">'+(home?'Select ingredients. Add amounts if you know them.':'Select ingredients to leave out of new plans and swap suggestions.')+'</p>'+
    '<label class="kitchen-search-label" for="kitchen-search">Find an ingredient</label><input class="control kitchen-search" id="kitchen-search" type="search" autocomplete="off" maxlength="100" placeholder="Rice, eggs, tomatoes…" value="'+esc(kitchenQuery)+'">'+
    '<div id="kitchen-results" aria-label="Ingredients">'+kitchenRows()+'</div></section>';
}
async function loadKitchenOptions(){
 try{options??=await request('/api/options');kitchenLoadError='';}
 catch(err){kitchenLoadError=err.message;}
 if(view==='pantry')render();
}
function kitchenRenderFocus(id){
 if(view!=='pantry')return;
 render();
 Array.from(screen.querySelectorAll('[data-kitchen-item]')).find(input=>input.dataset.kitchenItem===id)?.focus({preventScroll:true});
}
function kitchenAmount(id){
 const ingredient=options?.pantry.find(i=>i.id===id);
 if(!ingredient||busy)return;
 const amount=state.pantry[id];
 openDialog(ingredient.name,'Enter what you have at home. Only a confirmed amount is deducted from your grocery list.',
  '<form id="kitchen-amount-form" data-id="'+esc(id)+'"><label class="field">Amount ('+esc(ingredient.unit)+')<input class="control" type="number" name="amount" min=".01" max="100000" step=".01" inputmode="decimal" placeholder="e.g. 250" value="'+esc(amount??'')+'" required></label>'+kitchenTools.dateField(id)+'<div class="kitchen-amount-actions"><button type="submit" class="button green wide">Save amount</button>'+
  (amount>0?'':button('Add without amount','kitchen-no-amount','ghost wide','','data-id="'+esc(id)+'"'))+'</div></form>');
 dialog.querySelector('input')?.focus();
}
function saveExpiry(id,remove=false){
 const date=remove?'':dialog.querySelector('[name=expiry]')?.value;
 if(!kitchenTools.save([{id,date,name:options?.pantry.find(i=>i.id===id)?.name||id}]))notify('Could not save expiry dates.');
}
function markKitchenItem(id){
 if(busy)return;
 if(!atHome(id)&&new Set([...Object.keys(state.pantry),...markedPantry()]).size>=100){notify('Choose up to 100 pantry ingredients.');return;}
 state.pantryMarked=[...new Set([...markedPantry(),id])];
 saveExpiry(id);persist();dialog.close();kitchenRenderFocus(id);notify('Added to your kitchen. No amount deducted.');
}
async function changePantry(id,amount,changes=[{id,amount}]){
  if(busy)return false;
  const next={...state.pantry};
  for(const item of changes){if(item.amount===0)delete next[item.id];else next[item.id]=item.amount;}
  const marks=markedPantry().filter(key=>!changes.some(x=>x.id===key));
  if(new Set([...Object.keys(next),...marks]).size>100){notify('Choose up to 100 pantry ingredients.');return false;}
  busy=true;
  try{
    const previous=state;
    let ledger=previous.pantryDinners;
    if(ledger){const {recountStock}=await import(allocationUrl);for(const item of changes)ledger=recountStock(ledger,item.id,next);}
    const allocation=await allocated(next,ledger);
    const result=previous.result?await request('/api/quote',{profile:previous.profile,pantry:next,plan:previous.result.plan},false,ledger):null;
    if(state!==previous)throw Error('Your kitchen changed. Open the ingredient and try again.');
    if(result){confirmRecipeVersions(previous.result,result);result.pricingMode ||= 'estimate';}
    state={...state,pantryDinners:ledger,extraGroceries:allocation.extras,checked:result?keepChecked(state.result,result,state.checked):[],pantry:next,pantryMarked:marks,result};
    if(!amount)saveExpiry(id,true);persist();notify(amount?'Pantry saved.':'Ingredient removed.');return true;
  }catch(err){notify(err.message);return false;}
  finally{busy=false;kitchenRenderFocus(id);}
}
function recipeHash(id,visual){return '#'+(visual==='ingredients'?'ingredients':'recipe')+'/'+encodeURIComponent(id);}
async function readRecipe(id){
  const path='/api/recipe/'+encodeURIComponent(id);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  let missing=false;
  try{
    const response=await fetch(path,{credentials:'omit',cache:'no-cache',signal:controller.signal});
    missing=response.status===404;
    if(response.ok){
      const recipe=await response.json();
      if(recipe.id===id&&Array.isArray(recipe.items)&&Array.isArray(recipe.steps))return {recipe,live:true};
    }
  }catch{}finally{clearTimeout(timer);}
  if(missing)throw Error('This recipe is no longer available.');
  try{return {recipe:await request(path,undefined,true),live:false};}
  catch{throw Error('Couldn’t reach Mealday, and this recipe is unavailable offline. Try again when connected.');}
}
const recipePosterUrl='/recipe-poster.js?v=ar1';
let recipePoster;
async function showRecipe(id,initialVisual){
  const active=++recipeSequenceId,origin=view;
  const cached=!initialVisual&&['week','day','home'].includes(origin)?state.result?.recipes?.[id]:null;
  const saved=recipeNeedsCorrection(id,cached?.baseRecipeId)&&cached?.ingredientRevision!==currentRecipeRevision?null:cached;
  if(origin!=='recipe'){
    recipeOrigin=initialVisual?(history.state?.mealdayOrigin?.view||origin):origin;
    recipeScroll=initialVisual?(history.state?.mealdayOrigin?.scroll||0):window.scrollY;
  }
  if(!initialVisual){
    if(origin!=='recipe'){
      history.replaceState(history.state,'','#'+origin);
      history.pushState({mealdayOrigin:{view:origin,scroll:recipeScroll,day}},'',recipeHash(id,'dish'));
    }else history.replaceState(history.state,'',recipeHash(id,'dish'));
  }
  detail=null;
  recipeLoadError='';
  recipeVisual=initialVisual||'dish';
  setView('recipe',false);
  try{
    if(recipeOnHold(id,saved?.baseRecipeId))throw Error('This recipe is paused for ingredient review.');
    const poster=recipePoster?Promise.resolve(recipePoster):import(recipePosterUrl).catch(()=>null);
    const {recipe,live}=saved?{recipe:saved,live:false}:await readRecipe(id);
    if(active!==recipeSequenceId||view!=='recipe')return;
    if(typeof Image==='function'){const hero=new Image();hero.fetchPriority='high';hero.src=photo(recipe);}
    const module=await poster;
    if(module&&!recipePoster){recipePoster=module;recipePoster.registerIngredientPoster();}
    if(active!==recipeSequenceId||view!=='recipe')return;
    if(recipeOnHold(recipe.id,recipe.baseRecipeId)||(recipeNeedsCorrection(recipe.id,recipe.baseRecipeId)&&recipe.ingredientRevision!==currentRecipeRevision))throw Error('This recipe is paused for ingredient review.');
    if(live)lastCatalogueMode='live';
    detail=recipe;
    state.recentRecipeIds=[id,...(state.recentRecipeIds||[]).filter(x=>x!==id)].slice(0,10);persist();
    if(cookingHistory.events.some(e=>e.recipeId===recipe.id&&!e.name)){cookingHistory={...cookingHistory,events:cookingHistory.events.map(e=>e.recipeId===recipe.id?{...e,name:recipe.name}:e)};persistHistory();}
    detailTab='ingredients';
    guidedStep=pausedStep=null;
    recipeServings=null;
    render();
    screen.querySelector('h1')?.focus({preventScroll:true});
  }catch(err){if(active===recipeSequenceId&&view==='recipe'){recipeLoadError=err.message;render();}}
}
function ingredientIcon(item){return '<img class="ingredient-image" src="'+ingredientPicture(item.name)+'" alt="" width="24" height="24" loading="lazy">';}
function mealComponents(r){return r.mealComplete&&r.componentNames?.length>1?'<p class="meal-components">Includes: '+r.componentNames.slice(1).map(esc).join(' · ')+'</p>':'';}
Object.assign(ICONS,{
 protein:'<path d="M9 13C5 6 16 0 20 5s-2 14-9 10l-4 4a2 2 0 1 1-4-1 2 2 0 1 1 2-4z"/>',
 carbs:'<path d="M3 21 17 7m-3 3c-1-6 3-7 7-7 0 4-1 8-7 7ZM9 15Q3 13 6 6q5 3 3 9Zm0 0q2 6 9 3-3-5-9-3Z"/>',
 fat:'<path d="M12 2C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-13ZM8 15q0 3 3 3"/>'
});
function macroSummary(r){
  const result=r.nutrition;
  if(!result)return '';
  const metrics=[['kcal','kcal','Calories'],['protein','g','Protein'],['carbs','g','Carbs'],['fat','g','Fats']];
  const values=metrics.map(([key,unit,label])=>'<div class="macro-value macro-'+key+'">'+icon(key==='kcal'?'Flame':key)+'<strong>'+ (result.complete?Math.round(result.totals[key])+ (unit==='g'?'<span>g</span>':''):'—')+'</strong><small>'+esc(label)+(unit==='kcal'?' · kcal':'')+'</small></div>').join('');
  return '<section class="dish-macros"><h2>'+(result.complete?'Est. per serving':'Nutrition incomplete')+'</h2><div class="macro-grid">'+values+'</div></section>';
}
function renderNutrition(r){
  const result=r.nutrition;
  if(!result)return '';
  const matched=result.references.length,total=r.items.length;
  const rows=result.references.map(ref=>'<li><a href="'+esc(ref.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ref.name)+'</a><span>'+(ref.grams===null?quantity(ref.amount)+' '+esc(ref.unit):quantity(ref.grams)+' g')+' per serving · '+Math.round(ref.nutrients.kcal)+' kcal</span><small>'+esc(ref.description)+(ref.note?' · '+esc(ref.note):'')+'</small><small>'+esc(ref.source?.name||'Ingredient reference')+' · checked '+esc(ref.source?.retrieved||'Date unavailable')+'</small></li>').join('');
  const missing=result.missing.map(item=>'<li><strong>'+esc(item.name)+'</strong><small>'+esc(item.reason)+'</small></li>').join('');
  return '<section class="recipe-panel recipe-nutrition" aria-labelledby="macro-heading"><h2 id="macro-heading" class="recipe-kicker">Nutrition · per serving</h2><p class="nutrition-status '+(result.complete?'complete':'pending')+'">'+(result.complete?'Calculated estimate · sourced ingredient references':'Complete totals unavailable · '+matched+' of '+total+' ingredients matched')+'</p>'+
    (!result.complete?'<p class="nutrition-explanation">Complete macros unavailable for '+esc(result.missing.map(x=>x.name).join(', '))+'. See calculation details.</p>':'')+
    '<details class="nutrition-sources"><summary>Nutrition sources &amp; calculation</summary><p>Per serving, regardless of your household size. Values use the listed ingredient amounts and disclosed edible yields. When a recipe identifies frying oil as a purchase quantity, totals remain unavailable until its retained amount is established. Named brands, reference spice blends and bread portions are estimates and can differ from your ingredients. Cooking losses and retained nutrients are not modelled.</p><p>Calculation: ingredient quantity × its source conversion × reference nutrients, summed before rounding. Carbs include fibre when the source reports it; otherwise the source carbohydrate value is retained. Gram, ml and named-serving references keep their original units. These are calculated estimates, not laboratory-tested dishes.</p>'+(missing?'<h3>References still needed</h3><ul>'+missing+'</ul>':'')+'<h3>Matched ingredients</h3><ul>'+rows+'</ul></details></section>';
}
function recipeVisualMarkup(r,people,isSaved){
  const entries=recipePoster?.posterIngredients(r.items)||[];
  const caption=r.photoStatus==='generated'?'AI meal illustration':'Meal illustration';
  const image=photo(r),title=recipeLabel(r.id,r.componentNames?.[0]||r.name);
  const picture='<div class="recipe-cover recipe-gallery-slide" role="group" aria-label="Dish photo"><img src="'+esc(image)+'" alt="'+esc(title)+'"><span class="recipe-photo-caption">'+caption+'</span></div>';
  const poster=entries.length?'<div class="recipe-gallery-slide recipe-cover-ingredients" role="group" aria-label="Ingredient poster"><template>'+
    recipePoster.ingredientPoster({recipe:r,title,image,caption,entries,servings:people},esc,quantity)+'</template></div>':'';
  const back=button('','recipe-back','cover-back','back','aria-label="Back from recipe"');
  const save=button('','favorite','cover-save'+(isSaved?' is-saved':''),'heart','aria-label="'+(isSaved?'Remove saved recipe':'Save recipe')+'" aria-pressed="'+isSaved+'"');
  const dots=poster?'<div class="gallery-dots" role="group" aria-label="Choose a recipe image">'+
    '<button type="button" aria-label="Show image 1 of 2: dish"></button>'+
    '<button type="button" aria-label="Show image 2 of 2: ingredients"></button></div>':'';
  return '<div class="recipe-gallery"><span class="md-detail-title">Recipe details</span><div class="gallery-track" role="region" aria-label="Recipe images"'+(poster?' aria-roledescription="carousel" tabindex="0"':'')+'>'+
    picture+poster+'</div>'+back+save+button('','recipe-more','cover-more','recipeMore','aria-label="More recipe options" aria-haspopup="dialog"')+'</div>'+dots;
}

function mountRecipeGallery(){
  const gallery=screen.querySelector('.recipe-gallery');
  const track=gallery.querySelector('.gallery-track');
  const slides=Array.from(track.children);
  const dots=screen.querySelectorAll('.gallery-dots button');
  function markSlide(index){
    recipeVisual=index===1?'ingredients':'dish';
    const hash=recipeHash(detail.id,recipeVisual);
    if(location.hash!==hash)history.replaceState(history.state,'',hash);
    gallery.dataset.active=recipeVisual;
    slides.forEach((slide,i)=>slide.setAttribute('aria-hidden',String(i!==index)));
    dots.forEach((dot,i)=>dot.setAttribute('aria-pressed',String(i===index)));
  }
  function preparePoster(){
    const template=track.querySelector('template');
    if(template)template.replaceWith(template.content);
  }
  const initial=recipeVisual==='ingredients'&&slides.length>1?1:0;
  if(initial)preparePoster();
  markSlide(initial);
  if(slides.length<2)return;
  track.scrollLeft=initial*track.clientWidth;
  track.addEventListener('pointerdown',preparePoster,{once:true,passive:true});
  let resizeAnimation;
  function settleSlide(){
    if(!track.isConnected || !track.clientWidth)return;
    const index=Math.round(track.scrollLeft/track.clientWidth);
    if(!slides[index] || Math.abs(track.scrollLeft-index*track.clientWidth)>1)return;
    if(slides[index].getAttribute('aria-hidden')!=='true')return;
    if(index)preparePoster();
    const before=track.getBoundingClientRect().height;
    resizeAnimation?.cancel();
    markSlide(index);
    const after=track.getBoundingClientRect().height;
    if(Math.abs(before-after)>1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      resizeAnimation=track.animate([{height:before+'px'},{height:after+'px'}],{duration:200,easing:'ease-out'});
    }
  }
  const hasScrollEnd='onscrollend' in track;
  track.addEventListener('scroll',()=>{
    if(track.scrollLeft>0)preparePoster();
    if(!hasScrollEnd)settleSlide();
  },{passive:true});
  if(hasScrollEnd)track.addEventListener('scrollend',settleSlide);
  function go(index){
    if(index)preparePoster();
    track.scrollTo({left:index*track.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  dots.forEach((dot,i)=>dot.addEventListener('click',()=>go(i)));
  track.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    go(Number(event.key==='ArrowRight'||event.key==='End'));
  });
}
function renderRecipeDetail(r){
  const ingredientsOpen=screen.querySelector('.guided-cook details[open]');
  const people=recipeServings??state.profile.people;
  const isSaved=state.favorites.some(x=>x.id===r.id),cooked=hasCooked(cookingHistory,r.id);
  const index=state.result?.plan.findIndex(slot=>slot.recipeId===r.id)??-1;
  const entry=state.recipeJournal?.[r.id]||{};
  const lastCook=historyEntries(cookingHistory).find(e=>e.recipeId===r.id);
  const stars=Array.from({length:5},(_,i)=>button('','rate-recipe','rating-star'+(i<(entry.rating||0)?' rated':''),'star','data-id="'+(i+1)+'" aria-label="Rate '+(i+1)+' out of 5" aria-pressed="'+(i+1===entry.rating)+'"')).join('');
  const ingredientRows='<ul class="recipe-ingredients">'+r.items.map(item=>'<li><span aria-hidden="true">'+ingredientIcon(item)+'</span><strong>'+esc(item.name)+'</strong><small>'+quantity(item.amount*people)+' '+esc(item.unit)+'</small></li>').join('')+'</ul>';
  if(guidedStep!==null){
    const last=guidedStep===r.steps.length-1;
    screen.innerHTML=`<article class="cook-mode">
      <header>${button('Recipe','pause-guide','ghost','back')}<strong>Cooking mode</strong></header>
      <div class="cook-dish"><img src="${esc(photo(r))}" alt=""><h1>${esc(recipeLabel(r.id,r.componentNames?.[0]||r.name))}</h1></div>
      <section class="guided-cook">
        <h2 class="recipe-kicker guided-title" tabindex="-1">Step ${guidedStep+1} of ${r.steps.length}</h2>
        <progress class="guided-progress" max="${r.steps.length}" value="${guidedStep+1}" aria-label="Cooking progress"></progress>
        ${UX.step(r,guidedStep,photo)}<p>${esc(UX.stepText(r.steps[guidedStep]))}</p>
        ${renderCookingTimer()}
        <details ${ingredientsOpen?'open':''}><summary>Ingredients · ${people} ${people===1?'serving':'servings'}</summary>${ingredientRows}</details>
        ${button('Report a recipe issue','report-recipe','ghost small')}
      </section>
      <div class="guided-actions">${button('Previous','guide-prev','ghost','',guidedStep===0?'disabled':'')}${button(last?'Finish':'Next step','guide-next','green')}</div>
    </article>`;
    return;
  }
  const original=document.documentElement.lang==='ar'?'<details data-no-translate class="recipe-original"><summary>ترجمة بمساعدة آلية · عرض الخطوات بالإنجليزية</summary><ol lang="en" dir="ltr">'+r.steps.map(step=>'<li>'+esc(UX.stepText(step))+'</li>').join('')+'</ol></details>':'';
  const instructions='<div class="recipe-instructions"><ol>'+r.steps.map((step,i)=>'<li>'+UX.step(r,i,photo)+'<span>'+esc(UX.stepText(step))+'</span></li>').join('')+'</ol></div>'+original;
  screen.innerHTML=catalogueNotice()+'<article class="recipe-page"><div class="recipe-visual">'+recipeVisualMarkup(r,people,isSaved)+'</div><h1 tabindex="-1">'+esc(recipeLabel(r.id,r.componentNames?.[0]||r.name))+'</h1>'+
    '<section class="recipe-actions" aria-label="Cooking history and rating"><div>'+button(cooked?'Cooked':'Mark as cooked','cooked','cook-check'+(cooked?' marked':''),'check','aria-pressed="'+cooked+'" aria-label="'+(cooked?'Undo cooked mark':'Mark as cooked')+'"')+'<div class="recipe-rating" role="group" aria-label="Rate this recipe">'+stars+'</div></div>'+(cooked?'<div class="cooking-record-summary"><p>Last cooked: '+esc(cookingDate(lastCook?.cookedAt))+'</p>'+button('Log another cook','log-cook','ghost small','plus')+'</div>':'')+'</section>'+
    mealComponents(r)+
    '<div class="md-stats"><button type="button" class="recipe-estimates" data-action="recipe-info" aria-label="Cooking estimates, '+esc(r.minutes)+' minutes" aria-haspopup="dialog">'+icon('Clock')+'Duration<strong>'+esc(r.minutes)+' min '+icon('recipeInfo')+'</strong></button><div>'+icon('ChefHat')+'Cuisine<strong>'+esc(r.cuisine||'Mixed')+'</strong></div><label for="recipe-servings">'+icon('UsersRound')+'Servings<input id="recipe-servings" aria-label="Recipe servings" class="control" type="number" min="1" max="24" value="'+people+'"></label></div>'+
    macroSummary(r)+'<div class="recipe-buttons"><div class="recipe-cook-entry">'+button(pausedStep===null?'Start cooking':'Resume cooking','cook-entry','green','right')+'</div>'+
    (index<0?'<div class="recipe-plan-entry">'+button('Add to my plan','place-recipe','green wide','plus')+'</div>':'')+'</div>'+
    '<div class="recipe-servings">'+(people!==state.profile.people?'<small>Your weekly grocery list still covers '+state.profile.people+' '+(state.profile.people===1?'person':'people')+'.</small>':'')+'</div>'+
    '<div class="recipe-tabs" role="group" aria-label="Recipe sections">'+['ingredients','instructions','nutrition'].map(tab=>button(tab==='instructions'?'Method':cap(tab),'recipe-tab','recipe-tab','','data-id="'+tab+'" aria-pressed="'+(detailTab===tab)+'"')).join('')+'</div>'+
    (detailTab==='ingredients'?ingredientRows:detailTab==='nutrition'?'':instructions)+'<div class="md-nutrition" '+(detailTab==='nutrition'?'':'hidden')+'>'+(renderNutrition(r)||'Nutrition unavailable for this recipe.')+'</div>'+(guidedStep===null?renderCookingTimer():'')+'<label class="personal-notes"><span>Your notes</span><textarea id="recipe-note" maxlength="2000" placeholder="Add a note to this recipe…">'+esc(entry.note||'')+'</textarea></label>'+
    (index>=0?button('Swap this meal','swaps','recipe-swap ghost','swap','data-index="'+index+'"'):'')+
    (r.source&&r.sourceName!=='Original Mealday repository recipe'?'<p class="recipe-source"><a href="'+esc(r.source)+'" target="_blank" rel="noopener noreferrer">'+esc(r.sourceName||'Recipe source')+'</a>'+(r.licence?' · '+esc(r.licence):'')+'</p>':'')+'</article>';
  mountRecipeGallery();
}
function updateJournal(id,patch){
  state.recipeJournal??={};
  state.recipeJournal[id]={...state.recipeJournal[id],...patch};
  persist();
}
function leaveRecipe(){
  if(history.state?.mealdayOrigin){history.back();return;}
  ++recipeSequenceId;
  detail=null;
  setView(recipeOrigin);
  window.scrollTo(0,recipeScroll);
}
function moveGuide(step){
  pausedStep=null;
  guidedStep=step>=detail.steps.length?null:Math.max(0,step);
  renderRecipeDetail(detail);
  const guide=screen.querySelector('.guided-cook');
  if(guide)window.scrollTo(0,0);else screen.querySelector('.recipe-actions')?.scrollIntoView({block:'center'});
  guide?.querySelector('.guided-title')?.focus({preventScroll:true});
}
let swapRequest=0;
async function swaps(index){
  const source=state.result, slot=source?.plan?.[index];
  if(busy||!Number.isInteger(index)||!slot)return;
  const title='Choose your meal', description=DAYS[slot.day]+' · '+mealSlot(slot.meal)+(source.meals?.[index]?.name?' · '+source.meals[index].name:'');
  swapIndex=index;
  const attempt=++swapRequest;
  const show=body=>{
    openDialog(title,description,body);
    dialog.classList.toggle('swap-sheet',true);
  };
  show(skeleton('Finding meals that fit your preferences and budget'));
  try{
    const cart=view==='shop-week'&&selectedReviewStore()===qualityFoodName?activeStoreBasket:null;
    const current=()=>attempt===swapRequest&&dialog.open&&dialog.classList.contains('swap-sheet')&&swapIndex===index&&state.result===source&&(!cart||view==='shop-week'&&activeStoreBasket===cart);
    const payload={profile:state.profile,pantry:state.pantry,plan:source.plan,index};
    const choices=cart?await storePricing.storeSwapChoices(request,payload,cart,current):
      (await request('/api/swaps',payload)).choices.sort((a,b)=>a.total-b.total);
    if(!current())return;
    show(choices.length?'<div class="swap-filters"><label>Search meals<input class="control" type="search" id="swap-search" placeholder="Search available meals"></label><label>Sort meals<select class="control" id="swap-sort"><option value="grocery">Lowest grocery cost</option><option value="time">Shortest cooking time</option></select></label></div><div class="swap-track" aria-label="Available meals">'+choices.map((r,i)=>{
      const name=recipeLabel(r.id,r.name);
      return '<article class="swap-option" data-total="'+r.total+'" data-minutes="'+r.minutes+'" data-name="'+esc(name.toLowerCase())+'"><img src="'+cardPhoto(r)+'" alt="" loading="lazy"><div class="swap-option-copy"><h3>'+esc(name)+'</h3><p>'+esc(r.minutes)+' min · '+state.profile.people+(state.profile.people===1?' serving':' servings')+'</p><table class="swap-pair"><thead><tr><th>Estimate</th><th>Current</th><th>Swap</th></tr></thead><tbody><tr><th>Week · AED</th><td>'+money(r.total-r.change)+'</td><td>'+money(r.total)+'</td></tr><tr><th colspan="3">Per serving</th></tr></tbody><tbody data-compare="'+i+'"><tr><td colspan="3">Loading nutrition…</td></tr></tbody></table><small>'+esc(swapCostText(-Math.round(r.change*100)))+'</small>'+(r.recommendationReason?'<small>'+esc(r.recommendationReason)+'</small>':'')+'</div>'+button('Choose this meal','apply-swap','green wide','','data-id="'+esc(r.id)+'" aria-label="Choose '+esc(name)+'"')+'</article>';
    }).join('')+'</div><p class="swap-empty" role="status" hidden>No matching meals.</p>':(cart?'<p class="empty">No replacement with available ingredients fits this meal.</p>':'<p class="empty">No other meal fits these settings. Try a longer cooking time or a higher budget.</p>'));
  if(choices.length)compareOptions(slot,choices);
  }catch(err){if(attempt===swapRequest&&dialog.open&&dialog.classList.contains('swap-sheet')&&swapIndex===index&&state.result===source)show('<p role="alert" class="notice">'+esc(err.message)+'</p>');}
}
function filterSwaps(){
  const track=dialog.querySelector('.swap-track');
  if(!track)return;
  const search=$('#swap-search',dialog).value.trim().toLowerCase();
  const sort=$('#swap-sort',dialog).value==='time'?'minutes':'total';
  const cards=[...track.children].sort((a,b)=>Number(a.dataset[sort])-Number(b.dataset[sort]));
  for(const card of cards){card.hidden=!card.dataset.name.includes(search);track.append(card);}
  track.scrollLeft=0;
  $('.swap-empty',dialog).hidden=cards.some(card=>!card.hidden);
}
dialog.addEventListener('input',event=>{if(event.target.id==='swap-search')filterSwaps();});
dialog.addEventListener('change',event=>{if(event.target.id==='swap-sort')filterSwaps();});
function saveSwapResult(result){
 confirmRecipeVersions(state.result,result);
 const previous=state;
 const impact=result.swapImpact;
 const removed=new Map((state.carryoverCandidates||[]).map(row=>[row.key,row]));
 for(const row of impact?.rows||[])if(row.removed)removed.set(row.key,{key:row.key,name:row.name,unit:row.unit});
 state={...state,checked:keepChecked(state.result,result,state.checked),result,carryoverCandidates:[...removed.values()].slice(-100),planHistory:rememberPlan(result)};
 persist();
 swapUndo={previous,current:state,checked:JSON.stringify(state.checked)};
}
function placeRecipe(){
 if(!detail||busy)return;
 placementPreview=null;
 if(!state.result?.plan?.length){
  openDialog('Add to my plan','Build a week first. Then you can place this meal into a day you choose.',button('Plan my week','placement-preferences','green wide'));return;
 }
 const slots=state.result.plan.map((slot,i)=>({slot,i})).filter(({slot})=>detail.meals?.includes(slot.meal));
 if(!slots.length){
  openDialog('No matching meal slot','This recipe is not listed for any meal type in your current plan.',button('Open plan preferences','placement-preferences','green wide'));return;
 }
 openDialog('Add to my plan',recipeLabel(detail.id,detail.name),
  '<p>Choose a meal to replace. Your cooking preferences, allergies and budget still apply.</p><div class="placement-days">'+
  slots.map(({slot,i})=>'<div><span><strong>'+esc(DAYS[slot.day]+' · '+mealSlot(slot.meal))+'</strong><small>'+esc(recipeLabel(state.result.meals[i]?.id,state.result.meals[i]?.name||'Planned meal'))+'</small></span>'+button('Preview','preview-placement','ghost small','','data-index="'+i+'" aria-label="'+esc('Preview '+DAYS[slot.day]+' '+slot.meal)+'"')+'</div>').join('')+
  '</div><p id="placement-error" class="notice" role="alert" hidden></p>');
}
async function previewPlacement(index,control){
 if(busy||!detail||!state.result?.plan?.[index])return;
 const previous=state.result, profile=state.profile, pantry=state.pantry, recipe=detail;
 const slot=previous.plan[index];
 busy=true;control.disabled=true;
 try{
  const result=await request('/api/swap',{profile,pantry,plan:previous.plan,index,recipeId:recipe.id});
  if(!dialog.open||!control.isConnected||previous!==state.result||profile!==state.profile||pantry!==state.pantry||recipe!==detail)return;
  if(!result.swapImpact)throw Error('The grocery estimate is unavailable. Try again.');
  confirmRecipeVersions(previous,result);
  placementPreview={previous,profile,pantry,recipe,result};
  const impact=result.swapImpact;
  openDialog('Review plan change',DAYS[slot.day]+' · '+mealSlot(slot.meal),
   '<p>Replace <strong>'+esc(previous.meals[index]?.name||'your current meal')+'</strong> with <strong>'+esc(recipeLabel(recipe.id,recipe.name))+'</strong>.</p>'+
   '<div class="surface-card carryover-card">'+swapEstimate(impact)+swapChangeRows(impact)+boughtSwapNote(previous,result)+'</div>'+
   button('Confirm this meal','confirm-placement','green wide','check')+button('Choose a different day','place-recipe','ghost wide'));
 }catch(error){
  const tip=$('#placement-error',dialog);if(control.isConnected&&tip){tip.hidden=false;tip.textContent=error.message;}
 }finally{busy=false;control.disabled=false;}
}
function confirmPlacement(){
 const preview=placementPreview;placementPreview=null;
 if(!preview||busy||state.result!==preview.previous||state.profile!==preview.profile||state.pantry!==preview.pantry||detail!==preview.recipe){notify('Your plan changed. Preview the meal again.');return;}
 saveSwapResult(preview.result);
 dialog.close();detail=null;setView('week');
 openDialog('Meal added to your plan','Your grocery list was updated.',
  button('View grocery list','placement-groceries','green wide','shopping')+button('Undo swap','undo-swap','ghost wide')+button('Back to plan','close','ghost wide'));
}
async function applySwap(id,control){
  const index=swapIndex,previous=state.result,profile=state.profile,pantry=state.pantry;
  if(busy||!previous?.plan?.[index])return;
  busy=true;control.disabled=true;
  try{
    const result=await request('/api/swap',{profile,pantry,plan:previous.plan,index,recipeId:id});
    if(!dialog.open||!control.isConnected||state.result!==previous||state.profile!==profile||state.pantry!==pantry)return;
    if(!result.swapImpact)throw Error('The grocery estimate is unavailable. Try again.');
    confirmRecipeVersions(previous,result);
    swapPreview={previous,profile,pantry,result,index,checked:[...state.checked]};
    openDialog('Review meal swap',DAYS[previous.plan[index].day]+' · '+cap(previous.plan[index].meal),
      '<p>Replace <strong>'+esc(previous.meals[index].name)+'</strong> with <strong>'+esc(result.meals[index].name)+'</strong>.</p>'+
      '<div class="carryover-card">'+swapEstimate(result.swapImpact)+swapChangeRows(result.swapImpact)+boughtSwapNote(previous,result)+'</div>'+
      button('Confirm swap','confirm-swap','green wide','check')+button('Back to meals','swaps','ghost wide','','data-index="'+index+'"'));
  }catch(err){if(control.isConnected)notify(err.message);}
  finally{busy=false;control.disabled=false;}
}
function confirmSwap(){
 const preview=swapPreview;swapPreview=null;
 if(busy||!preview||state.result!==preview.previous||state.profile!==preview.profile||state.pantry!==preview.pantry||JSON.stringify(state.checked)!==JSON.stringify(preview.checked)){
  notify('Your plan or grocery list changed. Preview the swap again.');return;
 }
 saveSwapResult(preview.result);
 detail=null;day=preview.previous.plan[preview.index].day;setView(view==='shop-week'?'shopping':'day');
 showSwapImpact(preview.result.swapImpact);
}
function undoSwap(){
 const undo=swapUndo;swapUndo=null;
 if(busy||!undo||state!==undo.current||JSON.stringify(state.checked)!==undo.checked){notify('Your kitchen changed since this swap.');return;}
 const previous=undo.previous;
 state={...state,result:previous.result,checked:previous.checked,carryoverCandidates:previous.carryoverCandidates,planHistory:previous.planHistory};
 persist();dialog.close();render();notify('Previous meal and grocery list restored.');
}
function setView(target,hash=true){
  if(view==='quick-delivery'&&target!=='quick-delivery'){leaveQuickDelivery?.();leaveQuickDelivery=null;}
  if(view==='shop-week'&&target!=='shop-week'){leaveShopWeek?.();leaveShopWeek=null;directShopRequest=false;reviewStoreOverride=null;}
  if(view==='calories'&&target!=='calories')calorieTracker?.leave();
  view=Object.hasOwn(labels,target)||['welcome','quick-start','setup','recipe','account','add-grocery'].includes(target)?target:'week';
  if(hash&&location.hash!=='#'+view)history.replaceState(null,'','#'+view);
  render();
  window.scrollTo(0,0);
  if(view==='recipes'&&!library.saved&&!library.loading)loadRecipes();
  if(view==='pantry'&&!options)void loadKitchenOptions();
}
function renderCookingTimer(){
  const timer=cookingTimer.snapshot();
  if(guidedStep===null&&!timer.started)return '';
  return '<section class="'+(guidedStep===null?'recipe-panel ':'guided-timer ')+'cooking-timer" aria-label="Cooking timer"><h2 class="recipe-kicker">Cooking timer</h2>'+
    (timer.started?'<p>'+esc(timer.label)+'</p>':'')+
    '<div class="timer-strip"><output id="timer" role="timer" aria-label="Time remaining">'+timerText(timer)+'</output>'+
    (timer.active?button(timer.paused?'Resume':'Pause','timer-toggle','ghost small')+button('+1 min','timer-extend','ghost small'):
      '<label class="minutes-field"><input type="number" min="1" max="180" id="timer-minutes" value="5" required aria-label="Timer minutes"> min</label>'+button('Start timer','timer','ghost small','time'))+
    (timer.started?button('Cancel timer','timer-cancel','ghost small'):'')+'</div></section>';
}
function updateTimerDisplay(timer){
  const output=$('#timer');if(output)output.textContent=timerText(timer);
}
function startTimer(){
  const field=$('#timer-minutes');if(!detail||!field?.reportValidity())return;
  cookingTimer.start(field.valueAsNumber*60000,detail.name);
  renderRecipeDetail(detail);
}
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const menu=screen.querySelector('.list-tools[open]');
 if(menu){menu.open=false;menu.querySelector('summary').focus();}
});
document.addEventListener('click',async event=>{
  const listMenu=screen.querySelector('.list-tools[open]');
  if(listMenu&&!event.target.closest('.list-tools summary'))listMenu.open=false;
  const b=event.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.view){setView(b.dataset.view);if(b.dataset.view==='calories'){if(calorieTracker)void calorieTracker.enter();return;}$('#main').focus({preventScroll:true});return;}
  if(b.dataset.calorie){await calorieTracker?.click(b);return;}
  const {action,id,index}=b.dataset;
  if(action==='dismiss-due'&&['reminder','groceryReminder'].includes(id)){
    if(state[id]){state[id].dismissed=new Date().toDateString();persist();dueReminders();}return;
  }
  if(action==='forget-search'){try{localStorage.removeItem(recentKey());}catch{}$('#search').focus();suggestRecipes();return;}
  if(action==='recent-query'){
    library.q=id;rememberSearch();$('#search').value=id;$('#quick-results').hidden=true;clearTimeout(libraryDelay);await loadRecipes();return;
  }
  if(action==='collection-edit'){editCollection(id);return;}
  if(action==='shelf-pick'){$('#collection-form').elements.collection.value=id;return;}
  if(action==='shelf-remove'){const form=$('#collection-form');form.elements.collection.value='';form.requestSubmit();return;}
  if(action==='recipe'&&view==='recipes'){rememberSearch();clearTimeout(libraryDelay);}
  if(action==='skip-splash'){dismissSplash();return;}
  if(action==='entry-options'){
    openDialog('More options','', '<div class="entry-options">'+
      button('Quick start','quick-start','ghost wide','bolt')+
      button('Guided setup','uae-filters','ghost wide','SlidersHorizontal')+
      button('Explore meals','md-home','ghost wide','CookingPot')+
      button('Calorie tracker','open-calories','ghost wide','Flame')+'</div>');
    return;
  }
  if(dialog.open&&b.closest('.entry-options'))dialog.close();
  if(action==='uae-filters'){
    showFilters();
    return;
  }
  if(action==='md-home'){setView('home');return;}
  if(action==='md-save'){
    const r=featured.find(row=>row.id===id);if(!r)return;
    const saved=saveRecipe(r);b.setAttribute('aria-pressed',String(saved));b.setAttribute('aria-label',saved?'Unsave recipe':'Save recipe');return;
  }
  if(['md-search','md-meal','md-saved','open-recipes'].includes(action)){
    clearTimeout(libraryDelay);++recipeSequence;
    Object.assign(library,{collection:'',category:'',meal:id||'',q:'',cuisine:'',diet:'',rows:[],recent:[],next:null,saved:action==='md-saved',loading:false});
    setView('recipes');if(library.saved)await loadRecipes();
    if(action==='md-search')$('#search')?.focus();
    return;
  }
  if(action==='pantry-dinners'){
    const moduleUrl='/pantry-dinners.js';
    try{
      const {openKitchenDinners}=await import(moduleUrl);
      if(view!=='pantry'||dialog.open)return;
      openKitchenDinners({dialog,openDialog,esc,state:()=>state,marked:markedPantry,disliked:dislikedPantry,save:async(previous,ledger,showList)=>{
        const {extras}=await allocated(previous.pantry,ledger);
        const result=previous.result?await request('/api/quote',{profile:previous.profile,pantry:previous.pantry,plan:previous.result.plan},false,ledger):null;
        if(state!==previous||!dialog.open||view!=='pantry')return;
        if(result){confirmRecipeVersions(previous.result,result);result.pricingMode ||= 'estimate';}
        state={...previous,pantryDinners:ledger,extraGroceries:extras,result,checked:result?keepChecked(previous.result,result,previous.checked):previous.checked};
        persist();dialog.close();
        if(showList){shoppingFilter='all';setView('shopping');notify('Shopping list updated.');}
        else notify('Dinner saved.');
      }});
    }catch{notify('Dinner search could not open. Try again.');}
    return;
  }
  if(action==='retry-calories'){renderCalories();return;}
  if(action==='edit-pack'){const item=shoppingItems().find(i=>i.key===id);if(item&&editableStore())editPack(item);return;}
  if(action==='review-packs'){previewPacks();return;}
  if(action==='shopping-filter'){shoppingFilter=['all','todo','bought'].includes(id)?id:'all';screen.innerHTML=shopping();screen.querySelector('.list-tools summary').focus({preventScroll:true});}
  else if(action==='shopping-reset'){const ids=new Set(shoppingItems().map(i=>i.key));state.checked=state.checked.filter(key=>!ids.has(key));for(const item of state.extraGroceries||[])item.checked=false;persist();screen.innerHTML=shopping();notify('Bought items reset.');}
  else if(action==='shopping-prices'){shoppingPricesOpen=!shoppingPricesOpen;screen.innerHTML=shopping();if(shoppingPricesOpen)screen.querySelector('#store-price-location')?.focus();}
  else if(action==='forget-total'){window.MealdayPricing.forget();dialog.close();notify('Checkout total removed.');}
  else if(action==='compare-checkout'&&view==='shopping'&&state.result){openCheckoutComparison();}
  else if(action==='shopping-share'){await shareGroceries();}
  else if(action==='order-week'||action==='shop-week'){
    directShopRequest=action==='order-week';
    reviewStoreOverride=directShopRequest?qualityFoodName:null;
    setView('shop-week');
  }
  else if(action==='quick-delivery'){
    setView('quick-delivery');
  }
  else if(action==='shop-share')setView('shop-share');
  else if(action==='retailer'&&view==='shop-share'&&retailers.has(id)){
    if(quickStores.has(id)&&remainingGroceries().length){quickStore=id;setView('quick-delivery');return;}
    shoppingRetailer=id;render();screen.querySelector('[data-action=retailer][aria-pressed=true]')?.focus({preventScroll:true});
  }
  else if(action==='setup-account-mode'){setupAccountMode=id;error='';render();}
  else if(action==='setup-account-back'){if(setupAccountBusy)return;error='';setupAccountMode='choice';wizardStory='benefits';setView('setup',false);}
  else if(action==='setup-account-guest'||action==='setup-account-continue'){await finishOnboarding();}
  else if(action==='cloud-account'){openCloudAccount();}
  else if(action==='account-login'){showFilters(true);}
  else if(action==='account-signup'){location.href='/signup.html';}
  else if(action==='cloud-connect'){await cloudBackup.init();openCloudAccount();}
  else if(action==='cloud-retry'){await cloudBackup.retry();}
  else if(action==='cloud-import'){try{await cloudBackup.importGuest();dialog.close();notify('Guest kitchen import processed. Check Settings for backup status.');}catch(e){notify(e.message);}}
  else if(action==='cloud-logout'){try{await cloudBackup.logout();dialog.close();}catch(e){notify(e.message);}}
  else if(action==='cloud-local'||action==='cloud-remote'){try{await cloudBackup.resolve(action==='cloud-local');dialog.close();}catch(e){notify(e.message);}}
  else if(action==='grocery-add')setView('add-grocery');
  else if(action==='grocery-cancel')setView('shopping');
  else if(action==='kitchen-scan'){
    try{
      const tracker=await openCalories();
      if(view!=='pantry')return;
      setView('calories');
      void tracker.enter();
      screen.querySelector('[data-calorie="capture"]')?.click();
    }catch{notify('Could not open the scanner. Please try again.');}
  }
  else if(action==='open-calories'){setView('calories');}
  else if(action==='retry-plan-prices'||action==='estimate-plan'){
    if(busy||!planRetry||planRetry.state!==state||planRetry.view!==view)return;
    if(view==='quick-start'||(view==='plan'&&$('#plan-form'))){
      const form=$(view==='quick-start'?'#quick-start-form':'#plan-form');
      const submit=form.querySelector('[type=submit],button:not([type])');
      if(action==='estimate-plan')submit.dataset.estimate='true';
      form.requestSubmit(submit);
      delete submit.dataset.estimate;
    }else await generate(planRetry.profile,planRetry.rollover,action==='estimate-plan');
  }
  else if(action==='quick-start'){error='';planRetry=null;quickDraft=structuredClone(state.profile);if(entryCity)quickDraft.city=entryCity;quickAdvanced=false;setView('quick-start',false);}
  else if(action==='quick-cancel'){if(!busy){error='';setView(state.result?'week':'welcome',false);}}
  else if(action==='quick-fewer'){if(!busy&&quickDraft.days.length>1){
    quickDraft={...quickDraft,days:quickDraft.days.slice(0,shorterDayCount(quickDraft))};await generate(quickDraft);
  }}
  else if(action==='quick-more-time'){if(!busy&&quickDraft.minutes<30){quickDraft={...quickDraft,minutes:30};await generate(quickDraft);}}
  else if(action==='start-setup'){beginWizard(false);}
  else if(action==='review-setup'){beginWizard(true);}
  else if(action==='edit-setup'){setView('plan');}
  else if(action==='back-step'){backWizard();}
  else if(action==='next-step'){await nextWizard();}
  else if(action==='story-next'){await nextStory();}
  else if(action==='story-motion'){storyCardsPaused=!storyCardsPaused;renderStory();}
  else if(action==='pick-one'){
    const field=b.dataset.field;
    wizardDraft[field]=field==='minutes'?Number(id):id;
    error='';renderWizard();
    screen.querySelector('.wizard-choice.selected')?.focus({preventScroll:true});
  }
  else if(action==='pick-many'){toggleWizard(b.dataset.field,id);}
  else if(action==='people'){wizardDraft.people=Math.max(1,Math.min(12,wizardDraft.people+Number(id)));renderWizard();}
  else if(action==='go-history')setView('history');
  else if(action==='go-settings')setView('settings');
  else if(action==='go-home')setView('welcome');
  else if(action==='welcome-back'){if(state.result)setView('week');else window.history.back();}
  else if(action==='log-cook'&&detail){logCook(detail);renderRecipeDetail(detail);notify('Another cook added to your history.');}
  else if(action==='go-plan')setView('plan');

  else if(action==='share-plan')sharePlan();
  else if(action==='share-app')openDialog('Share Mealday','Copy this link to invite someone.','<input class="control" readonly aria-label="Mealday link" value="'+esc(location.origin)+'"><p class="quick-help">Select the link and copy it into your preferred messaging app.</p>');
  else if(action==='privacy')showPrivacy();
  else if(action==='export-backup'){downloadKitchen();}
  else if(action==='rate-app'||action==='request-feature')openFeedback(action==='rate-app'?'rating':'feature');
  else if(action==='contact')openFeedback('support');
  else if(action==='subscription')languages.manage(openDialog);
  else if(action==='terms')showTerms();
  else if(action==='reset-suggestions')openDialog('Reset suggested meal history?','Start fresh with your next suggestions.','<p>This clears previous plan suggestions. Your current plan, favourites, ratings, notes and cooking history are kept.</p>'+button('Cancel','close')+' '+button('Reset suggestions','confirm-suggestions','danger'));
  else if(action==='confirm-suggestions'){state.planHistory=[];state.suggestionsReset=true;persist();dialog.close();notify('Suggested meal history cleared. Rebuild your plan for fresh suggestions.');}
  else if(action==='delete-account'){
    if(!cloudBackup.info().account){notify('Sign in to delete your account.');return;}
    openDialog('Delete my account?','This permanently removes your Mealday account and cloud data.',button('Cancel','close','ghost wide')+button('<strong>Delete my account</strong>','confirm-delete-account','danger wide'));
  }
  else if(action==='confirm-delete-account'){
    if(deletingAccount)return;
    if(!cloudBackup.info().account){notify('Sign in to delete your account.');return;}
    deletingAccount=true;b.disabled=true;b.setAttribute('aria-busy','true');b.querySelector('strong').textContent='Deleting account…';
    try{
      const searches=recentKey(),packPrices=priceStorage(),who=priceOwner(),dates=kitchenTools.key?.();const result=await cloudBackup.deleteAccount();M?.clearPrices(who);dialog.close();
      try{localStorage.removeItem(searches);localStorage.removeItem(packPrices);if(dates)localStorage.removeItem(dates);}catch{}
      clearPendingSetup();setView('welcome');notify(result.localCleared?'Account deleted.':'Account deleted. Clear this browser’s site data to remove remaining local copies.');
    }catch(e){notify(e.message);}
    finally{deletingAccount=false;dialog.close();if(view==='settings')render();}
  }
  else if(action==='language')languages.choose(openDialog,dialog,render);
  else if(action==='edit-name')openDialog('Edit your name','','<form id="name-form"><label class="field">Name<input class="control" name="name" maxlength="40" required value="'+esc(state.profile.name)+'"></label><button class="button green wide">Save name</button></form>');
  else if(action==='clear-saved')openDialog('Reset saved meals?','This clears your favourites list.',button('Cancel','close')+' '+button('Reset saved meals','confirm-saved','danger'));
  else if(action==='confirm-saved'){for(const r of state.favorites)if(state.recipeJournal?.[r.id])delete state.recipeJournal[r.id].collection;state.favorites=[];persist();dialog.close();notify('Saved meals cleared.');}
  else if(['weekly-reminder','grocery-reminder','edit-reminder'].includes(action)){
    const key=action==='grocery-reminder'||id==='groceryReminder'?'groceryReminder':'reminder';
    if(action==='edit-reminder'||!state[key])openReminder(key);
    else openDialog(key==='reminder'?'Weekly plan reminder':'Grocery reminder','If you imported an event, remove it in your calendar before changing or clearing the schedule.',
      button('Change schedule','edit-reminder','green wide','','data-id="'+key+'"')+button('Clear saved schedule','clear-reminder','ghost wide','','data-id="'+key+'"'));
  }
  else if(action==='clear-reminder'){delete state[id==='groceryReminder'?id:'reminder'];persist();dialog.close();render();}
  else if(action==='open-reminder-calendar'){dialog.close();window.MealdayAndroid.weeklyReminder();}
  else if(action==='settings-reset')resetDialog();
  else if(action==='confirm-reset'){dialog.close();resetKitchen();}
  else if(action==='preferences')await preferences();
  else if(action==='day'){day=Number(b.dataset.day);render();$('.day-btn.active')?.focus();}
  else if(action==='generate')await generate();
  else if(action==='go-shopping')setView('shopping');
  else if(action==='check-store-prices'||action==='refresh-market'){
    if(luluCatalogueView())window.MealdayLuluPrices?.refresh();
    if(selectedReviewStore()===qualityFoodName&&activeStoreBasket&&!activeStoreBasket.loading)activeStoreBasket.retry();
    const k=priceKey();
    await refreshStorePrices(true);await checkProduce();
    if(view==='shopping'&&priceKey()===k)notify(delivery()?M.copyForDelivery(currentStorePrices()?.data):currentStorePrices()?.error||'Latest available records checked. Cached prices may apply.');
  }
  else if(action==='go-week')setView('week');
  else if(action==='open-day'&&DAYS[Number(id)]){day=Number(id);setView('day');screen.querySelector('.day-heading h1')?.focus({preventScroll:true});}
  else if(action==='go-pantry')setView('pantry');
  else if(action==='recipe')await showRecipe(id);
  else if(action==='recipe-back')leaveRecipe();
  else if(action==='retry-recipe')openLinkedRecipe();
  else if(action==='cook-entry'&&detail)moveGuide(pausedStep??0);
  else if(action==='pause-guide'&&detail){
    pausedStep=guidedStep;guidedStep=null;renderRecipeDetail(detail);
    screen.querySelector('[data-action=cook-entry]')?.focus();
  }
  else if(action==='recipe-info'&&detail){
    const count=recipeServings??state.profile.people;
    openDialog('Cooking estimates','', '<p>Allow about '+esc(detail.minutes)+' minutes. Your equipment and prep time can change how long it takes.</p><p>Ingredient quantities are estimates scaled to '+count+' '+(count===1?'serving':'servings')+'. Check whether weights refer to raw, cooked or drained ingredients.</p><p>Mealday hasn’t kitchen-tested this recipe yet.</p>');
  }
  else if(action==='recipe-more'&&detail){
    openDialog('Recipe options','',button('Report a recipe issue','report-recipe','ghost wide'));
    dialog.querySelector('[data-action="report-recipe"]').focus();
  }
  else if(action==='report-recipe'&&detail)openFeedback('support',true,detail);
  else if(action==='recipe-tab'&&detail){
    detailTab=id;guidedStep=null;renderRecipeDetail(detail);
    screen.querySelector('.recipe-tab[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  else if(action==='guide-prev'&&detail)moveGuide(guidedStep-1);
  else if(action==='guide-next'&&detail)moveGuide(guidedStep+1);
  else if(action==='rate-recipe'&&detail){
    const rating=Number(id);
    updateJournal(detail.id,{rating:state.recipeJournal?.[detail.id]?.rating===rating?0:rating,ratedAt:new Date().toISOString()});
    notify('Rating saved. It will shape your next rebuild and swap suggestions.');
    renderRecipeDetail(detail);
    screen.querySelector('.rating-star[data-id="'+id+'"]')?.focus({preventScroll:true});
  }
  else if(action==='review-leftovers')reviewLeftovers();
  else if(action==='place-recipe')placeRecipe();
  else if(action==='preview-placement')await previewPlacement(Number(index),b);
  else if(action==='confirm-placement')confirmPlacement();
  else if(action==='placement-preferences'){dialog.close();detail=null;setView('plan');}
  else if(action==='placement-groceries'){dialog.close();setView('shopping');}
  else if(action==='toggle-browse-rules'){library.respectPreferences=!library.respectPreferences;await loadRecipes();}
  else if(action==='clear-plan-allergies'){for(const el of $('#plan-form').querySelectorAll('[name=allergies]'))el.checked=false;syncNoAllergies();}
  else if(action==='rating-continue')openFeedback('rating',true);
  else if(action==='cuisine-tile'){
    clearTimeout(libraryDelay);const wasSaved=library.saved;library.saved=false;library.cuisine=id||'';
    if(wasSaved)renderRecipes();else {$('#cuisine').value=library.cuisine;syncCuisineTiles();}
    await loadRecipes();
  }
  else if(action==='swaps')await swaps(Number(index));
  else if(action==='apply-swap')await applySwap(id,b);
  else if(action==='confirm-swap')confirmSwap();
  else if(action==='undo-swap')undoSwap();
  else if(action==='toggle-plan-lock'&&!busy&&state.result?.plan?.length){
    state.planLocked=!isPlanLocked();persist();render();
    screen.querySelector('[data-action="toggle-plan-lock"]')?.focus({preventScroll:true});
    notify(state.planLocked?'This week is locked.':'This week is unlocked.');
  }
  else if(action==='close'){if(!deletingAccount)dialog.close();}
  else if(action==='refresh-recipes'){if(view==='recipe')openLinkedRecipe();else await loadRecipes();}
  else if(action==='more')await loadRecipes(true);
  else if(action==='saved'){clearTimeout(libraryDelay);library.meal='';library.collection=library.category='';library.saved=!library.saved;renderRecipes();await loadRecipes();}
  else if(action==='clear-recipe-filters'){clearTimeout(libraryDelay);library.collection=library.category=library.meal='';library.q='';library.cuisine='';library.diet='';renderRecipes();await loadRecipes();}
  else if(action==='kitchen-tab'&&['home','dislike'].includes(id)){
    kitchenTab=id;render();screen.querySelector('.kitchen-tab[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  else if(action==='kitchen-retry'){kitchenLoadError='';render();void loadKitchenOptions();}
  else if(action==='kitchen-amount')kitchenAmount(id);
  else if(action==='expiry-review')kitchenTools.review(state,openDialog,downloadFile);
  else if(action==='fridge-photo')kitchenTools.photo({state,foods:options?.pantry,open:openDialog,dialog,notify,after:render,apply:rows=>changePantry(rows[0].id,rows[0].amount,rows)});
  else if(action==='kitchen-no-amount')markKitchenItem(id);
  else if(action==='timer')startTimer();
  else if(action==='timer-toggle'){
    if(cookingTimer.snapshot().paused)cookingTimer.resume();else cookingTimer.pause();
    b.textContent=cookingTimer.snapshot().paused?'Resume':'Pause';
  }
  else if(action==='timer-extend')cookingTimer.extend();
  else if(action==='timer-cancel'){cookingTimer.cancel();if(detail)renderRecipeDetail(detail);}
  else if(action==='favorite'&&detail){
    const r=detail;saveRecipe(r);renderRecipeDetail(r);if(view==='recipes'&&library.saved)renderRecipes(true);
  } else if(action==='cooked'&&detail){
    const r=detail;
    if(hasCooked(cookingHistory,r.id)){cookingHistory=undoCookedMark(cookingHistory,r.id,new Date().toISOString());persistHistory();}
    else logCook(r);
    renderRecipeDetail(r);
  } else if(action==='copy'){
    const list=groceryListText();
    try{if(window.MealdayAndroid)window.MealdayAndroid.copy(list);else await navigator.clipboard.writeText(list);notify('Grocery list copied.');}catch{openDialog('Copy grocery list','Select the text to copy it.','<textarea class="control" rows="12" cols="40" readonly>'+esc(list)+'</textarea>');}
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(form.id==='collection-form'){
    event.preventDefault();const name=form.elements.collection.value.trim();
    if(state.favorites.some(r=>r.id===form.dataset.id))updateJournal(form.dataset.id,{collection:name});
    dialog.close();renderRecipes(true);return;
  }
  if(form.id==='quick-start-form'){
    event.preventDefault();if(busy)return;
    const data=new FormData(form);
    const next={...quickDraft};
    for(const field of ['shop','city','diet','cuisine'])next[field]=String(data.get(field));
    for(const field of ['people','budget','minutes'])next[field]=Number(data.get(field));
    if(next.cuisine!==quickDraft.cuisine)next.cuisines=[next.cuisine];
    for(const field of ['allergies','appliances','mealTypes'])next[field]=data.getAll(field);
    next.days=data.getAll('days').map(Number);
    quickAdvanced=Boolean(form.querySelector('details')?.open);
    quickDraft=next;
    if(!next.days.length||!next.mealTypes.length||!next.appliances.length){
      error='Choose at least one cooking day, meal and appliance.';quickAdvanced=true;render();return;
    }
    await generate(next,null,event.submitter?.dataset.estimate==='true');return;
  }
  if(form.id==='kitchen-amount-form'){
    event.preventDefault();if(busy)return;
    const id=form.dataset.id,amount=Number(new FormData(form).get('amount'));
    if(!Number.isFinite(amount)||amount<.01||amount>100000)return;
    const submit=form.querySelector('[type=submit]');submit.disabled=true;
    try{if(await changePantry(id,amount)){saveExpiry(id);dialog.close();kitchenRenderFocus(id);}}finally{submit.disabled=false;}
    return;
  }
  if(form.id==='calorie-form'){event.preventDefault();calorieTracker?.save(form);return;}
  if(form.id==='leftover-form'){
    event.preventDefault();
    if(busy||!form.isConnected)return;
    if(state.result!==carryoverPlan){reviewLeftovers();notify('The plan changed. Check the updated amounts.');return;}
    const submit=form.querySelector('[type=submit]');submit.disabled=true;
    try{
      const data=new FormData(form);
      const amounts=new Map(carryoverFormRows.map(row=>[row.key,data.get('leftover-'+row.key)]));
      const pantry=confirmLeftovers(state.pantry,carryoverFormRows,amounts);
      await generate(state.profile,{pantry,plan:carryoverPlan});
    }catch(error){
      const tip=form.querySelector('#form-error');tip.hidden=false;tip.textContent=error.message;
    }finally{submit.disabled=false;}
    return;
  }
  if(form.id==='checkout-comparison'){
    event.preventDefault();
    const data=new FormData(form),amount=String(data.get('subtotal')??''),fees=String(data.get('fees')??'');
    const cents=v=>/^\d+(?:\.\d{1,2})?$/.test(v)?Math.round(Number(v)*100):NaN;
    const subtotal=cents(amount),fee=fees===''?0:cents(fees);
    const [label,priced]=groceryTotal(groceryQuote());
    const hasExtras=state.extraGroceries?.length>0;
    const ratio=label.match(/(\d+)\/(\d+) priced/);
    const complete=!hasExtras&&!shoppingItems().some(i=>state.checked.includes(i.key))&&priced!==null&&(ratio?ratio[1]===ratio[2]:!label.toLowerCase().includes('subtotal'));
    const estimate=complete?priced:Math.round((state.result?.total??0)*100);
    const basis=complete?'grocery list':'plan estimate before extras';
    const result=form.querySelector('output');
    if(!Number.isSafeInteger(subtotal)||!Number.isSafeInteger(fee)||subtotal>5000000||fee>1000000){result.textContent='Enter valid AED amounts with up to two decimal places.';return;}
    const diff=subtotal-estimate;
    const saved=data.has('saveTotal')&&window.MealdayPricing.remember(state,priceInput().locationId,subtotal+fee);
    result.textContent='Your checkout total: AED '+priceMoney((subtotal+fee)/100)+(delivery()&&!complete?'. Partial prices excluded from comparison.':'. Grocery subtotal: '+(diff===0?'matches the '+basis:'AED '+priceMoney(Math.abs(diff)/100)+(diff>0?' above':' below')+' the '+basis))+'. Entered by you, not verified by Mealday.'+(data.has('saveTotal')?(saved?' Saved to My Week.':' Saved for this session only.'):'');
    return;
  }
  if(form.id==='feedback-form'){
    event.preventDefault();
    await submitFeedback(form);
    return;
  }
  if(form.id==='reminder-form'){
    event.preventDefault();const data=new FormData(form),day=Number(data.get('day')),time=String(data.get('time'));
    const grocery=form.dataset.kind==='groceryReminder',key=grocery?'groceryReminder':'reminder';
    const download=event.submitter?.value==='download';
    try{
      if(download){
      const {weeklyCalendar}=await import(settingsToolsUrl);
      const calendar=weeklyCalendar((day+1)%7,time,new Date(),grocery);
      downloadFile(grocery?'mealday-grocery-reminder.ics':'mealday-weekly-reminder.ics',calendar,'text/calendar;charset=utf-8');
      }
      state[key]={day,time,download};persist();dialog.close();render();
      notify(download?'Open the downloaded file to enable calendar alerts.':'Reminder saved for Home and My week.');}catch(e){notify(e.message);}return;
  }
  if(form.id==='extra-grocery-form'){event.preventDefault();if(view!=='add-grocery'||!form.isConnected)return;const data=new FormData(form),name=String(data.get('item')||'').trim().slice(0,80),quantity=String(data.get('quantity')||'').trim().slice(0,80);if(!name)return;state.extraGroceries=[...(state.extraGroceries||[]),{id:crypto.randomUUID(),name,quantity,checked:false}];shoppingFilter='all';persist();setView('shopping');return;}
  if(form.id==='name-form'){
    event.preventDefault();
    const name=String(new FormData(form).get('name')).trim();
    if(!name)return;
    state.profile={...state.profile,name};
    persist();dialog.close();render();return;
  }
  if(!['preferences','plan-form'].includes(form.id))return;
  event.preventDefault();
  if(busy)return;
  const data=new FormData(form),submit=form.querySelector('button:not([type])');
  if(submit)submit.disabled=true;
  try{
    if(form.id==='preferences'){
      const fields=['city','shop','diet','cuisine'];
      const profile={...state.profile,...Object.fromEntries(fields.map(key=>[key,data.get(key)]))};
      profile.cuisines=[profile.cuisine];
      for(const key of ['budget','people','minutes'])profile[key]=Number(data.get(key));
      for(const key of ['appliances','mealTypes','allergies'])profile[key]=data.getAll(key);
      profile.days=data.getAll('days').map(Number);
      if(!profile.days.length||!profile.mealTypes.length){const el=$('#form-error');el.hidden=false;el.textContent='Select at least one day and one meal.';return;}
      await generate(profile);
    } else if(form.id==='plan-form'){
      const profile={...state.profile};
      for(const field of ['name','shop','city','diet'])profile[field]=String(data.get(field)||'').trim();
      for(const field of ['people','budget','minutes'])profile[field]=Number(data.get(field));
      for(const field of ['mealTypes','allergies','appliances','cuisines','priorities'])profile[field]=data.getAll(field);
      profile.days=data.getAll('days').map(Number);
      if(!profile.days.length||!profile.mealTypes.length||!profile.appliances.length||!profile.cuisines.length){notify('Choose at least one day, meal, appliance and cuisine.');return;}
      if(profile.priorities.length>3){notify('Choose up to 3 meal styles.');return;}
      if(profile.cuisines.includes('UAE mix')&&profile.cuisines.length>1)profile.cuisines=profile.cuisines.filter(x=>x!=='UAE mix');
      profile.cuisine=profile.cuisines[0];
      if(profile.city!==state.profile.city)profile.neighbourhood='';
      if(profile.ramadanMeals)profile.ramadanMeals=profile.ramadanMeals.filter(x=>profile.mealTypes.includes(x==='iftar'?'dinner':'breakfast'));
      if(profile.planGoals&&profile.priorities.join()!==state.profile.priorities?.join())profile.planGoals=[...profile.priorities.map(x=>x.toLowerCase()),...profile.planGoals.filter(x=>['economy','packed','pantry'].includes(x))].slice(0,3);
      await generate(profile,null,event.submitter?.dataset.estimate==='true');
    }
  } finally {if(submit)submit.disabled=false;}
});
async function updatePriceScope(){
    state={...state};
    shoppingRetailer=null;
    persist();
    screen.innerHTML=shopping();
    const previous=state;
    if(previous.result?.plan?.length){
      try{
        const result=await request('/api/quote',{profile:previous.profile,pantry:previous.pantry,plan:previous.result.plan},
          false,previous.pantryDinners,hasStoreEstimate(previous.profile.shop));
        if(state===previous){
          result.pricingMode ||= 'estimate';
          state={...previous,result};persist();
        }
      }catch{if(state===previous)notify('Could not update the plan estimate. Try rebuilding with this supermarket.');}
    }
    if(state.result&&['shopping','week','home'].includes(view))await refreshStorePrices(true);
    else if(view==='shopping')screen.innerHTML=shopping();
    if(view==='shopping')screen.querySelector('[name="shopping-store"]')?.focus({preventScroll:true});
}
document.addEventListener('change',async event=>{
  const el=event.target;
  if(el.id==='entry-city'&&places.includes(el.value)){
    entryCity=el.value;
    $('.entry-city span').textContent=entryCity+' 🇦🇪';
    return;
  }
  if(el.id==='recipe-servings'&&detail&&view==='recipe'){
    const servings=Number(el.value);
    if(!Number.isInteger(servings)||servings<1||servings>24){el.value=recipeServings??state.profile.people;notify('Choose 1 to 24 servings.');return;}
    recipeServings=servings;renderRecipeDetail(detail);
    screen.querySelector('#recipe-servings')?.focus({preventScroll:true});return;
  }
  if(el.dataset.kitchenItem){
    const id=el.dataset.kitchenItem;
    if(busy){el.checked=kitchenTab==='home'?atHome(id):dislikedPantry().includes(id);return;}
    if(kitchenTab==='dislike'){
      const list=dislikedPantry();
      if(el.checked&&list.length>=100){el.checked=false;notify('Choose up to 100 ingredients to leave out.');return;}
      state.profile={...state.profile,dislikedIngredients:el.checked?[...new Set([...list,id])]:list.filter(key=>key!==id)};
      persist();return;
    }
    if(el.checked){el.checked=false;kitchenAmount(id);}
    else if(state.pantry[id]>0){el.checked=true;await changePantry(id,0);}
    else{state.pantryMarked=markedPantry().filter(key=>key!==id);saveExpiry(id,true);persist();kitchenRenderFocus(id);}
    return;
  }
  if(el.dataset.calorie){calorieTracker?.change(el);return;}
  if(el.id==='delivery-zone'&&view==='shopping'){
    M.chooseZone(state.profile,el.value,el.selectedOptions[0].textContent);await updatePriceScope();return;
  }
  const branch=el.id==='market-branch';
  if(view==='shopping'&&(branch||el.name==='shopping-store'&&supermarkets.includes(el.value))){
    if(branch)window.MealdayPricing.select(state.profile,el.value);
    else if(el.value===state.profile.shop)return;
    state={...state,profile:{...state.profile,shop:branch?state.profile.shop:el.value}};
    await updatePriceScope();
    return;
  }
  if(el.id==='store-price-location'){priceLocation=el.value;refreshStorePrices(true);return;}
  if(el.dataset.wizardField&&wizardDraft){const field=el.dataset.wizardField;wizardDraft[field]=field==='minutes'?Number(el.value):el.value;updateWizardContinue();return;}
  if(el.dataset.extra){const item=state.extraGroceries?.find(x=>x.id===el.dataset.extra);if(item){item.checked=el.checked;persist();screen.innerHTML=shopping();}return;}
  if(el.dataset.grocery){const id=el.dataset.grocery;if(el.checked&&state.result?.plan?.length)state.planLocked=true;state.checked=el.checked?[...new Set([...state.checked,id])]:state.checked.filter(key=>key!==id);persist();screen.innerHTML=shopping();Array.from(screen.querySelectorAll('[data-grocery]')).find(input=>input.dataset.grocery===id)?.focus({preventScroll:true});}
  if(el.name==='allergies'&&el.form?.id==='plan-form')syncNoAllergies();
  if(el.id==='saved-collection'||el.id==='saved-category'){
    library[el.id==='saved-category'?'category':'collection']=el.value;renderRecipes(true);$('#'+el.id)?.focus();return;
  }
  if(el.id==='cuisine'||el.id==='diet'){library[el.id]=el.value;loadRecipes();}
});
document.addEventListener('input',event=>{
 if(event.target.id==='kitchen-search'){kitchenQuery=event.target.value;$('#kitchen-results').innerHTML=kitchenRows();return;}
 if(['recipe-search','servings'].includes(event.target.dataset?.calorie)){calorieTracker?.search(event.target);return;}
  if(event.target.form?.id==='checkout-comparison'){event.target.form.querySelector('output').textContent='';return;}
  if(event.target.form?.id==='extra-grocery-form'){event.target.form.querySelector('button[type=submit]').disabled=!event.target.form.elements.namedItem('item').value.trim();return;}
  if(event.target.id==='recipe-note'&&detail){updateJournal(detail.id,{note:event.target.value});return;}
  if(event.target.id==='wizard-name'&&wizardDraft){
    wizardDraft.name=event.target.value;
    updateWizardContinue();
    return;
  }
  if(event.target.id==='wizard-usual-spend'&&wizardDraft){
    wizardDraft.usualWeeklySpend=event.target.value;
    const result=$('#savings-comparison');
    if(result){onboardingMotion.cancel();result.innerHTML=savingsResult(wizardDraft);onboardingMotion.counts(result);}
    return;
  }
  if(event.target.id==='wizard-budget-range'||event.target.id==='wizard-budget-input'){setWizardBudget(event.target);return;}
  if(event.target.id!=='search')return;
  library.q=event.target.value;clearTimeout(libraryDelay);++recipeSequence;library.loading=false;
  if(library.saved){renderRecipes(true);return;}
  suggestRecipes();libraryDelay=setTimeout(()=>loadRecipes(),140);
});
document.addEventListener('keydown',event=>{
  if(event.target.id==='search'&&!event.isComposing){
    if(event.key==='Escape')$('#quick-results').hidden=true;
    if(event.key==='Enter'){rememberSearch();event.target.blur();$('#quick-results').hidden=true;clearTimeout(libraryDelay);if(!library.saved)loadRecipes();}
  }
  if(event.key==='Enter' && !event.isComposing && event.target.id==='wizard-name'){
    event.preventDefault();
    if(canContinue())nextWizard();
  }
});
dialog.addEventListener('close',()=>{if(!dialog.open){swapIndex=null;swapPreview=null;swapUndo=null;}});

const places=['Dubai','Abu Dhabi','Sharjah','Ajman','Ras Al Khaimah','Fujairah','Umm Al Quwain'];
const supermarkets=['LuLu','Carrefour','Spinneys','Waitrose','Union Coop','Nesto','Choithrams',qualityFoodName,'Any supermarket'];
const priorities=[['Quick','⚡','Speedy meals'],['Fresh','⚖️','Fresh and light'],['Family','👨‍👩‍👧‍👦','Family favs'],['Comfort','🥦','Healthy comfort'],['Everyday','🥡','Everyday favourites'],['None','✨','Surprise me'],['Protein','💪','Protein packed']];
const foodTypes=[['Any','🍴','Any'],['Vegetarian','🥕','Vegetarian (with eggs)'],['Vegan','🌱'],['Pescatarian','🐟'],['Eggless vegetarian','🥦'],['Non-vegetarian','🍗']];
const allergyOptions=[['None','🚫','None'],['Gluten','🌾','Gluten free'],['Milk','🥛','Dairy free'],['Egg','🥚','Egg free'],['Peanuts','🥜','Peanut free'],['Tree nuts','🌰','Tree nut free'],['Fish','🐟','Fish free'],['Shellfish','🦐','Shellfish free'],['Sesame','🌰','Sesame free'],['Soy','🫘','Soy free'],['Mustard','🌱','Mustard free']];
const appliances=[['Microwave','microwave'],['Hob','hob'],['Air fryer','fryer'],['Oven','oven']];
const styles=[['UAE mix','','UAE favourites'],['Emirati'],['Arab','','Arab / Middle Eastern'],['South Asian','','South Asian / Desi'],['Turkish']];
let wizardDraft=null,step=0,editing=false;

const pendingSetupKey='mealday.pending-setup.v1';
let setupAccountMode='choice',setupAccountEmail='',setupAccountBusy=false;
function savePendingSetup(){
  try{localStorage.setItem(pendingSetupKey,JSON.stringify({profile:wizardDraft,at:Date.now()}));}
  catch{notify('Keep this tab open to retain your selected preferences.');}
}
function clearPendingSetup(){try{localStorage.removeItem(pendingSetupKey);}catch{}}
function pendingSetup(){
  try{
    const pending=JSON.parse(localStorage.getItem(pendingSetupKey)||'null'),p=pending?.profile;
    if(!p||!Number.isFinite(pending.at)||Date.now()-pending.at>86400000||pending.at>Date.now()+60000)return null;
    if(typeof p.name!=='string'||!Array.isArray(p.days)||!p.days.length||!Array.isArray(p.mealTypes)||!p.mealTypes.length||!Array.isArray(p.cuisines)||!p.cuisines.length||!Array.isArray(p.appliances)||!p.appliances.length)return null;
    return p;
  }catch{return null;}
}
async function finishOnboarding(){
  if(busy||!wizardDraft)return;
  const p=structuredClone(wizardDraft);error='';wizardStory=null;
  setView('setup',false);
  await generate({...p,minutes:Number(p.minutes),cuisine:p.cuisines[0]});
  if(error){clearPendingSetup();quickDraft={...p,cuisine:p.cuisines[0]};quickAdvanced=true;if(planRetry)planRetry.view='quick-start';setView('quick-start',false);}
}
function onboardingAccount(){
  const c=cloudBackup.info(),p=wizardDraft||state.profile,formMode=setupAccountMode!=='choice',signup=setupAccountMode==='register';
  const disabled=setupAccountBusy||busy;
  const available=!['checking','unavailable'].includes(c.status);
  const title=c.account?'Your kitchen, connected.':'Your week starts here.';
  const copy=c.account?'Build your next plan with the preferences you just chose.':'Continue with Google to save your plan, favourite meals and cooking memories.';
  let actions='';
  if(c.account){actions='<p class="setup-account-identity">Signed in as '+esc(c.account.email)+'</p>'+button('Build my week','setup-account-continue','green wide','',''+(disabled?'disabled':''));}
  else actions='<div data-google-signin class="google-signin"></div><p class="setup-account-password-help">New to Mealday? Your first Google sign-in creates an account.</p>';

  return '<section class="setup-account '+(formMode?'setup-account-form-mode':'')+'"><header>'+button('←','setup-account-back','back-circle','','aria-label="Back to your preferences" '+(disabled?'disabled':''))+'<span>mealday<span>.</span></span></header><div class="setup-account-content"><div class="setup-account-avatar"><img src="/chef.png" alt="Mealday chef" width="104" height="132"><span aria-hidden="true">✦</span></div><p class="setup-account-eyebrow">YOUR KITCHEN, YOUR WAY</p><h1>'+title+'</h1><p class="setup-account-copy">'+copy+'</p><p class="setup-account-recap">'+esc(p.people)+' '+(p.people===1?'person':'people')+'<span>·</span>'+esc(p.days.length)+' cooking '+(p.days.length===1?'day':'days')+'<span>·</span>AED '+esc(money(p.budget))+'</p><div class="setup-account-actions">'+actions+'</div>'+
    (error?'<p class="setup-account-error" role="alert">'+esc(error)+'</p>':'')+
    '<p class="setup-account-legal">By creating an account, you agree to our '+button('Terms of service','terms','setup-account-text')+' and '+button('Privacy policy','privacy','setup-account-text')+'.</p>'+
    (!c.account?button('Continue without an account','setup-account-guest','setup-account-skip','',''+(disabled?'disabled':'')):'')+
    '</div><footer>'+icon('shield')+'<span>Your preferences stay with you.</span></footer></section>';
}

const ageGroups=[['under25','','24 and under'],['25-34','','25–34'],['35-44','','35–44'],['45-54','','45–54'],['55plus','','55+'],['private','','Prefer not to say']];
const savingsChoices=[['definitely','','Definitely'],['likely','','Most likely'],['somewhat','','Somewhat'],['no','','Not really']];
const discoveryChoices=[['instagram','social-instagram','Instagram'],['tiktok','social-tiktok','TikTok'],['youtube','social-youtube','YouTube'],['facebook','social-facebook','Facebook'],['word','💬','Word of mouth'],['google','social-play','Google Play'],['other','🌐','Somewhere else']];
const goals=[['prep','📅','Meal prep for the week'],['simple','✨','Find simple recipes'],['solo','🍽️','Feed myself'],['family','👨‍👩‍👧‍👦','Feed my family']];
const obstacles=[['time','⏱️','Not enough time'],['tired','😴','Too tired after work'],['difficult','🤔','Cooking feels difficult'],['ideas','💭','I need meal ideas']];
const cookingTimes=[[15,'','Up to 15 min'],[30,'','15–30 min'],[45,'','30–45 min'],[60,'','45–60 min'],[1440,'','60+ min']];

const steps=[
  {title:'How old are you?',hint:'We only use this information to personalise your experience.',type:'identity'},
  {title:'What are you trying to achieve?',field:'goal',choices:goals,required:true},
  {title:'What prevents you from doing that?',field:'obstacle',choices:obstacles,required:true},
  {title:'Do you feel like you could save more on your shopping?',field:'savingConfidence',choices:savingsChoices,required:true},
  {title:'How long do you usually spend cooking your meals?',hint:'We’ll match recipes to your routine.',field:'minutes',choices:cookingTimes,required:true},
  {title:'Where did you hear about us?',field:'heardAbout',choices:discoveryChoices,required:true},
  {title:'Choose your shop',hint:'Choose where to shop your grocery list.',field:'shop',choices:supermarkets.map(x=>[x,'',x]),required:true,layout:'shops'},
  {title:'How many are you cooking for?',hint:'We’ll scale your meals and budget.',type:'people'},
  {title:'Which days will you cook?',hint:'Pick the days you want meals planned for.',field:'days',choices:DAYS.map((day,index)=>[index,'',day]),multi:true,layout:'days'},
  {title:'Which meals should we plan?',hint:'Choose at least one meal.',field:'mealTypes',choices:[['breakfast','🌅','Breakfast'],['lunch','☀️','Lunch'],['dinner','🌙','Dinner']],multi:true},
  {title:'Where’s your kitchen?',hint:'Choose your city in the UAE.',field:'city',choices:places.map(city=>[city,'pin',city]),required:true},
  {title:'Which cuisines do you enjoy?',hint:'Choose your favourites, or explore a UAE mix.',field:'cuisines',choices:styles,multi:true,layout:'tiles'},
  {title:'What’s your shopping budget?',hint:'Slide to what you’re happy to spend on those days.',type:'budget'},
  {title:'A little planning can add up.',type:'budget-recap'},
  {title:'What matters most?',hint:'Choose up to three priorities.',field:'priorities',choices:priorities,multi:true},
  {title:'How do you like to eat?',hint:'Choose the diet that fits your kitchen.',field:'diet',choices:foodTypes,required:true},
  {title:'Any allergies?',hint:'Pick all that apply, or select None.',field:'allergies',choices:allergyOptions,multi:true,layout:'tiles'},
  {title:'What’s in your kitchen?',hint:'Select at least one to plan with.',field:'appliances',choices:appliances,multi:true,layout:'appliance-scene'},
];
let allergiesReviewed=false;
function onboardingIcon(symbol){
  const shapes={
    'social-instagram':'<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="#d6457b" stroke-width="2.2"/><circle cx="12" cy="12" r="4" fill="none" stroke="#d6457b" stroke-width="2.2"/><circle cx="18" cy="6" r="1.2" fill="#d6457b"/>',
    'social-youtube':'<rect x="1" y="5" width="22" height="15" rx="5" fill="#f00035"/><path d="m10 9 6 3.5-6 3.5z" fill="white"/>',
    'social-facebook':'<circle cx="12" cy="12" r="11" fill="#0866ff"/><path d="M14 22v-9h3l.5-4H14V7c0-1.3.5-2 2-2h2V2.5c-1-.3-2-.4-3-.4-3 0-5 1.8-5 5V9H7v4h3v9" fill="white"/>',
    'social-tiktok':'<path d="M14 2h3c.4 3 2 4 5 4v3c-2 0-3.6-.6-5-1.6V16a6 6 0 1 1-6-6h1v3.2h-1a2.8 2.8 0 1 0 3 2.8Z" fill="#202020"/>',
    'social-play':'<path d="M4 2v20l11-10Z" fill="#35ae70"/><path d="m4 2 14 8-3 2Z" fill="#4da9ed"/><path d="m4 22 14-8-3-2Z" fill="#f1bd35"/><path d="m18 10 4 2-4 2-3-2Z" fill="#ed635c"/>'
  };
  return shapes[symbol]?'<svg viewBox="0 0 24 24" aria-hidden="true">'+shapes[symbol]+'</svg>':Object.hasOwn(ICONS,symbol)?icon(symbol):esc(symbol);
}
function shopArtwork(name){return '<span class="shop-wordmark shop-'+name.toLowerCase().replace(/[^a-z]/g,'')+'">'+(name==='Any supermarket'?'<span aria-hidden="true">🛒</span><small>Any supermarket</small>':esc(name))+'</span>';}
function wizardChoices(field,choices,multi=true){
  const selected=wizardDraft[field];
  return '<div class="quick-choices">'+choices.map(([value,symbol,label])=>{
    const active=value==='None'?allergiesReviewed&&selected.length===0:multi?selected.includes(value):String(selected)===String(value);
    return '<button type="button" class="button quick-choice '+(active?'selected':'')+'" data-action="'+(multi?'pick-many':'pick-one')+'" data-field="'+field+'" data-id="'+esc(value)+'" aria-pressed="'+active+'">'+(symbol?'<span class="quick-choice-icon" aria-hidden="true">'+onboardingIcon(symbol)+'</span>':'')+esc(label||value)+'</button>';
  }).join('')+'</div>';
}
function wizardSection(title,content){return '<fieldset class="quick-section"><legend>'+esc(title)+'</legend>'+content+'</fieldset>';}
let entryCity='';
let splashPending=location.hash==='#welcome'||(!state.result&&!location.hash);
let splashTimer;
function dismissSplash(){
  splashPending=false;
  clearTimeout(splashTimer);
  if(view==='welcome')render();
}
function welcome(){
  const logo='<span class="entry-brand">mealday<span>.</span><svg viewBox="0 0 34 18" aria-hidden="true"><path d="M15 17Q-1 18 1 3Q15 2 15 17M17 17Q18 0 33 1Q32 15 17 17" fill="currentColor"/></svg></span>';
  if(splashPending){
    if(!splashTimer){
      splashTimer=setTimeout(dismissSplash,950);
      if(typeof Image==='function'){
        const dish=new Image();dish.fetchPriority='high';dish.src='/recipes/arab-shakshuka.webp';
      }
    }
    return '<button type="button" class="entry-splash" data-action="skip-splash" aria-label="Open Mealday">'+logo+'<span>Let’s get cooking.</span></button>';
  }
  const city=entryCity||(places.includes(state.profile.city)?state.profile.city:places[0]);
  return `<div class="entry-welcome">
    <div class="entry-sun">
      <div class="entry-dish">
        <div class="entry-pan"><img src="/recipes/arab-shakshuka.webp" alt="Shakshuka" fetchpriority="high"></div>
        <label class="entry-city">${icon('MapPin')}<span>${city} 🇦🇪</span>${icon('ChevronDown')}
          <select aria-label="Emirate" id="entry-city">${places.map(place=>'<option'+(place===city?' selected':'')+'>'+place+'</option>').join('')}</select>
        </label>
        <button class="entry-more" data-action="entry-options" aria-label="More options">•••</button>
        <div class="entry-sticker"><b>7 days</b>one plan</div>
      </div>
      <div class="entry-logo">${logo}</div>
      <div><h1>Your week,<br>served up.</h1><p>Plan meals and shop for groceries within your budget.</p></div>
    </div>
    <div class="entry-actions">
      <button data-action="uae-filters">Get started</button>
      <button data-action="account-login">I already have an account</button>
    </div>
  </div>`;
}
function beginWizard(edit){
  clearPendingSetup();setupAccountMode='choice';error='';
  editing=edit;step=0;wizardStory=null;previousWizardStep=-1;error='';wizardDraft=JSON.parse(JSON.stringify(state.profile));
  if(!edit&&entryCity)wizardDraft.city=entryCity;
  if(!edit&&!state.result)wizardDraft.shop='Any supermarket';
  allergiesReviewed=false;
  wizardDraft.name??='';
  wizardDraft.cuisines??=[wizardDraft.cuisine];wizardDraft.priorities=(wizardDraft.priorities??['Everyday']).slice(0,3);
  setView('setup',false);
}
function backWizard(){
  if(busy)return;
  error='';
  if(wizardStory){wizardStory=null;renderWizard(false);return;}
  if(step===0){setView(editing?'plan':'welcome',false);return;}
  step--;renderWizard(false);
}
function toggleWizard(field,value){
  if(field==='allergies')allergiesReviewed=true;
  if(field==='days')value=Number(value);
  const now=wizardDraft[field]||[];
  if((field==='allergies'||field==='priorities')&&value==='None'){
    wizardDraft[field]=[];
  }else if(field==='cuisines'&&value==='UAE mix'){
    wizardDraft[field]=now.includes(value)?[]:[value];
  }else if(now.includes(value)){
    wizardDraft[field]=now.filter(x=>x!==value);
  }else if(field!=='priorities'||now.length<3){
    wizardDraft[field]=[...now.filter(x=>field!=='cuisines'||x!=='UAE mix'),value];
  }
  error='';renderWizard();
  Array.from(screen.querySelectorAll('[data-action="pick-many"]')).find(choice=>choice.dataset.id===String(value))?.focus({preventScroll:true});
}
function setWizardBudget(el){
  const value=Number(el.value);
  const input=$('#wizard-budget-input');
  const range=$('#wizard-budget-range');
  if(el===range)input.value=el.value;
  else range.value=String(Math.max(30,Math.min(600,value)));
  wizardDraft.budget=value;
  $('#wizard-budget-value').textContent=el.value?money(value):'—';
  onboardingMotion.pulse($('#wizard-budget-value'));
  updateWizardContinue();
}
function renderGeneration(ready=false){
  const title=ready?'Your week is ready':(wizardDraft.name?wizardDraft.name+', we’re building your week…':'We’re building your week…');
  const tasks=ready?['Preferences applied','Meals scheduled','Grocery list ready']:['Matching recipes to your preferences','Lining up meals for the week','Putting together your grocery list'];
  return '<section class="wizard generation '+(ready?'generation-ready':'generation-working')+'" role="status"><h1>'+esc(title)+'</h1><div class="food-orbit" aria-hidden="true">'+
    '<div><img src="/chef.png" alt=""><b>mealday</b></div>'+
    ['🥒','🍋','🥑','🍅','🫑','🥬','🍆','🧄'].map((food,index)=>'<span class="food-track" style="--angle:'+index*45+'deg"><i>'+food+'</i></span>').join('')+
    '</div><ul class="generation-list">'+tasks.map((task,index)=>'<li style="--task-delay:'+index*160+'ms"><span aria-hidden="true">'+(ready?icon('check'):'')+'</span>'+task+'</li>').join('')+'</ul></section>';
}
function storyWall(){
  const rows=[
    [['📅','Your cooking days','A plan that follows the days you choose.'],['🍽️','Meals for your household','Portions shaped around your servings.'],['🥕','A place for your pantry','Keep track of ingredients you already have.']],
    [['🛒','One shopping list','Bring recipe ingredients together in one place.'],['💚','Save your favourites','Keep meals you want to cook again.'],['📝','Your own recipe notes','Remember the tweaks that worked for you.']],
    [['👨‍🍳','Cook step by step','Follow the recipe one step at a time.'],['⭐','Your tastes matter','Ratings help shape future suggestions.'],['🥗','Find your next meal','Search recipes and filter your favourites.']]
  ];
  return '<div class="ref-card-wall '+(storyCardsPaused?'ref-paused':'')+'">'+rows.map((cards,index)=>{
    const row=cards.map(([symbol,title,copy])=>'<article class="ref-feature-card"><span aria-hidden="true">'+symbol+'</span><b>'+title+'</b><p>'+copy+'</p></article>').join('');
    return '<div class="ref-wall-row row-'+index+'"><div class="ref-wall-track"><div class="ref-card-set">'+row+'</div><div class="ref-card-set" aria-hidden="true">'+row+'</div></div></div>';
  }).join('')+'</div>';
}
function renderStory(){
  onboardingMotion.cancel();
  const p=wizardDraft;
  let body='',title='';
  if(wizardStory==='chef'){
    title='Planning for meals is time-consuming…';
    body='<div class="ref-chef-stage"><img src="/chef.png" alt="Mealday chef"></div><p class="ref-story-copy">Tell us what you enjoy. We’ll help bring your meals and shopping list together.</p>';
  }else if(wizardStory==='time'){
    title='Plan your week in one place';
    body='<div class="ref-stopwatch" aria-hidden="true">'+icon('time')+'</div><p class="ref-time-copy">Choose your meals together, then cook at your own pace.</p><div class="ref-time-chart" aria-label="One weekly plan for '+p.days.length+' cooking days"><div><i class="ref-bar-plan"></i><b>1</b><span>weekly plan</span></div><div><i class="ref-bar-days" style="--day-height:'+Math.max(25,p.days.length/7*125)+'px"></i><b>'+p.days.length+'</b><span>cooking '+(p.days.length===1?'day':'days')+'</span></div></div><p class="ref-chart-caption">Less deciding. More time for your kitchen.</p>';
  }else{
    title='Made for your weekly kitchen';
    body='<p class="ref-wall-hint">Your meals, your preferences, your routine.</p>'+storyWall()+button(storyCardsPaused?'Play card animation':'Pause card animation','story-motion','ref-motion-control','','aria-pressed="'+storyCardsPaused+'"');
  }
  screen.innerHTML='<div class="wizard reference-story story-'+wizardStory+'"><div class="wizard-header">'+button('←','back-step','back-circle','','aria-label="Go back"')+'<span class="setup-step">'+(step+1)+' of '+steps.length+'</span><progress max="'+steps.length+'" value="'+(step+1)+'" aria-label="Setup progress"></progress></div><div class="wizard-body ref-story-body" data-step="story-'+wizardStory+'"><h1>'+title+'</h1>'+body+'</div><div class="wizard-footer">'+button(wizardStory==='benefits'?'Build my week':'Continue','story-next','green wide')+'</div></div>';
}
async function nextStory(){
  if(busy||!wizardStory)return;
  const last=wizardStory==='benefits';wizardStory=null;
  if(last){if(editing||cloudBackup.info().account)await finishOnboarding();else{savePendingSetup();setupAccountMode='choice';setView('account',false);}}
  else{step++;renderWizard(false);}
}
function savingsResult(p){
  const result=savingsComparison(p.usualWeeklySpend,p.budget);
  if(!result)return '<div class="ref-savings-empty"><p>Enter your usual spend above to compare it with your AED '+money(p.budget)+' budget.</p></div>';
  if(!result.weekly)return '<div class="savings-neutral"><b>No savings projected yet</b><p>'+(result.over?'Your budget is AED '+money(result.over)+' above your usual spend.':'Your budget matches your usual spend.')+' You can go back to adjust it.</p></div>';
  return '<div class="ref-savings-reveal"><p class="ref-save-lead">You could spend less by</p><strong class="ref-save-value" data-delay="850" data-count="'+result.weekly+'" aria-label="AED '+money(result.weekly)+'">AED '+money(result.weekly)+'</strong><p class="ref-save-period">on these meals each week</p><div class="ref-save-year"><b data-delay="1900" data-count="'+result.yearly+'" data-suffix=" / year" aria-label="AED '+money(result.yearly)+' per year">AED '+money(result.yearly)+' / year</b><p>if you meet this budget for 52 weeks</p></div></div>';
}
function renderWizard(preserveScroll=true){
  if(wizardStory){renderStory();return;}
  onboardingMotion.cancel();
  const entering=previousWizardStep!==step;
  const direction=step<previousWizardStep?'back':'forward';
  const progressFrom=Math.max(0,previousWizardStep+1)/steps.length;
  previousWizardStep=step;
  const scroll=preserveScroll?screen.querySelector('.wizard-body')?.scrollTop??0:0;
  const current=steps[step],p=wizardDraft;
  if(!p)return;
  let body='';
  if(current.type==='food'){
    body='<label class="field">Diet'+dropdown('wizard-diet',foodTypes.map(x=>x[0]),p.diet).replace('name="wizard-diet"','data-wizard-field="diet"')+'</label>'+wizardSection('Ingredients to avoid',wizardChoices('allergies',allergyOptions))+'<p class="allergy-note">Select None if no exclusions apply. Always check packaged food labels.</p>';
  }else if(current.type==='identity'){
    body='<label class="identity-name">Your first name<input id="wizard-name" class="control wizard-name" aria-label="Your name" autocomplete="given-name" maxlength="40" placeholder="Your first name" value="'+esc(p.name)+'"></label><div class="wizard-choices rows">'+ageGroups.map(([value,symbol,label])=>'<button type="button" class="wizard-choice '+(p.ageGroup===value?'selected':'')+'" data-action="pick-one" data-field="ageGroup" data-id="'+value+'" aria-pressed="'+(p.ageGroup===value)+'">'+label+'</button>').join('')+'</div>';
  }else if(current.type==='name'){
    body='<input id="wizard-name" class="control wizard-name" aria-label="Your name" type="text" autocomplete="given-name" maxlength="40" placeholder="Your first name" value="'+esc(p.name)+'">';
  }else if(current.type==='intro'){
    body='<div class="intro-message"><img src="/chef.png" alt=""><p>Pick your preferences once. Mealday uses them to build a meal plan and shopping list for your kitchen.</p></div>';
  }else if(current.type==='people'){
    body='<div class="counter">'+button('−','people','counter-button','','data-id="-1" aria-label="One fewer person" '+(p.people===1?'disabled':''))+
      '<div><strong>'+p.people+'</strong><small>'+(p.people===1?'person':'people')+'</small></div>'+
      button('+','people','counter-button','','data-id="1" aria-label="One more person" '+(p.people===12?'disabled':''))+'</div>';
  }else if(current.type==='budget'){
    body='<div class="wizard-budget"><small>AED</small><strong id="wizard-budget-value">'+money(p.budget)+'</strong><p>for '+p.days.length+(p.days.length===1?' day':' days')+' · '+p.people+(p.people===1?' person':' people')+'</p></div>'+
     '<input id="wizard-budget-range" aria-label="Shopping budget slider" type="range" min="30" max="600" step="5" value="'+Math.max(30,Math.min(600,p.budget))+'"><div class="range-labels"><span>AED 30</span><span>AED 600</span></div>'+
     '<label class="field">Or enter your budget<input id="wizard-budget-input" class="control" type="number" min="20" max="5000" step="0.01" value="'+esc(p.budget)+'"></label>';
  }else if(current.type==='budget-recap'){
    body='<div class="reference-savings"><div class="ref-surprise" aria-hidden="true">🤯</div><details class="ref-spend-editor" '+(savingsComparison(p.usualWeeklySpend,p.budget)?'':'open')+'><summary>Compare your weekly spend</summary><p>Your budget: <b>AED '+money(p.budget)+'</b> · '+p.days.length+' cooking days · '+p.people+' people</p><label for="wizard-usual-spend">Usual spend on these same meals (AED)</label><input id="wizard-usual-spend" class="control" type="number" inputmode="decimal" min="0.01" max="50000" step="0.01" placeholder="e.g. 600" value="'+esc(p.usualWeeklySpend??'')+'"></details><div id="savings-comparison" aria-live="polite" aria-atomic="true">'+savingsResult(p)+'</div><p class="ref-estimate-note">Potential savings from your spend versus your chosen budget. Catalogue prices are estimates; savings are not guaranteed.</p></div>';
  }else if(current.type==='review'){
    const dinners=p.mealTypes.map(cap).join(', ');
    const days=p.days.map(day=>DAYS[day]).join(', ');
    const time=p.minutes===1440?'60+ min':p.minutes+' min max';
    const mood=p.priorities.map(priority=>priorities.find(([key])=>key===priority)?.[2]||priority);
    const diet=p.diet==='Any'?'Any diet':p.diet;
    const recap=[
      ['shopping','Your shop',p.shop+' · AED '+money(p.budget),p.city+' · weekly grocery budget'],
      ['week','Your cooking week',dinners+' for '+p.people+(p.people===1?' person':' people'),[days,time,p.appliances.join(', ')].join(' · ')],
      ['leaf','Your food preferences',[diet,...mood].join(' · '),[p.cuisines.join(', '),p.allergies.length?'Avoiding '+p.allergies.join(', '):'No ingredients excluded'].join(' · ')],
    ];
    body=wizardSection('Available appliances',wizardChoices('appliances',appliances))+'<p class="quick-help">Select at least one appliance. No oven? Leave it unselected.</p><dl class="wizard-review">'+recap.map(([symbol,label,title,detail])=>'<div><dt>'+label+icon(symbol)+'</dt><dd><strong>'+esc(title)+'</strong><p>'+esc(detail)+'</p></dd></div>').join('')+'</dl><p class="quick-help">Name, shop, city, cuisine and meal styles can be changed later in Preferences.</p>';
  }else{
    const layout=current.layout||'rows';
    const selected=p[current.field];
    const countText=current.field==='days'?selected.length+(selected.length===1?' day selected':' days selected'):
      current.field==='priorities'?selected.length+' of 3 selected':'';
    body='<div class="wizard-options">'+(current.field==='days'?'<p class="selected-count" aria-live="polite">'+countText+'</p>':'')+
      (current.field==='priorities'?'<span class="visually-hidden" aria-live="polite">'+countText+'</span>':'')+
      '<div class="wizard-choices '+layout+(current.multi?'':' single-choice')+'">'+(layout==='appliance-scene'?'<img src="/appliance-kitchen.jpg" alt="">':'')+current.choices.map(([value,symbol,label])=>{
        const active=value==='None'?(current.field!=='allergies'||allergiesReviewed)&&selected.length===0:current.multi?selected.includes(value):String(selected)===String(value);
        const disabled=current.field==='priorities'&&selected.length===3&&!active&&value!=='None';
        const artwork=onboardingIcon(symbol);
        return '<button type="button" class="wizard-choice '+(active?'selected':'')+'" data-action="'+(current.multi?'pick-many':'pick-one')+'" data-field="'+current.field+'" data-id="'+esc(value)+'" aria-pressed="'+active+'" '+(disabled?'disabled':'')+'>'+
          (symbol&&layout!=='appliance-scene'?'<span class="choice-icon" aria-hidden="true">'+artwork+'</span>':'')+
          '<span class="choice-label">'+(layout==='shops'?shopArtwork(value):esc(label||value))+'</span><span class="choice-mark" aria-hidden="true">'+(active?'✓':'○')+'</span></button>';
      }).join('')+'</div>'+(current.field==='allergies'?'<p class="allergy-note">Always check packaged food labels.</p>':'')+'</div>';
  }
  screen.innerHTML='<div class="wizard"><div class="wizard-header">'+button('←','back-step','back-circle','','aria-label="Go back" '+(busy?'disabled':''))+
   '<span class="setup-step">'+(step+1)+' of '+steps.length+'</span><span class="wizard-progress" style="--progress-from:'+(entering?progressFrom:(step+1)/steps.length)+';--progress-to:'+((step+1)/steps.length)+'"><progress max="'+steps.length+'" value="'+(step+1)+'" aria-label="Setup progress"></progress><span aria-hidden="true"></span></span></div>'+
   '<div class="wizard-body '+(entering?'motion-'+direction:'motion-selection')+'" data-step="'+(current.type||current.field)+'"><h1>'+esc(current.title)+'</h1>'+
   (current.hint?'<p class="wizard-hint">'+esc(current.hint)+'</p>':'')+body+'</div>'+
   '<div class="wizard-footer">'+(error?'<p class="notice" role="alert">'+esc(error)+'</p>'+planRecovery():'')+
   button(step===steps.length-1?'Generate plan':'Continue','next-step','green wide'+(step===steps.length-1?' generate-button':''),'',canContinue()?'':'disabled')+'</div></div>';
  screen.querySelector('.wizard-body').scrollTop=scroll;
  onboardingMotion.counts(screen);
  if(!entering&&current.type==='people')onboardingMotion.pulse(screen.querySelector('.counter strong'));
}
function canContinue(){
  if(busy||!wizardDraft)return false;
  const current=steps[step],p=wizardDraft;
  if(current.type==='people')return Number.isInteger(p.people)&&p.people>=1&&p.people<=12;
  if(current.type==='food')return foodTypes.some(x=>x[0]===p.diet)&&allergiesReviewed;
  if(current.type==='review')return p.appliances.length>0;
  if(current.type==='identity')return Boolean(p.name.trim())&&ageGroups.some(([id])=>id===p.ageGroup);
  if(current.type==='name')return Boolean(p.name.trim());
  if(current.type==='budget')return Number.isFinite(p.budget)&&p.budget>=20&&p.budget<=5000;
  if(current.field==='allergies')return allergiesReviewed;
  if(current.field==='shop')return supermarkets.includes(p.shop);
  if(['days','cuisines','mealTypes','appliances'].includes(current.field))return p[current.field].length>0;
  return !current.required||current.choices.some(([value])=>value===p[current.field]);
}
function updateWizardContinue(){
  const next=screen.querySelector('[data-action="next-step"]');
  if(next)next.disabled=!canContinue();
}
async function nextWizard(){
  if(!canContinue())return;
  const current=steps[step],p=wizardDraft;
  if(current.type==='name'||current.type==='identity')p.name=p.name.trim();
  if(!editing&&current.field==='goal'){
    p.people=p.goal==='solo'?1:p.goal==='family'?4:p.people;
    p.priorities=p.goal==='simple'?['Quick']:p.goal==='family'?['Family']:['Everyday'];
  }
  if(!editing&&current.field==='obstacle'&&['time','tired','difficult'].includes(p.obstacle)){
    p.priorities=[...new Set([...p.priorities,'Quick'])];
  }
  error='';
  if(current.field==='obstacle'){wizardStory='chef';renderStory();return;}
  if(current.field==='heardAbout'){wizardStory='time';renderStory();return;}
  if(step<steps.length-1){step++;renderWizard(false);return;}
  wizardStory='benefits';renderStory();
}
let quickDraft=null,quickAdvanced=false;
function shorterDayCount(p){
  const matches=Number(error.match(/^Only (\d+) different /)?.[1]);
  return matches>0&&matches<p.days.length?matches:p.days.length-1;
}
function quickStart(){
  const p=quickDraft||structuredClone(state.profile);
  const field=(title,name,values,selected)=>'<label class="field">'+title+dropdown(name,values,selected)+'</label>';
  const multi=(title,name,values,selected)=>'<fieldset class="quick-section"><legend>'+title+'</legend>'+chips(name,values,selected)+'</fieldset>';
  const cuisine='<label class="field">Cuisine<select name="cuisine" class="control">'+styles.map(([value,,label])=>'<option value="'+esc(value)+'" '+(value===p.cuisine?'selected':'')+'>'+esc(label||value)+'</option>').join('')+'</select></label>';
  const storeError=planRetry?.view===view&&planRetry.state===state;
  const hint=error?'<div class="notice" role="alert"><strong>'+(storeError?'QualityFood pricing':'Let’s adjust your plan')+'</strong><p>'+esc(error.replace(/ after recent-history exclusions/,'').replace(/,? or allow recently suggested meals in Plan settings/,''))+'</p>'+
    (storeError?'<p>You can use catalogue pack estimates with the same budget and preferences.</p>':'<p>Your budget, diet and exclusions stay as entered. Edit the time or days below.</p>')+'</div>'+planRecovery():'';
  return '<section class="quick-start-page"><header>'+button('Back','quick-cancel','ghost small','back',busy?'disabled':'')+'<h1>Plan your first week</h1><p>No account or payment required.</p></header>'+
    hint+'<form id="quick-start-form" class="plan-form"><fieldset class="surface-card quick-start-fields" '+(busy?'disabled':'')+'><legend>Your dinner plan</legend>'+
    '<label class="field">People<input class="control" name="people" type="number" min="1" max="12" step="1" required value="'+esc(p.people)+'"></label>'+cuisine+
    '<label class="field">Weekly budget (AED)<input class="control" name="budget" type="number" min="20" max="5000" step="0.01" required value="'+esc(p.budget)+'"></label>'+
    '<p class="quick-help">5 weekday dinners · 30 min · hob</p>'+
    '<details class="optional-preferences" '+(quickAdvanced||error?'open':'')+'><summary>Diet, allergies &amp; cooking preferences</summary><div class="optional-fields">'+
    '<div class="quick-start-grid">'+field('City','city',places,p.city)+field('Preferred supermarket (price references)','shop',supermarkets,p.shop)+field('Maximum cooking time','minutes',[15,20,30,45,60,90,120,240,1440],p.minutes)+field('Diet','diet',foodTypes.map(x=>x[0]),p.diet)+'</div>'+
    multi('Ingredients to avoid','allergies',allergyOptions.filter(x=>x[0]!=='None').map(x=>[x[0],x[0]]),p.allergies)+'<p class="quick-help">Always check ingredient labels.</p>'+
    multi('Appliances','appliances',appliances.map(x=>[x[0],x[0]]),p.appliances)+multi('Cooking days','days',DAYS.map((name,i)=>[i,name]),p.days)+
    multi('Meals to plan','mealTypes',[['breakfast','Breakfast'],['lunch','Lunch'],['dinner','Dinner']],p.mealTypes)+'</div></details>'+
    '<button type="submit" class="button green wide">'+(busy?'Building your plan…':'Build my week')+'</button>'+
    (error&&!storeError&&p.minutes<30?button('Try up to 30 minutes','quick-more-time','ghost wide'):'')+
    (error&&!storeError&&p.days.length>1?button('Try '+shorterDayCount(p)+(shorterDayCount(p)===1?' day':' days'),'quick-fewer','ghost wide'):'')+'</fieldset></form></section>';
}
function preferenceCards(title,subtitle,name,rows,selected,single=false){
 const cards=rows.map(([key,glyph,description,svg])=>{
  const label=name==='allergies'&&key!=='None'?key:(description||key);
  if(key==='None'&&name==='allergies')return '<button type="button" class="preference-tile no-allergies" data-action="clear-plan-allergies" aria-pressed="'+!selected?.length+'"><span aria-hidden="true">'+glyph+'</span><strong>None</strong></button>';
  const checked=single?selected===key:selected?.includes(key);
  return '<label class="preference-choice"><input type="'+(single?'radio':'checkbox')+'" name="'+name+'" value="'+esc(key)+'" '+(checked?'checked':'')+'><span class="preference-tile"><span aria-hidden="true">'+(svg?glyph:esc(glyph))+'</span><strong>'+esc(label)+'</strong></span></label>';
 }).join('');
 return '<fieldset class="plan-tile-section"><legend>'+esc(title)+'</legend>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'<div class="preference-grid">'+cards+'</div></fieldset>';
}
function syncNoAllergies(){
 const form=$('#plan-form');const none=form?.querySelector('.no-allergies');
 if(none)none.setAttribute('aria-pressed',String(!form.querySelector('[name=allergies]:checked')));
}
function planSettings(){
  const p=planRetry?.view==='plan'&&planRetry.state===state?planRetry.profile:state.profile;
  const group=(title,name,values,selected)=>'<fieldset class="surface-card plan-section pref-choices"><legend>'+esc(title)+'</legend>'+chips(name,values,selected||[])+'</fieldset>';
  return '<header class="utility-heading preferences-heading"><div><h1>Preferences</h1></div>'+button('Scan a meal','open-calories','ghost preference-camera','camera')+'</header>'+
    (error?'<p class="notice" role="alert">'+esc(error)+'</p>'+planRecovery():'')+
    button('10 filters & savings','uae-filters','green wide','SlidersHorizontal')+'<form id="plan-form" class="plan-form">'+group('Cooking days','days',DAYS.map((x,i)=>[i,x.slice(0,3)]),p.days)+
    '<div class="surface-card plan-section"><label class="field">Household servings<input class="control" name="people" type="number" min="1" max="12" required value="'+esc(p.people)+'"></label><label class="field">Weekly budget (AED)<input class="control" name="budget" type="number" min="20" max="5000" step=".01" required value="'+esc(p.budget)+'"></label><label class="field">Maximum cooking time'+dropdown('minutes',[15,20,30,45,60,90,120,240,1440],p.minutes)+'</label></div>'+
    group('Meals to plan','mealTypes',[['breakfast','Breakfast'],['lunch','Lunch'],['dinner','Dinner']],p.mealTypes)+
    preferenceCards('Dietary needs','','diet',foodTypes,p.diet,true)+
    preferenceCards('Allergens','Choose ingredients to avoid. Always check packaged food labels.','allergies',allergyOptions,p.allergies)+
    preferenceCards('Kitchen appliances','Select at least one to plan with','appliances',appliances.map(([name,glyph])=>[name,icon(glyph),name,true]),p.appliances)+
    '<details class="surface-card plan-section optional-preferences"><summary>Personalise further</summary><div class="optional-fields"><label class="field">Your name (optional)<input class="control" name="name" autocomplete="given-name" maxlength="40" value="'+esc(p.name)+'"></label><label class="field">City'+dropdown('city',places,p.city)+'</label><label class="field">Preferred supermarket (price references)'+dropdown('shop',supermarkets,p.shop)+'</label>'+group('Cuisines','cuisines',styles.map(x=>[x[0],x[2]||x[0]]),p.cuisines||[p.cuisine])+group('Meal styles · up to 3','priorities',priorities.filter(x=>x[0]!=='None').map(x=>[x[0],x[2]]),p.priorities)+'<details class="meal-style-rules"><summary>How meal styles match</summary><p>Recipes match any chosen style, plus every other filter. Speedy: 30 min or less. Everyday: 60 min or less, up to 15 ingredients. Family: a rice, pasta, potato, bread or wrap dish in 45 min or less. Comfort: a warm staple or pulse dish. Fresh: at least 150 g vegetables and up to 600 estimated kcal per serving. Protein: at least 25 g estimated protein per serving. Fresh and Protein require complete nutrition data.</p></details>'+'</div></details>'+
    '<div class="setting-list">'+settingRow('Kitchen pantry','go-pantry','Manage ingredients you already have')+'</div><button class="button green wide" '+(busy?'disabled':'')+'>'+icon('refresh')+(busy?'Building your plan…':'Apply & rebuild plan')+'</button></form>';
}
function settingRow(label,action,note=''){
  const symbols={'uae-filters':'SlidersHorizontal','md-saved':'Heart','go-plan':'SlidersHorizontal','contact':'MessageCircle','share-app':'Share2','terms':'Lock','rate-app':'Star','request-feature':'MessageCircle','delete-account':'Trash2','open-calories':'ScanLine','edit-name':'people','edit-setup':'leaf','open-recipes':'recipes','go-history':'week','go-pantry':'pantry','go-home':'hob','review-setup':'check','language':'globe','weekly-reminder':'Bell','cloud-account':'cloud','export-backup':'download','share-plan':'share','privacy':'shield','clear-saved':'Heart','settings-reset':'refresh'};
  const disabled=(action==='share-plan'&&!state.result)||(action==='delete-account'&&deletingAccount);
  return '<button type="button" class="setting-row '+(['clear-saved','settings-reset'].includes(action)?'setting-destructive':'')+'" data-action="'+action+'" '+(disabled?'disabled':'')+'><span class="setting-symbol" aria-hidden="true">'+icon(symbols[action]||'gear')+'</span><span class="setting-label"><strong>'+esc(label)+'</strong>'+(note?'<small>'+esc(note)+'</small>':'')+'</span><span class="setting-chevron" aria-hidden="true">›</span></button>';
}

function cookingDate(value){return value?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'Date not recorded';}
function cookingHistoryPage(){
  const entries=historyEntries(cookingHistory),recipes=new Set(entries.map(e=>e.recipeId));
  return '<div class="subpage-back">'+button('Back to kitchen','go-pantry','ghost','back')+'</div><header class="utility-heading"><h1>Cooking history</h1><p>Saved independently of your meal plan.</p></header>'+
    '<div class="surface-card cooking-history-summary"><strong>'+entries.length+(entries.length===1?' cook':' cooks')+'</strong><p>'+recipes.size+(recipes.size===1?' recipe':' recipes')+' · Rebuilding your plan keeps this history.</p></div>'+
    (entries.length?'<ul class="cooking-history-list">'+entries.map(e=>'<li class="surface-card"><span class="history-check" aria-hidden="true">'+icon('check')+'</span><div><h2>'+esc(e.name||'Previously cooked recipe')+'</h2><p>'+esc(cookingDate(e.cookedAt))+(e.cookedAt?'':' · imported from your earlier saved marks')+'</p>'+button('View recipe','recipe','ghost small','right','data-id="'+esc(e.recipeId)+'"')+'</div></li>').join('')+'</ul>':emptyState('No cooked meals yet. Mark a recipe as cooked to start your history.','Browse recipes','open-recipes'));
}
function settings(){
 const {profile:p,reminder}=state,{account}=cloudBackup.info();
 const name=p.name?.trim(),shop=p.shop||'Any supermarket';
 const group=(title,rows)=>`<section class="settings-section"><h2>${title}</h2><div class="setting-list">${rows}</div></section>`;
 const row=(label,action,note='')=>`<button type="button" class="setting-row" data-action="${action}" ${action==='delete-account'&&deletingAccount?'disabled':''}>
  <span class="setting-label"><strong>${label}</strong>${note?'<small>'+esc(note)+'</small>':''}</span>
  ${action.endsWith('-reminder')?'<span class="reminder-toggle '+((action==='weekly-reminder'?reminder:state.groceryReminder)?'scheduled':'')+'" aria-hidden="true"><span></span></span>':'<span class="setting-chevron" aria-hidden="true">›</span>'}</button>`;
 return `<div class="phone-settings simple-settings profile-page">
 <header class="settings-heading"><p>Your account</p><h1>Settings</h1></header>
 <div class="settings-profile">
  <div><h2>${name?'Hi, '+esc(name):'Hi there'}</h2>
  ${button('','edit-name','ghost icon-only','edit','aria-label="Edit your name"')}</div>
  <span class="account-state">${account?'Signed in':'Guest'}</span>
  <p>${shop==='Any supermarket'?'Any supermarket':'Shopping at '+esc(shop)}</p>
 </div>
 ${group('App',row('Rate Mealday','rate-app')+row('Request a feature','request-feature')+row('Language','language',languages.name())+row('Reset saved meals','clear-saved','Clear your favourites list')+row('Reset suggested meal history','reset-suggestions','Get fresh meal suggestions'))}
 ${group('Notifications',row('Weekly plan reminder','weekly-reminder',reminder?DAYS[reminder.day]+' at '+reminder.time+' · Weekly':'Choose a day and time for your calendar')+row('Grocery reminder','grocery-reminder',state.groceryReminder?DAYS[state.groceryReminder.day]+' at '+state.groceryReminder.time+' · Weekly':'Choose when to shop'))}
 ${group('Support',row('Share Mealday','share-app')+row('Contact us','contact')+row('Manage subscription','subscription'))}
 ${group('Legal',row('Privacy policy','privacy')+row('Terms of service','terms'))}
 ${group('Account',row(account?'Account & sync':'Sign in','cloud-account')+row('Plan preferences','go-plan')+row('Recipe library','open-recipes')+row('Download kitchen backup','export-backup')+row('Reset this kitchen','settings-reset')+(account?row(deletingAccount?'Deleting account…':'Delete my account','delete-account'):''))}
 </div>`;
}
function readFeedbackDraft(){
  try{return localStorage.getItem(feedbackDraftKey)||'';}catch{return '';}
}
function openFeedback(kind,showForm=false,recipe=null){
  if(kind==='rating'&&!showForm){
    openDialog('Enjoying Mealday?','', '<div class="rating-welcome"><img src="/chef.png" alt="" width="120" height="120"><p>Tell us what’s working and what we could do better.</p>'+button('Sure!','rating-continue','wide')+button('Not today','close','ghost wide')+'</div>');
    dialog.classList.toggle('rating-dialog',true);return;
  }
  const raw=recipe?'':readFeedbackDraft();
  let draft={};
  try{const saved=JSON.parse(raw);if(saved?.kind===kind)draft=saved;}catch{}
  const isRating=kind==='rating',isSupport=kind==='support';
  const title=recipe?'Report a recipe issue':isRating?'Rate Mealday':isSupport?'Contact us':'Request a feature';
  const question=recipe?'What needs correcting?':isRating?'Your feedback (optional)':isSupport?'How can we help?':'What would you like Mealday to do?';
  const context=recipe?('Recipe: '+recipe.name+' ('+recipe.id+')').slice(0,650):'';
  openDialog(title,'Your submission goes privately to the Mealday team.',
    '<form id="feedback-form"><input type="hidden" name="kind" value="'+kind+'">'+
    (isRating?'<label class="field">Your rating<select class="control" name="rating" required><option value="">Choose a rating</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'" '+(draft.rating===n?'selected':'')+'>'+n+' out of 5</option>').join('')+'</select></label>':'')+
    (context?'<p>'+esc(context)+'</p><input type="hidden" name="recipeContext" value="'+esc(context)+'">':'')+
    '<label class="field">'+question+'<textarea class="control" name="message" maxlength="'+(2000-(context?context.length+2:0))+'" rows="5" '+(isRating?'':'required')+'>'+esc(draft.message||'')+'</textarea></label>'+
    (isSupport?'<label class="field">Reply email (optional)<input class="control" name="replyEmail" type="email" autocomplete="email" maxlength="254"></label><p class="quick-help">Add your email if you’d like a reply. Keep passwords and payment details out of your message.</p>':'')+
    '<p class="notice" role="alert" hidden></p><button class="button green wide" type="submit">'+(isSupport?'Send message':'Send feedback')+'</button></form>');
  if(draft.kind)feedbackAttempts.set($('#feedback-form',dialog),{draft:raw});
}
async function submitFeedback(form){
  const submit=form.querySelector('button[type="submit"]');
  if(submit.disabled)return;
  const error=form.querySelector('[role="alert"]'),data=new FormData(form);
  const kind=data.get('kind'),message=String(data.get('message')||'').trim();
  error.hidden=true;
  if(kind!=='rating'&&!message){error.textContent='Enter a message before sending.';error.hidden=false;return;}
  const context=String(data.get('recipeContext')||'');
  const payload={kind,message:context?context+'\n\n'+message:message,rating:kind==='rating'?Number(data.get('rating')):null,replyEmail:String(data.get('replyEmail')||'').trim()};
  const fingerprint=JSON.stringify(payload),previous=feedbackAttempts.get(form);
  const label=submit.textContent,fields=form.querySelectorAll('textarea, input, select');
  submit.disabled=true;submit.textContent='Sending…';
  fields.forEach(field=>{field.disabled=true;});
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  let failure='Delivery could not be confirmed. Please try again.';
  try{
    const submissionId=previous?.fingerprint===fingerprint?previous.id:crypto.randomUUID();
    feedbackAttempts.set(form,{fingerprint,id:submissionId,draft:previous?.draft});
    const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...payload,submissionId}),credentials:'omit',signal:controller.signal});
    if(response.status===409)feedbackAttempts.set(form,{draft:previous?.draft});
    if(!response.ok){
      failure=response.status===429?'Too many submissions. Please try again later.':'Your message could not be sent. Please try again.';
      throw Error(failure);
    }
    const result=await response.json();
    if(response.status!==201||result?.reference!==submissionId)throw Error(failure);
    if(previous?.draft&&readFeedbackDraft()===previous.draft){try{localStorage.removeItem(feedbackDraftKey);}catch{}}
    const title=kind==='support'?'Message sent':'Feedback sent';
    if(dialog.open&&form.isConnected){
      openDialog(title,'Thanks for helping us improve Mealday.','<p>Reference: <strong>'+esc(result.reference)+'</strong></p>'+button('Done','close','green wide'));
    }else notify(title+'. Reference: '+result.reference);
  }catch{
    if(dialog.open&&form.isConnected){error.textContent=failure;error.hidden=false;}else notify(failure);
  }finally{
    clearTimeout(timer);
    fields.forEach(field=>{field.disabled=false;});
    submit.disabled=false;submit.textContent=label;
  }
}

function downloadFile(name,content,type){
 const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function downloadKitchen(){try{const {kitchenBackup}=await import(settingsToolsUrl);downloadFile('mealday-kitchen-backup.json',kitchenBackup(state,cookingHistory),'application/json');notify('Kitchen backup downloaded. Keep the file somewhere safe.');}catch{notify('Could not download your backup. Try again.');}}
function dueReminders(){
 const previous=$('#due-reminders');
 if(!['week','home'].includes(view)){previous?.remove();return;}
 const now=new Date(),day=(now.getDay()+6)%7;
 const stamp=now.toDateString();
 const due=['reminder','groceryReminder'].filter(key=>{
   const schedule=state[key];
   if(schedule?.day!==day||schedule.dismissed===stamp)return false;
   const [h,m]=String(schedule.time).split(':').map(Number);
   return now.getHours()*60+now.getMinutes()>=h*60+m;
 });
 const signature=due.join('-');
 if(!signature){previous?.remove();return;}
 if(previous?.dataset.due===signature)return;
 previous?.remove();
 screen.insertAdjacentHTML('beforebegin','<aside id="due-reminders" aria-label="Today’s reminders" data-due="'+signature+'">'+due.map(key=>{
   const shop=key==='groceryReminder';
   return '<div>'+button(shop?'Check your grocery list':'Plan your week',shop?'go-shopping':'go-plan','ghost','right')+
    button('','dismiss-due','ghost','close','aria-label="Dismiss '+(shop?'grocery':'plan')+' reminder" data-id="'+key+'"')+'</div>';
 }).join('')+'</aside>');
}
function openReminder(kind='reminder'){
 const reminder=state[kind]||(kind==='reminder'?{day:6,time:'10:00'}:{day:5,time:'09:00'});
 openDialog(kind==='reminder'?'Weekly plan reminder':'Grocery reminder','Appears weekly on Home and My week at your local time.',
 '<form id="reminder-form" data-kind="'+kind+'" ><label class="field">Day<select class="control" name="day">'+DAYS.map((name,i)=>'<option value="'+i+'" '+(i===reminder.day?'selected':'')+'>'+name+'</option>').join('')+'</select></label><label class="field">Time<input class="control" name="time" type="time" value="'+esc(reminder.time)+'" required></label><p class="quick-help">For alerts while Mealday is closed, import the calendar file. Your calendar will request an alert 10 minutes before the event.</p><button class="button green wide" type="submit">Save reminder</button><button class="button ghost wide" type="submit" value="download">Save &amp; download calendar reminder</button></form>'+(kind==='reminder'&&window.MealdayAndroid?.weeklyReminder?button('Use Android calendar','open-reminder-calendar','ghost wide'):''));
}

function sharePlan(){
  if(planHasHeldRecipe(state.result)){setView('week');return;}
  const text=state.result?.meals.map(x=>DAYS[x.day]+' · '+cap(x.meal)+': '+recipeLabel(x.id,x.name)).join('\n');
  if(!text){notify('Build a meal plan before sharing.');return;}
  if(window.MealdayAndroid){window.MealdayAndroid.share('My Mealday plan\n\n'+text);return;}
  openDialog('Share your plan','Select the text to copy it.','<textarea class="control" rows="12" cols="40" readonly>'+esc(text)+'</textarea>');
}
async function showPolicy(name){
  try{const tools=await import(settingsToolsUrl);tools[name](openDialog,button);}
  catch{notify('Could not load this page. Check your connection and try again.');}
}
function showTerms(){return showPolicy('terms');}
function showPrivacy(){return showPolicy('privacy');}
function resetDialog(){
  openDialog('Reset this kitchen?','','<p class="notice">This resets your current kitchen. If it belongs to an account, the reset will sync to that account when connected. Other account and guest recovery copies on this browser are retained.</p>'+button('Cancel','close')+' '+button('Reset kitchen','confirm-reset','danger'));
}
function resetKitchen(){
  try{if(kitchenTools.key)localStorage.removeItem(kitchenTools.key());}catch{}
  cookingHistory=emptyHistory();persistHistory();
  state={profile:JSON.parse(JSON.stringify(defaults)),pantry:{},result:null,checked:[],favorites:[],seed:0};
  error='';persist();setView('welcome',false);
}
let filterPage=null;
function removeFilters(){
  filterPage?.();
  filterPage=null;
}
function leaveFilters(){
  if(history.state?.mealdayFilters)history.back();
  else {
    history.replaceState(null,'','#'+view);
    removeFilters();
  }
}
async function showFilters(loginOnly=false){
    if(busy||filterPage)return;
    const route=loginOnly?'#login':'#filters';
    if(location.hash!==route)history.pushState({mealdayFilters:true},'',route);
    const pending=()=>{};
    filterPage=pending;
    const url=typeof MEALDAY_FILTER_URL==='string'?MEALDAY_FILTER_URL:'/uae-filters.js';
    let openUaeFilters;
    try{({openUaeFilters}=await import(url));}
    catch{
      if(filterPage===pending){
        removeFilters();leaveFilters();notify('Could not open preferences. Please try again.');
      }
      return;
    }
    if(filterPage!==pending||location.hash!==route)return;
    const saved=(!state.result&&pendingSetup())||{};
    const base={...state.profile,...saved};
    const draft=view==='welcome'&&entryCity&&entryCity!==base.city
      ? {...base,city:entryCity,neighbourhood:''} : base;
    filterPage=openUaeFilters({loginOnly,onClose:leaveFilters,onSaved:()=>{clearPendingSetup();removeFilters();},profile:draft,icon,showTerms,showPrivacy,
      offerAccount:()=>!cloudBackup.info().account,
      signIn:(element,done)=>mountGoogleSignIn(element,{onSuccess:async()=>{const quick=view==='quick-delivery';await cloudBackup.init();if(loginOnly){removeFilters();if(quick){screen.replaceChildren();setView('quick-delivery');return;}if(view==='settings'){setView('settings');return;}setView(state.result?"week":"welcome");if(!state.result)showFilters();return;}done();}}),
      async save(profile,estimate){
        await generate(profile,null,estimate);
        if(state.profile!==profile)throw Object.assign(Error(error||'Please try again.'),{retryEstimate:!!planRetry});
      }
    });
}
window.mealdayBack=()=>{
  if(filterPage){if(!busy)leaveFilters();return true;}
  if(dialog.open){if(!deletingAccount)dialog.close();return true;}
  if(view==='add-grocery'||view==='shop-share'||view==='shop-week'||view==='quick-delivery'){setView('shopping',false);return true;}
  if(view==='calories'&&calorieTracker?.back())return true;
  if(view==='account'){if(setupAccountBusy)return true;wizardStory='benefits';setupAccountMode='choice';setView('setup',false);return true;}
  if(view==='setup'){backWizard();return true;}
  if(view==='recipe'){leaveRecipe();return true;}
  if(view!=='week'&&view!=='welcome'){setView('week',false);return true;}
  return false;
};

cloudApplying=true;
if(persistHistory()&&Object.hasOwn(state,'cooked')){delete state.cooked;persist();}
cloudApplying=false;
initNavigation();
function openLinkedRecipe(){
  if(['#login','#filters'].includes(location.hash)){removeFilters();showFilters(location.hash==='#login');return;}
  if(filterPage){
    removeFilters();
    const target=location.hash.slice(1);
    if(target!==view&&(Object.hasOwn(labels,target)||target==='welcome'))setView(target,false);
  }
  const match=/^#(recipe|ingredients)\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,149})$/.exec(location.hash);
  if(match){
    if(Number.isInteger(history.state?.mealdayOrigin?.day))day=history.state.mealdayOrigin.day;
    void showRecipe(match[2],match[1]==='ingredients'?'ingredients':'dish');
  }else if(view==='recipe'){
    ++recipeSequenceId;
    detail=null;
    const target=location.hash.slice(1);
    setView(Object.hasOwn(labels,target)||target==='welcome'?target:state.result?'week':'welcome',false);
    if(target===recipeOrigin)window.scrollTo(0,recipeScroll);
  }
}
setView(location.hash==='#settings'?'settings':location.hash==='#welcome'?'welcome':location.hash==='#home'?'home':location.hash==='#pantry'?'pantry':location.hash==='#shopping'?'shopping':location.hash.startsWith('#quick-delivery')?'quick-delivery':location.hash==='#shop-week'?'shop-week':location.hash==='#calories'?'calories':state.result?'week':'welcome',false);
openLinkedRecipe();
window.addEventListener('hashchange',openLinkedRecipe);
window.mealdayStarted=true;
if (window.MealdayAndroid && typeof window.MealdayAndroid.ready === 'function') {
  window.MealdayAndroid.ready();
}


function cloudAccountCard(){
  const c=cloudBackup.info();return '<h2 class="settings-caption">Backup & sync</h2><div class="setting-list">'+settingRow(c.account?c.account.email:'Cloud backup & login','cloud-account',c.message)+'</div>';
}
function openCloudAccount(){
  const c=cloudBackup.info();if(!c.account){
    if(['unavailable','checking'].includes(c.status)){openDialog('Backup & login','Your kitchen is saved on this device.','<p class="quick-help">'+esc(c.message)+'</p><p>Download a copy of your preferences, saved meals, notes, ratings and cooking history. Online login and sync will become available when this deployment connects to a Mealday server.</p><div class="dialog-settings-actions">'+button('Download kitchen backup','export-backup','green wide')+button('Check cloud connection','cloud-connect','ghost wide')+button('Done','close','ghost wide')+'</div>');return;}
    showFilters(true);return;
  }let content='<p class="notice">'+esc(c.message)+'</p>';
  if(c.account){
    if(c.conflict)content+='<p>Keep this device’s full kitchen, or load the cloud version. This choice applies to the full backup.</p>'+button('Keep this device','cloud-local','primary')+button('Load cloud version','cloud-remote','ghost');
    else content+=button('Sync now','cloud-retry','primary')+(c.hasGuest?button('Import guest kitchen','cloud-import','ghost'):'');
    content+=button('Sign out','cloud-logout','ghost');
  }
  openDialog('Cloud backup & login','Your kitchen across devices',content);
}

dialog.addEventListener('cancel',event=>{if(deletingAccount)event.preventDefault();});
cloudBackup.init();
setInterval(()=>{if(!document.hidden)dueReminders();},15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)dueReminders();});
window.addEventListener("online",()=>cloudBackup.refresh());
window.addEventListener("focus",()=>{if(!dialog.open&&!['recipe','setup'].includes(view))cloudBackup.refresh();});
setInterval(()=>{if(!document.hidden&&!dialog.open&&!detail&&view!=="setup")cloudBackup.refresh();},30000);

// A missing or failed photo must not leave a broken image in a meal card.
document.addEventListener('error',event=>{const img=event.target;if(img.classList?.contains('lulu-photo')||img.classList?.contains('fridge-preview'))return;if(img instanceof HTMLImageElement&&img.classList.contains('ingredient-image')){const name=img.closest('.basket-row')?.querySelector('strong')?.textContent;
    const fallback=name&&img.getAttribute('src')?.startsWith('https://')?groceryPhoto(name):'/ingredients/basket.png';
    if(img.getAttribute('src')!==fallback)img.src=fallback;else img.hidden=true;return;}if(img instanceof HTMLImageElement&&img.getAttribute('src')!=='/recipe-image-unavailable.svg'){img.src='/recipe-image-unavailable.svg';img.alt='Recipe photo unavailable';}},true);

window.addEventListener('focus',()=>{if(view==='recipes'&&!library.loading)loadRecipes();if(view==='shopping')refreshStorePrices(true);if(['week','shopping','shop-week'].includes(view))activeStoreBasket?.refreshIfStale();});
