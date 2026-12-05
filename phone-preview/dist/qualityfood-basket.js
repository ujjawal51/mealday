import {autoPick, basket} from './shop-week-model.js';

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

export const searchTerm = name => name.replace(/\s*\((?:besan|jeera|haldi|aloo|gajjar|capsicum|palak|pudina|tej patta|dalchini|sesame paste)\)/gi,'').trim() || name;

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
  const rows = ingredients.map(row => ({...row, status:'loading', options:[], option:null, count:0}));
  const edits = readChoices(signature);
  const listeners = new Set();
  const controller = new AbortController();
  let checkedAt = 0;
  const notify = i => { for (const fn of listeners) fn(i); };

  async function loadRow(i) {
    const row = rows[i];
    const saved = edits[i];
    row.query = saved?.query || searchTerm(row.name);
    try {
      const options = await searchProducts(row.query, controller.signal);
      if (controller.signal.aborted) return;
      row.options = options;
      const option = saved && options.find(p => p.available && p.id === saved.id);
      const match = saved
        ? (option && Number.isInteger(saved.count) && saved.count >= 0 && saved.count <= 99 && {option,count:saved.count})
        : autoPick(row, options, profile);
      Object.assign(row, match || {option:null,count:0}, {status:'ready'});
    } catch {
      if (controller.signal.aborted) return;
      Object.assign(row, {status:'error',option:null,count:0,options:[]});
    }
    if (rows.every(r => r.status !== 'loading')) checkedAt = Date.now();
    notify(i);
  }

  function loadAll() {
    checkedAt = 0;
    for (const row of rows) Object.assign(row, {status:'loading', options:[], option:null, count:0});
    let cursor = 0;
    async function worker() {
      while (!controller.signal.aborted && cursor < rows.length) await loadRow(cursor++);
    }
    // Defer I/O until the screen has rendered and subscribed.
    for (let i = 0; i < Math.min(rows.length, 3); i++) queueMicrotask(worker);
  }
  loadAll();
  return {
    signature, rows,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { listeners.clear(); controller.abort(); },
    refreshIfStale() {
      if (!checkedAt || Date.now() - checkedAt < freshFor) return false;
      loadAll();
      notify(null);
      return true;
    },
    retry(i) {
      if (rows[i].status !== 'error') return;
      rows[i].status = 'loading';
      checkedAt = 0;
      notify(i);
      void loadRow(i);
    },
    saveChoice(i) {
      const row = rows[i];
      edits[i] = {id:row.option?.id, count:row.count, query:row.query};
      try { sessionStorage.setItem(draftKey, JSON.stringify({signature,edits})); } catch {}
      notify(i);
    }
  };
}

export function storeQuote(rows, budget) {
  const cart = basket(rows);
  const loading = rows.filter(row => row.status === 'loading').length;
  const selected = rows.filter(row => row.option?.available && row.count > 0).length;
  const missing = rows.length - selected;
  const amount = loading ? 'Checking prices…' : !rows.length ? dirhams(0)
    : selected ? dirhams(cart.subtotal) : rows.some(r => r.status === 'error') ? 'Prices unavailable' : 'No priced items';
  const coverage = loading ? 'Checking ' + rows.length + ' ingredients' : !rows.length ? 'Nothing left to buy'
    : selected + ' of ' + rows.length + ' included' + (missing ? ' · ' + missing + ' excluded' : '');
  const budgetCents = Math.round(Number(budget) * 100);
  const over = !loading && selected && budgetCents > 0 ? Math.max(0, cart.subtotal - budgetCents) : 0;
  return {...cart, loading, selected, missing, amount, coverage, over,
    budgetNote:over ? dirhams(over) + ' over budget' : ''};
}

export function quoteContents(cart, weeklyBudget){
  const q=storeQuote(cart.rows,weeklyBudget);
  const budget=Number(weeklyBudget);
  return '<span>QualityFood subtotal</span><div class="overview-cost"><strong>'+q.amount+'</strong></div>'+
    '<small>'+q.coverage+'</small>'+
    (q.budgetNote?'<strong class="qf-over">'+q.budgetNote+'</strong>':'')+
    (budget>0?'<small>Weekly budget '+dirhams(Math.round(budget*100))+'</small>':'');
}
