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
    signature, budget:Number(profile.budget)||0, rows:[], quote:empty, loading:false,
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
  if (!cart.quote.total || cart.quote.selected) return dirhams(cart.quote.subtotal);
  return cart.rows.some(row=>row.status==='error')?'Prices unavailable':'No priced items';
}

export function quoteContents(cart) {
  const label=!cart.loading && cart.quote.selected && cart.quote.missing?'Selected packs':'QualityFood subtotal';
  return '<span>'+label+'</span><div class="overview-cost"><strong>'+quoteAmount(cart)+'</strong></div>';
}
