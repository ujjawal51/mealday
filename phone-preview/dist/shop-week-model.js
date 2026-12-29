const units = {g:['g',1],gm:['g',1],gr:['g',1],gram:['g',1],grams:['g',1],kg:['g',1000],kgs:['g',1000],ml:['ml',1],l:['ml',1000],litre:['ml',1000],litres:['ml',1000],ltr:['ml',1000],pc:['each',1],pcs:['each',1],piece:['each',1],pieces:['each',1],each:['each',1],eggs:['each',1],lemons:['each',1],cloves:['cloves',1]};
Object.assign(units,{
  lb:['g',453.59237],lbs:['g',453.59237],oz:['g',28.349523125],
  slice:['slice',1],slices:['slice',1],wrap:['each',1],wraps:['each',1],
  kilogram:['g',1000],kilograms:['g',1000],liter:['ml',1000],liters:['ml',1000]
});
export function measure(value, unit) {
  const entry = units[String(unit).toLowerCase()];
  return entry && Number(value)>0 ? {amount:Number(value)*entry[1], unit:entry[0]} : null;
}
function pack(text, neededUnit) {
  const matches = [...String(text).matchAll(/\b(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kilograms?|grams?|kgs?|gm|gr|g|litres?|ltr|ml|l|pcs?|pieces?|each|eggs|lemons|slices?|wraps?|lbs?|oz)\b/gi)];
  const matching=matches.filter(([, , , unit])=>measure(1,unit.toLowerCase().replace(/^kilograms?$/,'kg'))?.unit===neededUnit);
  if (matching.length !== 1 || /(?:\d\s*(?:g|kg|ml|l)\s*[x×]\s*\d|\d\s*[-–/]\s*\d|\d\s*(?:pack|packs|bags|bottles|jars|cans)\s+of)/i.test(text)) return null;
  const [, multi, amount, unit] = matching[0];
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
export function packAmount(option,unit) {
  return option.packAmounts?.[unit] || pack(option.variant,unit)?.amount || pack(option.name,unit)?.amount;
}
export const searchTerm = name => name.replace(/\s*\((?:besan|jeera|haldi|aloo|gajjar|capsicum|palak|pudina|tej patta|dalchini|sesame paste)\)/gi,'').trim() || name;

// QualityFood sells lemons by weight. Use an explicit planning estimate
// only on reviewed lemon bags without a labelled piece count.
export function estimatedLemons(option) {
  if (option?.kind!=='wholeFruit' || !/\blemons?\b/i.test(option.name) || packAmount(option,'each')) return 0;
  const grams=packAmount(option,'g');
  return grams===1000?6:grams===500?3:0;
}

export function suggestedPacks(row, option) {
  let needed=measure(row.need,row.unit);
  if (row.requiredLabel!=null) {
    const text=String(row.requiredLabel).trim().toLowerCase();
    // An extra grocery without a quantity means one retail pack.
    if (!text) return 1;
    const spec=/^(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+)\s*([a-z]*)$/.exec(text);
    if (!spec) return null;
    const amount=spec[1].split(/\s+/).reduce((total,part)=>{
      const [n,d]=part.split('/').map(Number);return total+n/(d??1);
    },0);
    if (/^(?:packs?|packets?|bags?|bottles?|jars?|cans?|tins?|boxes)?$/.test(spec[2])) {
      return Number.isInteger(amount)&&amount>=1&&amount<=99 ? amount : null;
    }
    needed=measure(amount,spec[2]);
  }
  if (!needed) return null;
  const size = packAmount(option,needed.unit) || (needed.unit==='each' && estimatedLemons(option));
  if (!size && option.kind==='wholeFruit' && needed.unit==='each' && needed.amount<=1) return 1;
  if (!size) return null;
  const count = Math.ceil(needed.amount/size);
  return count >= 1 && count <= 99 ? count : null;
}
export function related(row, option) {
  if(option.kind)return true;
  const words = nameKey(row.name.replace(/\([^)]*\)/g,'')).split(' ').filter(Boolean);
  const title = new Set(nameKey(option.name+' '+option.variant).split(' '));
  return words.length>0 && words.every(word=>title.has(word));
}
const declaredAllergens={egg:['Egg'],dairy:['Milk'],treeNut:['Tree nuts'],shellfish:['Shellfish'],fish:['Fish'],pita:['Gluten','Soy'],wheat:['Gluten'],soy:['Soy'],sesame:['Sesame'],oats:['Gluten']};
const knownAllergies=new Map(['Egg','Milk','Gluten','Fish','Shellfish','Peanuts','Tree nuts','Sesame','Soy','Mustard']
  .map(name=>[name.toLowerCase(),name]));
