import {readFileSync} from 'node:fs';
const catalogue = JSON.parse(readFileSync(new URL('./qualityfood-matches.json', import.meta.url),'utf8'));
const reviewed = new Map(catalogue.flatMap(([names,kind,variants]) =>
  names.split('|').map(name => [name, {kind,variants,canonical:names.split('|')[0]}])));

export const ingredientAlias = name => reviewed.get(name)?.canonical || name;

export const hasReviewedMatch = name => reviewed.has(name);

const shop = 'https://www.qualityfood.ae';
const freshFor = 5 * 60_000;

function imageUrl(value) {
  try {
    const url = new URL(value, shop);
    if (value && url.protocol === 'https:' && [new URL(shop).host, 'cdn.shopify.com'].includes(url.host)) return url.href;
  } catch {}
  return '';
}

const allergenWords={Mustard:/\b(?:mustard|sarson|rai seeds?)\b|خردل/i,Egg:/\beggs?\b/i,Milk:/\b(milk|whey|casein|dairy|butter)\b/i,Gluten:/\b(gluten|wheat|barley|rye)\b/i,Fish:/\bfish\b/i,Shellfish:/\b(shellfish|crustaceans?|prawns?|shrimp)\b/i,Peanuts:/\bpeanuts?\b/i,'Tree nuts':/\b(nuts?|almonds?|walnuts?|cashews?|pistachios?|hazelnuts?)\b/i,Sesame:/\bsesame\b/i,Soy:/\b(soy|soya|soybeans?)\b/i};
function labelWarnings(description, title) {
  const text=String(description||'').replace(/<[^>]*>/g,' ');
  const sections=text.match(/(?:ingredients\s*:|allergen(?:s| information)?\s*:|may contain|\bcontains\b|shared (?:equipment|facility)|processed in a facility)[^.]{0,1000}/gi)||[];
  return Object.entries(allergenWords).filter(([name,pattern])=>
    name==='Mustard' ? pattern.test(title+' '+text) : sections.some(section=>pattern.test(section))).map(([name])=>name);
}

// Keep requests bounded even when many shoppers open a week at the same time.
export function createQualityFood(fetcher = fetch) {
  const cache = new Map(), pending = new Map(), waiting = [];
  let active = 0;
  async function json(path) {
    const hit = cache.get(path);
    if (hit?.until > Date.now()) return hit.value;
    if (pending.has(path)) return pending.get(path);
    if (waiting.length >= 80) throw Error('Store is busy');
    const request = (async () => {
      if (active >= 10) await new Promise(resolve => waiting.push(resolve));
      else active++;
      try {
        const response = await fetcher(shop + path, {
          headers: {Accept: 'application/json'},
          signal: AbortSignal.timeout(8000)
        });
        const retired = response.status===404 && path.startsWith('/products/');
        if (!response.ok && !retired) throw Error('Store request failed');
        const value = retired ? null : await response.json();
        if (cache.size >= 600) cache.delete(cache.keys().next().value);
        cache.set(path, {value, until: Date.now() + freshFor});
        return value;
      } finally {
        if (waiting.length) waiting.shift()();
        else active--;
      }
    })();
    pending.set(path, request);
    try { return await request; } finally { pending.delete(path); }
  }
  return async function search(query) {
    const entry = reviewed.get(query);
    if (entry) {
      // A known retailer variant can be priced directly, without a fuzzy search.
      try {
        const products = await details(entry.variants.map(([handle]) => handle), entry);
        if (products.some(p => p.available && p.kind)) return {options:products};
      } catch { /* Try the current store search if a listed product moved. */ }
    }
    const discoveryTerms={
      'fresh boneless sardine fillets':'sardine','egg- and dairy-free whole-wheat bread':'whole wheat bread',
      'cooked fava beans':'fava beans','ready-made regag bread':'regag','dried lime (loomi)':'dried lime',
      'coarse cracked wheat (jareesh)':'cracked wheat','emirati bzar spice blend':'bzar',
      'canned white beans (drained weight)':'white beans','peeled pumpkin':'pumpkin'
    };
    const params = new URLSearchParams({q: discoveryTerms[query] || query, 'resources[type]': 'product', 'resources[limit]': '5'});
    const result = await json('/search/suggest.json?' + params);
    const hits = result?.resources?.results?.products;
    if (!Array.isArray(hits)) throw Error('Invalid store response');
    const handles = [...new Set(hits.map(p => p.handle).filter(h => /^[a-z0-9-]{1,240}$/.test(h)))];
    return {options: await details(handles,entry)};
  };
  async function details(handles, entry) {
    const products = await Promise.allSettled(handles.map(h => json('/products/' + h + '.js')));
    const options = [];
    for (const [index, result] of products.entries()) {
      if (result.status !== 'fulfilled' || !result.value) continue;
      const p = result.value;
      for (const v of p.variants || []) {
        if (!Number.isSafeInteger(v.id) || v.id <= 0 || !Number.isSafeInteger(v.price) || v.price < 0) continue;
        const variant = /^(default title|packet|pack|piece|bottle|box|jar|bag)$/i.test(v.title) ? '' : String(v.title || '');
        const reviewedVariant=entry?.variants.find(([handle,id])=>handle===handles[index] && id===String(v.id));
        options.push({
          labelWarnings: labelWarnings(p.description,p.title+' '+variant),
          freeFrom: [['Egg',/\begg[- ]free\b/i],['Milk',/\b(?:milk|dairy)[- ]free\b/i]]
            .filter(([,claim])=>[p.title,...(Array.isArray(p.tags)?p.tags:[])].some(label=>claim.test(label) && !/\b(?:not|non|no claim)\b/i.test(label))).map(([allergen])=>allergen),
          halalLabel: (Array.isArray(p.tags)&&p.tags.some(tag=>/^halal$/i.test(tag))) || /^halal\b/i.test(p.title),
          kind: reviewedVariant ? entry.kind : null,
          packAmounts: reviewedVariant?.[2],
          id: String(v.id), name: String(p.title), vendor: String(p.vendor||''), variant, cents: v.price,
          was: Number.isSafeInteger(v.compare_at_price) && v.compare_at_price > v.price ? v.compare_at_price : 0,
          available: v.available === true, image: imageUrl(v.featured_image?.src || p.featured_image || p.images?.[0]),
          url: shop + '/products/' + handles[index] + '?variant=' + v.id
        });
      }
    }
    if (handles.length && !options.length && products.some(p => p.status === 'rejected')) throw Error('Store details unavailable');
    return options;
  }
}
