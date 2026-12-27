import {foodRules,routines,goals,allowedIngredient} from '../dist/uae-rules.js';
import {correctedCatalogue,correctionIngredients} from '../dist/recipe-corrections.js';
import backup from './catalogue-backup.json';
import {matchedMealStyles} from './meal-styles.mjs';
import {swapBasketImpact} from '../dist/meal-carryover.js';
import {nutritionForRecipe} from '../dist/nutrition.js';
import {
  assertPlanPreferences, assertWithinBudget, basket, canonicalIngredients, compatible,
  dishKey, generateDayPlan, mealChoices, normalizePantry, initialProfile, recipes, stock, total,
  type GroceryPackReference, type Profile, type Recipe, type Slot,
  replaceCatalogue,
} from '../../src/engine';
import {mealSwapChoices} from '../../src/mealSwapChoices';
import {recipeTotalMinutes} from '../../src/recipeTiming';
import {prepareCompleteMeals} from '../../src/mealCompleteness';

const diets = ['Any','Vegetarian','Eggless vegetarian','Vegan','Pescatarian','Non-vegetarian'];
const cuisines = ['UAE mix','Emirati','Arab','South Asian','Turkish'];
const meals = ['breakfast','lunch','dinner'];
const appliances = ['Hob','Oven','Microwave','Air fryer'];
const allergies = ['Gluten','Milk','Egg','Peanuts','Tree nuts','Fish','Shellfish','Sesame','Soy','Mustard'];
const cities = ['Dubai','Abu Dhabi','Sharjah','Ajman','Ras Al Khaimah','Fujairah','Umm Al Quwain'];
const shops = ['LuLu','Carrefour','Spinneys','Waitrose','Union Coop','Nesto','Choithrams','QualityFood','Any supermarket'];
replaceCatalogue(backup.ingredients as any,prepareCompleteMeals(backup.recipes as Recipe[],backup.ingredients as any));
const catalog = new Map(recipes.filter(r => r.reviewStatus !== 'draft' && r.mealTypes?.length && Number.isFinite(recipeTotalMinutes(r))).map(r => [r.id,r]));
// Keep the source records available to import and editorial tools.
const sourceCatalogue = new Map(catalog);
replaceCatalogue({...correctionIngredients,...backup.ingredients} as any,correctedCatalogue(recipes));
catalog.clear();for(const recipe of recipes)if(sourceCatalogue.has(recipe.id))catalog.set(recipe.id,recipe);
let pantryCatalog = canonicalIngredients();
let styleCache = new Map<string,string[]>();
export function installLiveCatalogue(snapshot:any){
 const ingredients={...correctionIngredients,...snapshot.ingredients};
 replaceCatalogue(ingredients,prepareCompleteMeals(correctedCatalogue(snapshot.recipes),ingredients));
 styleCache.clear();
 catalog.clear();for(const r of recipes)catalog.set(r.id,r);
 pantryCatalog=canonicalIngredients();
}


