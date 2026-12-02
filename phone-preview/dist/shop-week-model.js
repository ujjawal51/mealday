const units = {g:['g',1],gm:['g',1],gr:['g',1],gram:['g',1],grams:['g',1],kg:['g',1000],kgs:['g',1000],ml:['ml',1],l:['ml',1000],litre:['ml',1000],litres:['ml',1000],ltr:['ml',1000],pc:['each',1],pcs:['each',1],piece:['each',1],pieces:['each',1],each:['each',1],eggs:['each',1],lemons:['each',1],cloves:['cloves',1]};
function measure(value, unit) {
  const entry = units[String(unit).toLowerCase()];
  return entry && Number(value)>0 ? {amount:Number(value)*entry[1], unit:entry[0]} : null;
}
function pack(text) {
  const matches = [...String(text).matchAll(/\b(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kilograms?|grams?|kgs?|gm|gr|g|litres?|ltr|ml|l|pcs?|pieces?|each|eggs|lemons)\b/gi)];
  if (matches.length !== 1 || /(?:\d\s*(?:g|kg|ml|l)\s*[x×]\s*\d|\d\s*[-–/]\s*\d|\d\s*(?:pack|packs|bags|bottles|jars|cans)\s+of)/i.test(text)) return null;
  const [, multi, amount, unit] = matches[0];
  return measure((Number(multi)||1)*Number(amount),unit.toLowerCase().replace(/^kilograms?$/,'kg'));
}
const simpleMatches = new Map(Object.entries({
  onion:['brown onion','yellow onion','red onion'],
  tomato:['round tomato'], cucumber:['cucumber local','local cucumber'],
  egg:['free range egg'],
  'red lentil':['meadows red split lentil','red split lentil'],
  'green chilli':['long green chilli'],
  'chicken breast':['skinless chicken breast','skinless boneless chicken breast']
}));
function nameKey(value) {
  return String(value).toLowerCase().replace(/\b(?:\d+\s*[x×]\s*)?\d+(?:\.\d+)?\s*(?:kilograms?|grams?|kgs?|gm|gr|g|litres?|ltr|ml|l|pcs?|pieces?|each)\b/g,' ')
    .replace(/\b(organic|fresh|packet)\b/g,' ').replace(/\bchili\b/g,'chilli').replace(/\byoghurt\b/g,'yogurt').replace(/\btomatoes\b/g,'tomato').replace(/\bpotatoes\b/g,'potato')
    .replace(/\b(carrots|eggs|lemons|onions|lentils|chickpeas|beans|mushrooms|peppers|cucumbers|bananas|peas)\b/g,s=>s.slice(0,-1))
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
}
export function suggestedPacks(row, option) {
  const needed = measure(row.need, row.unit);
  const size = pack(option.variant) || pack(option.name);
  if (!size || !needed || size.unit !== needed.unit) return null;
  const count = Math.ceil(needed.amount/size.amount);
  return count >= 1 && count <= 99 ? count : null;
}
export function related(row, option) {
  const words = nameKey(row.name.replace(/\([^)]*\)/g,'')).split(' ').filter(Boolean);
  const title = new Set(nameKey(option.name+' '+option.variant).split(' '));
  return words.length>0 && words.every(word=>title.has(word));
}
export function autoPick(row, options, restricted) {
  if (restricted || !nameKey(row.name)) return null;
  const key=nameKey(row.name);
  const accepted=[key,...(simpleMatches.get(key)||[])];
  for (const option of options) {
    const title = option.name + ' ' + option.variant;
    if (!option.available || !accepted.includes(nameKey(title))) continue;
    const count = suggestedPacks(row, option);
    if (count) return {option, count};
  }
  return null;
}
export function basket(rows) {
  const lines = new Map();
  let subtotal = 0;
  for (const {option,count} of rows) {
    if (!option?.available || !/^[1-9]\d{0,15}$/.test(option.id) || !Number.isInteger(count) || count <= 0) continue;
    lines.set(option.id,(lines.get(option.id)||0)+count);
    subtotal += option.cents*count;
  }
  const path = [...lines].map(([id,n])=>id+':'+n).join(',');
  return {items:lines.size,subtotal,url:path?'https://www.qualityfood.ae/cart/'+path+'?storefront=true':''};
}