for (const [alias,name] of Object.entries({eggs:'Egg',dairy:'Milk',peanut:'Peanuts','tree nut':'Tree nuts',soya:'Soy'})) knownAllergies.set(alias,name);
function eligible(option, profile) {
  const diet=profile?.diet || 'Any', avoid=(profile?.allergies || []).filter(x=>x!=='None');
  if ((diet==='Any'||diet==='Non-vegetarian') && !avoid.length) return true;
  if (!option.kind || option.kind==='packaged') return false;
  if (option.kind==='meat' && !['Any','Non-vegetarian'].includes(diet)) return false;
  if (['fish','shellfish'].includes(option.kind) && !['Any','Non-vegetarian','Pescatarian'].includes(diet)) return false;
  if (['dairy','honey'].includes(option.kind) && diet==='Vegan') return false;
  if (option.kind==='egg' && ['Vegan','Eggless vegetarian'].includes(diet)) return false;
  const warnings=[...(declaredAllergens[option.kind]||[]),...(option.labelWarnings||[])];
  return avoid.every(value=>{
    const allergen=knownAllergies.get(value.trim().toLowerCase());
    return allergen && !warnings.includes(allergen);
  });
}
// These recipe specifications must survive a manual search or a restored cart edit.
function specification(row) {
  const name=nameKey(row.name);
  if (/\bboneless sardine fillets?\b/.test(name)) return 'sardines';
  if (name.includes('egg') && name.includes('dairy free') && name.includes('whole wheat bread')) return 'bread';
  return '';
}

export function maySelectProduct(row, option, profile={}) {
  const rule=specification(row);
  if (/^halal[- ]labelled/i.test(row.name) && !option.halalLabel) return false;
  if (/^halal[- ]labelled lean minced beef$/i.test(row.name) &&
      (!/\b(?:lean|low[- ]fat)\b/i.test(option.name) || !/\bbeef\b/i.test(option.name) ||
       !/\b(?:mince[d]?|ground)\b/i.test(option.name))) return false;
  if (!rule) return eligible(option,profile);
  const title=(option.name+' '+(option.variant||'')).toLowerCase();
  if (!suggestedPacks(row,option)) return false;
  if (rule==='sardines') {
    if (!/\bsardines?\b/.test(title) || !/\b(?:boneless|deboned)\b/.test(title) ||
        !/\bfillets?\b/.test(title) || !/\bfresh\b/.test(title) ||
        /\b(?:whole|frozen|tinned|canned|oil|sauce|smoked|marinated)\b/.test(title)) return false;
    return eligible({...option,kind:'fish'},profile);
  }
  const free=option.freeFrom||[];
  if (!/\bwhole[- ]?wheat\b/.test(title) || !/\b(?:bread|loaf)\b/.test(title) ||
      !free.includes('Egg') || !free.includes('Milk') ||
      (option.labelWarnings||[]).some(a=>a==='Egg'||a==='Milk')) return false;
  // Other dietary restrictions still require a reviewed product.
  const avoid=profile?.allergies||[];
  if (!option.kind && (avoid.some(a=>!['None','Egg','Milk'].includes(a)) ||
      !['Any','Non-vegetarian'].includes(profile?.diet||'Any'))) return false;
  return eligible({...option,kind:option.kind||'wheat'},profile);
}

export function autoPick(row, options, profile={}) {
  const key=nameKey(row.name);
  if (!key) return null;
  const accepted=[key,...(simpleMatches.get(key)||[])];
  let best=null;
  for (const option of options) {
    if (!option.available || !maySelectProduct(row,option,profile)) continue;
    if (!option.kind && !specification(row)) {
      const title=nameKey(option.name+' '+option.variant);
      const vendor=nameKey(option.vendor||'');
      const unbranded=vendor && title.startsWith(vendor+' ')?title.slice(vendor.length+1):title;
      if (!accepted.includes(title) && !accepted.includes(unbranded)) continue;
    }
    const count=suggestedPacks(row,option);
    if (count && (!best || count*option.cents < best.count*best.option.cents)) best={option,count};
  }
  return best;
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