class InputError extends Error {}
const valid = (value: boolean, message: string) => { if (!value) throw new InputError(message); };
const record = (x: any) => x !== null && typeof x === 'object' && !Array.isArray(x);
const inRange = (x: number, min: number, max: number) => Number.isFinite(x) && x >= min && x <= max;
function selected(x: any, options: string[], label: string, required = true): string[] {
  if (!Array.isArray(x) || x.length > options.length || (required && !x.length) ||
      x.some(value => !options.includes(value)) || new Set(x).size !== x.length) throw new InputError('Choose valid '+label+'.');
  return x;
}
function profile(x: any): Profile {
  valid(record(x), 'Choose your kitchen preferences.');
  valid(Number.isInteger(x.people) && inRange(x.people,1,12), 'Household size must be 1–12.');
  valid(inRange(x.budget,20,5000), 'Enter an estimated grocery budget from AED 20 to 5,000.');
  valid([15,20,30,45,60,90,120,240,1440].includes(x.minutes), 'Choose your cooking time.');
  valid(diets.includes(x.diet) && cuisines.includes(x.cuisine), 'Choose a supported diet and cuisine.');
  valid(cities.includes(x.city) && shops.includes(x.shop), 'Choose a supported city and supermarket.');
  valid(Array.isArray(x.days) && x.days.length >= 1 && x.days.length <= 7 &&
    x.days.every((n: number) => Number.isInteger(n) && inRange(n,0,6)) &&
    new Set(x.days).size === x.days.length,'Select at least one planning day.');
  const rules=selected(x.foodRules??[],foodRules,'food preferences',false);
  const aims=selected(x.planGoals??[],goals,'planning goals',false);
  valid(aims.length<=3 && (x.routine===undefined || routines.includes(x.routine)), 'Choose a routine and up to three priorities.');
  valid(x.neighbourhood===undefined || (typeof x.neighbourhood==='string' && x.neighbourhood.length<=48),'Check your neighbourhood.');
  const labels=selected(x.ramadanMeals??[],['suhoor','iftar'],'Ramadan meals',false);
  valid(labels.every(l=>Array.isArray(x.mealTypes)&&x.mealTypes.includes(l==='suhoor'?'breakfast':'dinner')),'Check Ramadan meal slots.');
  const blocked=rules.length?Object.keys(stock).filter(key=>!allowedIngredient(stock[key],rules)):[];
  const dislikes=x.dislikedIngredients===undefined?[]:selected(x.dislikedIngredients,Object.keys(pantryCatalog),'ingredients to leave out',false);
  return {
    planGoals:aims,routine:x.routine,foodRuleExclusions:blocked,
    ...initialProfile, people:x.people,budget:x.budget,minutes:x.minutes,diet:x.diet,cuisine:x.cuisine,
    city:x.city,shop:x.shop,days:[...x.days].sort(),mealTypes:selected(x.mealTypes,meals,'meal types'),
    appliances:selected(x.appliances,appliances,'appliances',false),allergies:selected(x.allergies,allergies,'ingredient exclusions',false),
    cuisines: x.cuisines ? selected(x.cuisines,cuisines,'cuisines') : [x.cuisine],
    preferredStyles: x.priorities ? selected(x.priorities,['Everyday','Quick','Family','Comfort','Fresh','Protein'],'priorities',false) : [],
    mealStyleRecipeIds: styleRecipeIds(x.priorities||[]),
    completeMealRecipeIds:[...catalog.values()].filter(r=>r.mealComplete===true).map(r=>r.id),
    dislikedIngredients:dislikes,
    allowRepeats:true,
  };
}
function pantry(x: any) {
  if (x === undefined) return {};
  valid(record(x) && Object.keys(x).length <= 100, 'Choose up to 100 pantry ingredients.');
  for (const [id,value] of Object.entries(x)) valid(Object.hasOwn(pantryCatalog,id) && typeof value === 'number' && inRange(value,0,100000), 'Invalid pantry ingredient or amount.');
  return Object.fromEntries(Object.entries(x)) as Record<string,number>;
}
// Capture plain recipe vectors before any asynchronous retailer work begins.
export function retailWeekInputs(input:any){
  const p=profile(input.profile), have=normalizePantry(pantry(input.pantry));
  const candidates=new Map<string,{id:string,family:string,minutes:number,lines:{key:string,name:string,unit:string,required:number}[]}>();
  const slots=p.days.flatMap(day=>p.mealTypes!.map(meal=>({day,meal})));
  const pools:Record<string,string[]>={};
  for(const meal of p.mealTypes!){
    const choices=mealChoices(p,meal);
    const count=new Set(choices.map(dishKey)).size;
    if(count<p.days.length)throw Error((count?'Only '+count:'No')+' different '+meal+' recipes match your preferences for '+p.days.length+' days.');
    pools[meal]=choices.map(r=>r.id);
    for(const recipe of choices){
      if(candidates.has(recipe.id))continue;
      const lines=basket([{day:0,recipeId:recipe.id}],p).map(({key,name,unit,required})=>({key,name,unit,required}));
      candidates.set(recipe.id,{id:recipe.id,family:dishKey(recipe),minutes:recipeTotalMinutes(recipe),lines});
    }
  }
  return {profile:p,have,slots,pools,candidates:[...candidates.values()]};
}
function slots(x: any,p: Profile): Slot[] {
  valid(Array.isArray(x) && x.length === p.days.length * p.mealTypes!.length && x.length <= 21, 'Build a plan for these preferences first.');
  const keys = new Set<string>(), families = new Set<string>();
  return x.map((s: any) => {
    valid(record(s) && p.days.includes(s.day) && p.mealTypes!.includes(s.meal) && catalog.has(s.recipeId),
      'A meal is missing or no longer available.');
    const key = s.day+':'+s.meal, family = dishKey(catalog.get(s.recipeId)!);
    valid(!keys.has(key) && !families.has(family),'Every slot and dish must be distinct.');
    keys.add(key); families.add(family);
    return {day:s.day,meal:s.meal,recipeId:s.recipeId,mode:"cook"};
  });
}
function summary(r: Recipe) {
  return {id:r.id,baseRecipeId:r.baseRecipeId,ingredientRevision:r.ingredientRevision,name:r.name,minutes:recipeTotalMinutes(r),cuisine:r.cuisine||'UAE mix',diet:r.diet,meals:r.mealTypes,componentNames:r.componentNames,mealComplete:r.mealComplete,photoStatus:r.photoStatus,imageUrl:source(r.imageUrl)||((r.imageUrl?.startsWith('/')&&!r.imageUrl.startsWith('//'))?r.imageUrl:undefined)};
}
function ingredientCost(r: Recipe) {
  const cost=r.items.reduce((sum,[id,amount])=>{
    const item=stock[id];
    return item?.pack>0?sum+amount/item.pack*item.price:sum;
  },0);
  return Math.round(cost*100)/100;
}
function recipeNutrition(r:Recipe){
 return nutritionForRecipe(r,stock,backup.ingredients);
}
function styleRecipeIds(styles:string[]){
 if(!styles.length)return undefined;
 return [...catalog.values()].filter(r=>{
  let matched=styleCache.get(r.id);
  if(!matched){matched=matchedMealStyles(r,stock,recipeNutrition(r),recipeTotalMinutes(r));styleCache.set(r.id,matched);}
  return styles.some(style=>matched!.includes(style));
 }).map(r=>r.id);
}
function source(url?:string) {
  try { const parsed = new URL(url||''); return parsed.protocol==='https:' && !parsed.username && !parsed.password ? parsed.href : undefined; }
  catch { return undefined; }
}
function recipeDetail(r:Recipe){
  return {...summary(r),ingredientCost:ingredientCost(r),items:r.items.map(([id,amount])=>({id,name:stock[id].name,unit:stock[id].unit,amount})),
    nutrition:recipeNutrition(r),steps:r.steps,appliances:r.appliances,source:source(r.sourceUrl),sourceName:r.sourceName||r.authorship,licence:r.licence};
}
function planResult(plan:Slot[],p:Profile,kitchen:Record<string,number>) {
  assertPlanPreferences(plan,p);
  const items=basket(plan,p,kitchen);
  const purchases=items.filter(item=>item.packs>0);
  const storeBudget=p.groceryPacks?{shop:p.shop,city:p.city,locationName:p.groceryLocation,
    reviewed:purchases.filter(item=>item.storeReference).length,branchEstimates:purchases.filter(item=>item.branchReference).length,items:purchases.length}:null;
  return {plan,recipes:Object.fromEntries(plan.map(({recipeId})=>[recipeId,recipeDetail(catalog.get(recipeId)!)])),meals:plan.map(s=>{
    const recipe=catalog.get(s.recipeId)!;
    return {...summary(recipe),ingredientCost:ingredientCost(recipe),day:s.day,meal:s.meal,matchedStyles:(p.preferredStyles||[]).filter(style=>styleCache.get(recipe.id)?.includes(style))};
  }),
    items,total:total(plan,p,kitchen),currency:'AED',...(storeBudget?{storeBudget,pricingMode:'store-estimate'}:{})};
}
export const json = (data:unknown,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function readBody(request:Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new InputError('Send a JSON request.');
  const reader=request.body?.getReader();
  if (!reader) throw new InputError('No request body.');
  let size=0, raw='';
  const decoder=new TextDecoder();
  for (;;) {
    const {value,done}=await reader.read();
    if (done) break;
    size+=value.byteLength;
    if(size>32000){await reader.cancel();throw new InputError('This request is too large.');}
    raw+=decoder.decode(value,{stream:true});
  }
  try {
    const x=JSON.parse(raw+decoder.decode());
    if(!record(x)) throw Error();
    return x;
  } catch { throw new InputError('Invalid request data.'); }
}
function browsingMatch(url:URL){
 const diet=url.searchParams.get('planDiet')||'Any',avoid=(url.searchParams.get('avoid')||'').split(',').filter(Boolean);
 if(!diets.includes(diet)||avoid.some(item=>!allergies.includes(item)))throw new InputError('Choose valid recipe filters.');
 const rules=selected((url.searchParams.get('foodRules')||'').split(',').filter(Boolean),foodRules,'food preferences',false);
 if(diet==='Any'&&!avoid.length&&!rules.length)return (_r:Recipe)=>true;
 const p={...initialProfile,diet,allergies:avoid,minutes:1440,appliances};
 return (r:Recipe)=>compatible(r,p)&&r.items.every(([id])=>allowedIngredient(stock[id],rules));
}
export function previewFilters(input:any,pricing?:{packs:Record<string,GroceryPackReference>;locationName:string|null}){
  const p=profile(input.profile),have=pantry(input.pantry);
  const spend=input.profile.usualWeeklySpend;
  valid(spend==null||spend===''||(typeof spend==='number'&&inRange(spend,0,50000)),'Check usual spending in AED.');
  if(pricing){p.groceryPacks=pricing.packs;p.groceryLocation=pricing.locationName;}
  const plan=generateDayPlan(p,have,Number.isSafeInteger(input.seed)?input.seed:0);
  assertPlanPreferences(plan,p);
  assertWithinBudget(plan,p,have);
  const cost=Math.round(total(plan,p,have)*100);
  const reviewed=basket(plan,p,have).filter(item=>item.packs>0&&item.storeReference).length;
  return {currency:'AED',total:cost/100,portions:plan.length*p.people,reviewed,
    difference:spend==null||spend===''?null:(Math.round(spend*100)-cost)/100};
}
export async function api(request:Request,url:URL,pricing?:{packs:Record<string,GroceryPackReference>;locationName:string|null}) {
  const path=url.pathname,method=request.method;
  try {
    if (path==='/api/health' && method==='GET') return json({ok:true,recipes:catalog.size,currency:'AED'});
    if (path==='/api/options' && method==='GET') return json({diets,cuisines,meals,appliances,allergies,cities,shops,
      pantry:Object.entries(pantryCatalog).filter(([id])=>id!=='water').map(([id,i])=>({id,name:i.name,unit:i.unit,pack:i.pack})).sort((a,b)=>a.name.localeCompare(b.name))});
    if(path==='/api/saved-recipes'&&method==='GET'){
      const ids=[...new Set((url.searchParams.get('ids')||'').split(',').filter(Boolean))].slice(0,500);
      const match=browsingMatch(url);
      return json({recipes:ids.filter(id=>catalog.has(id)&&match(catalog.get(id)!)).map(id=>summary(catalog.get(id)!)),missing:ids.filter(id=>!catalog.has(id))});
    }
    if (path==='/api/recipes' && method==='GET') {
      const q=(url.searchParams.get('q')||'').trim().slice(0,100).toLowerCase();
      const cuisine=url.searchParams.get('cuisine'), diet=url.searchParams.get('diet');
      const offset=Math.min(10000,Math.max(0,Number.parseInt(url.searchParams.get('offset')||'0',10)||0));
      const byDiet:Record<string,string>={Vegan:'vegan',Vegetarian:'vegetarian',Pescatarian:'fish','Non-vegetarian':'meat'};
      const match=browsingMatch(url);
      const meal=url.searchParams.get('meal');
      const matches=[...catalog.values()].filter(r=>match(r)&&(!meal||r.mealTypes.some(value=>value===meal))&&(!q||r.name.toLowerCase().includes(q))&&(!cuisine||r.cuisine===cuisine)&&(!diet||r.diet===byDiet[diet]));
      if(url.searchParams.get('featured')==='1'){
        const ids=['arab-shakshuka','mealday-chicken-tikka','target-desi-prawn-patia','mealday-whole-wheat-pancakes','tomato-pasta','chicken-rice'];
        const rank=(r:Recipe)=>ids.includes(r.id)?ids.indexOf(r.id):ids.length;
        matches.sort((a,b)=>rank(a)-rank(b));
      }
      return json({recipes:matches.slice(offset,offset+18).map(summary), count:matches.length, next:offset+18<matches.length?offset+18:null});
    }
    if (path.startsWith('/api/recipe/') && method==='GET') {
      const r=catalog.get(path.slice('/api/recipe/'.length));
      if (!r) return json({error:'Recipe not found.'},404);
      return json(recipeDetail(r));
    }
    if (['/api/plan','/api/quote','/api/swaps','/api/store-swaps','/api/swap'].includes(path) && method==='POST') {
      const body=await readBody(request),p=profile(body.profile),kitchen=pantry(body.pantry);
      if(pricing){p.groceryPacks=pricing.packs;p.groceryLocation=pricing.locationName;}
      if (path==='/api/plan') {
        const seed=Number.isSafeInteger(body.seed)?body.seed:0;
        const plan=generateDayPlan(p,kitchen,seed);
        assertWithinBudget(plan,p,kitchen);
        return json(planResult(plan,p,kitchen));
      }
      const plan=slots(body.plan,p);
      // Taste changes affect future suggestions; a saved plan can still be
      // quoted and edited without requiring every old slot to be replaced.
      const existingProfile={...p,dislikedIngredients:[]};
      assertPlanPreferences(plan,existingProfile);
      if(path==='/api/quote') return json(planResult(plan,existingProfile,kitchen));
      valid(Number.isInteger(body.index)&&inRange(body.index,0,plan.length-1),'Choose a meal in the plan.');
      const storeSwap=path==='/api/store-swaps';
      const oldRecipe=catalog.get(plan[body.index].recipeId)!;
      const keepFreeFrom=storeSwap && oldRecipe.items.some(([id])=>/egg- and dairy-free/i.test(stock[id].name));
      const swapProfile=keepFreeFrom?{...p,allergies:[...new Set([...p.allergies,'Egg','Milk'])]}:p;
      const priceSource=body.priceSource==='retailer'?'retailer':'catalogue';
      const choices=mealSwapChoices(plan,body.index,swapProfile,kitchen,[],priceSource).filter(x=>catalog.has(x.recipe.id)&&x.allowed);
      if(storeSwap){
        const blocked=selected(body.unavailable,Object.keys(pantryCatalog),'unavailable ingredients',false);
        const unavailable=new Set(blocked);
        const candidates=choices.flatMap(choice=>{
          const ingredients=new Set(choice.recipe.items.map(([id])=>id));
          const needed=basket(choice.plan,p,kitchen).filter(item=>
            item.packs>0 && item.sourceKeys.some(id=>ingredients.has(id)));
          if(needed.some(item=>unavailable.has(item.key)))return [];
          return [{...summary(choice.recipe),total:choice.cost,change:choice.change,
            needs:needed.map(({name,need,unit})=>({name,need,unit}))}];
        });
        return json({choices:candidates,storeProfile:{diet:swapProfile.diet,allergies:swapProfile.allergies}});
      }
      if(path==='/api/swaps') return json({choices:choices.slice(0,18).map(x=>({...summary(x.recipe),total:x.cost,change:x.change}))});
      const choice=choices.find(x=>x.recipe.id===body.recipeId);
      if(!choice) return json({error:'This swap exceeds your budget or does not match your preferences.'},422);
      const result=planResult(choice.plan,existingProfile,kitchen);
      return json({...result,swapImpact:swapBasketImpact(basket(plan,p,kitchen),result.items)});
    }
    return json({error:'This endpoint is unavailable.'},404);
  } catch (error) {
    if(error instanceof InputError) return json({error:error.message},400);
    const message=error instanceof Error?error.message:'Could not complete this request.';
    if(request.method==='POST') return json({error:message},422);
    console.error('Mealday API',error);
    return json({error:'The recipe service could not respond.'},500);
  }
}

// Server catalogue import uses the same filtered recipes and ingredient stock.
export const recipeCatalogue = sourceCatalogue;
export {stock as recipeIngredients};
