const shop = 'https://www.qualityfood.ae';
const freshFor = 5 * 60_000;

function imageUrl(value) {
  try {
    const url = new URL(value, shop);
    if (value && url.protocol === 'https:' && [new URL(shop).host, 'cdn.shopify.com'].includes(url.host)) return url.href;
  } catch {}
  return '';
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
        if (!response.ok) throw Error('Store request failed');
        const value = await response.json();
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
    const params = new URLSearchParams({q: query, 'resources[type]': 'product', 'resources[limit]': '5'});
    const result = await json('/search/suggest.json?' + params);
    const hits = result?.resources?.results?.products;
    if (!Array.isArray(hits)) throw Error('Invalid store response');
    const handles = [...new Set(hits.map(p => p.handle).filter(h => /^[a-z0-9-]{1,240}$/.test(h)))];
    const products = await Promise.allSettled(handles.map(h => json('/products/' + h + '.js')));
    const options = [];
    for (const [index, result] of products.entries()) {
      if (result.status !== 'fulfilled') continue;
      const p = result.value;
      for (const v of p.variants || []) {
        if (!Number.isSafeInteger(v.id) || v.id <= 0 || !Number.isSafeInteger(v.price) || v.price < 0) continue;
        const variant = /^(default title|packet|pack|piece|bottle|box|jar|bag)$/i.test(v.title) ? '' : String(v.title || '');
        options.push({
          id: String(v.id), name: String(p.title), variant, cents: v.price,
          was: Number.isSafeInteger(v.compare_at_price) && v.compare_at_price > v.price ? v.compare_at_price : 0,
          available: v.available === true, image: imageUrl(v.featured_image?.src || p.featured_image || p.images?.[0]),
          url: shop + '/products/' + handles[index] + '?variant=' + v.id
        });
      }
    }
    if (handles.length && !options.length && products.some(p => p.status === 'rejected')) throw Error('Store details unavailable');
    return {options};
  };
}
