export {searchTerm} from './shop-week-model.js';

const currency = new Intl.NumberFormat('en-AE', {minimumFractionDigits:2, maximumFractionDigits:2});
export const dirhams = cents => 'AED ' + currency.format(cents / 100);
const draftKey = 'mealday.qualityfood.cart';
const freshFor = 5 * 60_000;

export function basketSignature(ingredients, profile) {
  return JSON.stringify([profile.diet, profile.allergies,
    ingredients.map(r => [r.key || r.id, r.name, r.need, r.unit, r.requiredLabel])]);
}

export async function searchProducts(query, signal) {
  const response = await fetch('/api/shop-week/products?' + new URLSearchParams({q:query}), {signal});
  if (!response.ok) throw Error('Could not load products.');
  const {options} = await response.json();
  if (!Array.isArray(options)) throw Error('Invalid store response.');
  return options;
}


function readChoices(signature) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    if (!draft?.edits) return {};
    if (draft.signature === signature) return draft.edits;
    // Keep edits for unchanged ingredients when a different grocery is checked off.
    const [diet, allergies, lines] = JSON.parse(signature);
    const [oldDiet, oldAllergies, oldLines] = JSON.parse(draft.signature);
    if (diet !== oldDiet || JSON.stringify(allergies) !== JSON.stringify(oldAllergies)) return {};
    const previous = new Map(oldLines.map((line, i) => [JSON.stringify(line), draft.edits[i]]));
    return Object.fromEntries(lines.map((line, i) => [i, previous.get(JSON.stringify(line))]).filter(([,edit]) => edit));
  } catch { return {}; }
}

export function createStoreBasket(ingredients, profile, signature = basketSignature(ingredients, profile)) {
  const edits = readChoices(signature);
  const listeners = new Set();
  let request, checkedAt=0;
  const empty = {items:0,subtotal:0,url:'',selected:0,total:ingredients.length,missing:ingredients.length,over:0,canOpenDirect:false};
  const cart = {
    signature, ingredients, budget:Number(profile.budget)||0, rows:[], quote:empty, loading:false,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { listeners.clear(); request?.abort(); },
    refreshIfStale() {
      if (cart.loading || !ingredients.length || Date.now()-checkedAt<freshFor) return false;
      load();
      return true;
    },
    retry() { load(); },
    saveChoice(row,option,count,query) {
      for (const i of row.indices) edits[i]={id:option.id,count,query,pooled:row.indices.length>1};
      try { sessionStorage.setItem(draftKey,JSON.stringify({signature,edits})); } catch {}
      load();
    }
  };
  const notify = () => { for (const fn of listeners) fn(); };
  function pendingRows(status) {
    return ingredients.map((row,i)=>({...row,indices:[i],status,options:[],option:null,count:0}));
  }
  async function load() {
    request?.abort();
    const controller = request = new AbortController();
    cart.loading=true;
    notify();
    const lines=ingredients.map(({name,need,unit,requiredLabel},i)=>({
      name,need:need==null?undefined:Number(need),unit,requiredLabel,edit:edits[i]
    }));
    try {
      const response=await fetch('/api/shop-week/quote',{method:'POST',signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({lines,budget:cart.budget,diet:profile.diet,allergies:profile.allergies})});
      if (!response.ok) throw Error('Store unavailable');
      const {rows,quote}=await response.json();
      if (controller.signal.aborted) return;
      cart.rows=rows;
      cart.quote=quote;
    } catch {
      if (controller.signal.aborted) return;
      cart.rows=pendingRows('error');
      cart.quote=empty;
    }
    checkedAt=Date.now();
    cart.loading=false;
    notify();
  }
  if (ingredients.length) {
    cart.rows=pendingRows('loading');
    load();
  }
  return cart;
}

export function quoteAmount(cart) {
  if (cart.loading) return 'Checking prices…';
  if (!cart.quote.total || cart.quote.items) return dirhams(cart.quote.subtotal);
  return cart.rows.some(row=>row.status==='error')?'Prices unavailable':'No priced items';
}

// The grocery header must never label a plan estimate as a retailer price.
export function checkoutStatus(cart,ar=false) {
  const {quote,loading,rows}=cart;
  const failed=!quote.items && rows.some(row=>row.status==='error');
  const detail=loading?(ar?'جارٍ التحقق':'Checking prices…'):failed?(ar?'تعذر جلب الأسعار':'Prices unavailable'):
    quote.missing?(ar?'تمت مطابقة '+quote.selected+'/'+quote.total:quote.selected+'/'+quote.total+' matched'):
    quote.over?(ar?'فوق الميزانية':'Over budget'):(ar?'المجموع الفرعي':'Subtotal');
  const direct=loading || quote.canOpenDirect;
  return {
    caption:'QualityFood · '+detail,
    cents:!loading && quote.items?quote.subtotal:null,
    title:direct?(ar?'افتح السلة':'Open cart'):(ar?'مراجعة السلة':'Review cart'),
    direct
  };
}

export function quoteContents(cart) {
  const label=!cart.loading && cart.quote.missing?'QualityFood · selected packs only':'QualityFood product subtotal';
  return '<span>'+label+'</span><div class="overview-cost"><strong>'+quoteAmount(cart)+'</strong></div>';
}

