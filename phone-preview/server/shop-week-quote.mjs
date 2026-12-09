import {ingredientAlias} from './qualityfood.mjs';
import {autoPick, basket, maySelectProduct, measure, packAmount, searchTerm, suggestedPacks} from '../dist/shop-week-model.js';

function invalid() {
  throw Object.assign(Error('Invalid shopping list.'), {status:400});
}
const shortText = (value, max) => typeof value === 'string' && value.length <= max;

function groupIngredients(lines, independent) {
  const groups = new Map();
  for (const [index, line] of lines.entries()) {
    if (!line || !shortText(line.name,160) || !line.name.trim() ||
        (line.unit != null && !shortText(line.unit,40)) ||
        (line.need != null && (typeof line.need !== 'number' || !Number.isFinite(line.need) || line.need < 0 || line.need > 1e8)) ||
        (line.requiredLabel != null && !shortText(line.requiredLabel,120))) invalid();
    const edit = line.edit;
    if (edit != null && (!shortText(edit.query,160) || !edit.query.trim() || typeof edit.id !== 'string' ||
        !/^[1-9]\d{0,15}$/.test(edit.id) || !Number.isInteger(edit.count) || edit.count < 0 || edit.count > 99)) invalid();
    const name = line.name.trim();
    const alias = ingredientAlias(searchTerm(name).toLowerCase());
    const needed = line.requiredLabel == null && measure(line.need,line.unit);
    // Only pool quantities with compatible units and identical purchase instructions.
    // Old, individually edited rows keep their separate pack counts.
    const key = !independent && needed && (!edit || edit.pooled)
      ? JSON.stringify([alias,needed.unit,edit?.id,edit?.query,edit?.count])
      : index;
    const group = groups.get(key);
    if (group) {
      group.need = group.baseAmount + needed.amount;
      group.unit = needed.unit;
      group.baseAmount = group.need;
      group.indices.push(index);
    } else {
      groups.set(key,{name,need:line.need,unit:line.unit,requiredLabel:line.requiredLabel,
        baseAmount:needed?.amount,indices:[index],query:edit?.query || searchTerm(name),edit});
    }
  }
  return [...groups.values()];
}

// Compare pairs of eligible retail sizes. Buy enough for the whole ingredient,
// including when a small pack plus a large one costs less than rounding up twice.
function cheaperMix(row, profile) {
  if (!row.option || row.options.length<2 || row.requiredLabel != null) return;
  const needed = measure(row.need,row.unit);
  if (!needed) return;
  const sizes = new Map();
  for (const option of row.options) {
    const size=packAmount(option,needed.unit);
    if (size>0 && autoPick(row,[option],profile) && (!sizes.has(size) || option.cents<sizes.get(size).cents)) {
      sizes.set(size,option);
    }
  }
  const choices = [...sizes].map(([size,option])=>({size,option}));
  let best = row.option.cents * row.count;
  for (const [index,a] of choices.entries()) {
    for (const b of choices.slice(index+1)) {
      if (a.size === b.size || a.option.id === b.option.id) continue;
      const limit = Math.min(99,Math.ceil(needed.amount/a.size)-1);
      for (let n=1;n<=limit;n++) {
        const m = Math.ceil((needed.amount-n*a.size)/b.size);
        const cost = a.option.cents*n + b.option.cents*m;
        if (m<1 || m>99 || cost>=best) continue;
        row.mix = [{option:a.option,count:n},{option:b.option,count:m}];
        best=cost;
      }
    }
  }
}

export async function quoteWeek(input, lookup) {
  const {lines,budget=0,diet='Any',allergies=[]} = input || {};
  if (!Array.isArray(lines) || lines.length>500 || !Number.isFinite(budget) || budget<0 || budget>1e7 ||
      !shortText(diet,60) || !Array.isArray(allergies) || allergies.length>40 || !allergies.every(a=>shortText(a,80))) invalid();
  const rows = groupIngredients(lines, input.purpose==='recipe-availability');
  const queries = [...new Set(rows.map(row=>row.query.toLowerCase()))];
  const products = new Map();
  let cursor=0;
  async function worker() {
    while (cursor<queries.length) {
      const q=queries[cursor++];
      try { products.set(q,(await lookup(q)).options); } catch { /* Retried on the next quote. */ }
    }
  }
  await Promise.all(Array.from({length:Math.min(4,queries.length)},worker));
  const result=finishQuote(lines,rows,products,{diet,allergies},budget);
  if (input.purpose==='plan-edit') {
    if(rows.some(r=>r.status==='error')) throw Object.assign(Error('QualityFood prices could not be checked. Try again.'),{status:503});
    const short=rows.some(row=>{
      if (!row.indices.some(i=>lines[i].edit)) return false;
      const required=suggestedPacks(row,row.option);
      return required===null || row.count<required;
    });
    if(short) throw Object.assign(Error('The selected packs do not cover the new meal quantities.'),{status:422});
    if(result.quote.missing) throw Object.assign(Error('This meal change leaves groceries unavailable at QualityFood.'),{status:422});
    if(result.quote.over) throw Object.assign(Error('This meal change exceeds your weekly budget at QualityFood.'),{status:422});
  }
  return result;
}

// Score search candidates and build checkout links with exactly the same pack selection.
function priceRow(row, options, profile) {
  row.options=options || [];
  row.status=options?'ready':'error';
  if (row.edit) {
    row.option=row.options.find(p=>p.available && p.id===row.edit.id && maySelectProduct(row,p,profile)) || null;
    row.count=row.option?row.edit.count:0;
  } else {
    Object.assign(row,autoPick(row,row.options,profile) || {option:null,count:0});
    cheaperMix(row,profile);
  }
  delete row.edit;
  delete row.baseAmount;
  return row;
}

function finishQuote(lines, rows, products, profile, budget) {
  for (const row of rows) priceRow(row,products.get(row.query.toLowerCase()),profile);
  const budgetCents = Math.round(budget*100);
  const cart = basket(rows.flatMap(row=>row.mix || [row]));
  for(const row of rows){
    const minimum=row.option?suggestedPacks(row,row.option):null;
    row.covered=Boolean(row.mix || (minimum!==null && row.count>=minimum));
  }
  const selected = rows.reduce((n,row)=>n+(row.covered?row.indices.length:0),0);
  const missing = lines.length-selected;
  const over = budgetCents ? Math.max(0,cart.subtotal-budgetCents) : 0;
  return {rows,quote:{...cart,selected,missing,total:lines.length,over,canOpenDirect:!!cart.url && !missing && !over}};
}

export function retailBasketPricer(products, profile) {
  const prices = new Map();
  return lines => {
    let subtotal = 0;
    for (const row of groupIngredients(lines,false)) {
      const key=JSON.stringify([row.name,row.need,row.unit,row.requiredLabel]);
      if (!prices.has(key)) {
        priceRow(row,products.get(row.query.toLowerCase()),profile);
        const price=row.count ? basket(row.mix || [row]).subtotal : Infinity;
        prices.set(key,price);
      }
      subtotal+=prices.get(key);
      if (!Number.isFinite(subtotal)) break;
    }
    return subtotal;
  };
}