// A recipe can be offered only after its outstanding quantities have retail packs.
// Share checks across candidates and keep each batch small for the merchant.
export async function availableReplacements(candidates, profile, current=()=>true, fetcher=fetch) {
  const checked=new Map(), results=[];
  const key=line=>JSON.stringify([line.name,line.need,line.unit]);
  let storeError=false;
  for(let start=0;start<candidates.length && results.length<3 && current();start+=4){
    const batch=candidates.slice(start,start+4).filter(recipe=>!recipe.needs.some(line=>checked.get(key(line))===false));
    const unseen=new Map(batch.flatMap(recipe=>recipe.needs.filter(line=>!checked.has(key(line))).map(line=>[key(line),line])));
    // Different recipes are alternatives; their quantities must never be pooled together.
    const lines=[...unseen.values()];
    for(let offset=0;offset<lines.length && current();offset+=40){
      const group=lines.slice(offset,offset+40);
      const response=await fetcher('/api/shop-week/quote',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({purpose:'recipe-availability',lines:group,diet:profile.diet,allergies:profile.allergies}),signal:AbortSignal.timeout(45000)});
      if(!response.ok)throw Error('Store prices could not be checked. Try again.');
      const {rows}=await response.json();
      for(const row of rows){
        if(row.status!=='ready'){storeError=true;continue;}
        for(const index of row.indices)checked.set(key(group[index]),row.covered??row.count>0);
      }
    }
    for(const recipe of batch)if(recipe.needs.every(line=>checked.get(key(line))===true))results.push(recipe);
  }
  if(!results.length && storeError)throw Error('Store availability could not be confirmed. Try again.');
  return results.slice(0,3);
}

export async function storeSwapChoices(request, payload, cart, current) {
  const unavailable=[...new Set(cart.rows.filter(row=>row.status==='ready'&&!row.option)
    .flatMap(row=>row.indices.map(i=>cart.ingredients[i].key)).filter(Boolean))];
  const data=await request('/api/store-swaps',{...payload,unavailable});
  return availableReplacements(data.choices,data.storeProfile,current);
}

export function extraLines(extras) {
  return (extras||[]).filter(row=>!row.checked).map(row=>{
    const match=/^(\d+(?:\.\d+)?)\s*(\w+)$/.exec(String(row.quantity||'').trim());
    if(row.pantryDinner && row.ingredientId && match)return {...row,need:Number(match[1]),unit:match[2]};
    return {...row,requiredLabel:row.quantity||'',need:match?Number(match[1]):undefined,unit:match?.[2]};
  });
}

export async function buildStoreWeek(request,profile,pantry,seed,signals,extras,availablePantry=pantry) {
  const fields=['people','budget','minutes','diet','cuisine','cuisines','city','shop','days','mealTypes','appliances','allergies','priorities','foodRules','routine','planGoals','ramadanMeals','dislikedIngredients'];
  const kitchen=Object.fromEntries(fields.map(key=>[key,profile[key]]));
  const unavailable='QualityFood prices are temporarily unavailable for this plan.';
  let response;
  try {
    response=await fetch('/api/shop-week/plan',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({profile:kitchen,pantry:availablePantry,seed,signals,extras:extraLines(extras).map(({name,requiredLabel,need,unit})=>requiredLabel==null?{name,need,unit}:{name,requiredLabel})}),
      signal:AbortSignal.timeout(20000)});
  } catch {
    throw Object.assign(Error(unavailable),{code:'store-unavailable'});
  }
  const data=await response.json().catch(()=>({}));
  if (!response.ok) {
    const code=response.status>=500?'store-unavailable':data.code;
    throw Object.assign(Error(code==='store-unavailable'?unavailable:data.error||'Could not build your plan.'),{code});
  }
  if (!Array.isArray(data.plan)||!Number.isSafeInteger(data.subtotal)||data.subtotal<0) {
    throw Object.assign(Error(unavailable),{code:'store-unavailable'});
  }
  const result=await request('/api/quote',{profile,pantry,plan:data.plan});
  return {...result,pricingMode:'qualityfood',qualityFoodSubtotal:data.subtotal/100};
}

// New plans start with their verified pack choices. Edits survive ordinary list navigation.
export function clearPriorCart() {
  try { sessionStorage.removeItem(draftKey); } catch {}
}

// Price every required pack before the change can be confirmed. A bought
// checkmark removes a line from shopping, but does not make the week cheaper.
export async function verifyPlanEdit(result,state,fetcher=fetch){
  const ingredients=[...result.items.filter(row=>row.packs>0),...extraLines(state.extraGroceries)];
  const {budget,diet,allergies}=state.profile;
  const edits=readChoices(basketSignature(ingredients,state.profile));
  const lines=ingredients.map(({name,need,unit,requiredLabel},i)=>({name,need,unit,requiredLabel,edit:edits[i]}));
  const response=await fetcher('/api/shop-week/quote',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({purpose:'plan-edit',lines,budget,diet,allergies}),signal:AbortSignal.timeout(20000)});
  const data=await response.json();
  if(!response.ok || !Number.isSafeInteger(data.quote?.subtotal) || data.quote.missing || data.quote.over)throw Error(data.error||'QualityFood could not verify the new basket.');
  result.pricingMode='qualityfood';
  result.qualityFoodSubtotal=data.quote.subtotal/100;
  result.swapImpact.retailSubtotal=result.qualityFoodSubtotal;
  return result;
}
