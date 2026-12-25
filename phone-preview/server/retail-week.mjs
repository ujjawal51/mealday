import {searchTerm,measure} from '../dist/shop-week-model.js';
import {preferenceScore,preferenceSignals} from '../dist/recommendations.js';
import {hasReviewedMatch} from './qualityfood.mjs';
import {quoteWeek,retailBasketPricer} from './shop-week-quote.mjs';

const term = name => searchTerm(name).toLowerCase();
const fail = (status,message,code) => Object.assign(Error(message),{status,code});

function tieBreak(id,seed) {
  let hash=2166136261;
  for (const c of id+':'+seed) hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return (hash>>>0)/2**32;
}

function groceryLines(quantities, ingredients, have, extras) {
  const lines=[];
  for (const [key,required] of quantities) {
    const need=Math.round((required-(have[key]||0))*1e6)/1e6;
    if (need>0) {
      const {name,unit}=ingredients.get(key);
      lines.push({name,need,unit});
    }
  }
  return lines.concat(extras);
}

function pickWeek(slots,pools,price,limit) {
  // Fill the most constrained meal first. Keep both inexpensive and preferred
  // branches so an early choice cannot reserve all the money or all the dishes.
  const order=slots.map((slot,index)=>({...slot,index})).sort((a,b)=>pools[a.meal].length-pools[b.meal].length);
  let beam=[{choices:[],used:new Set(),quantities:new Map(),preference:0}];
  for (const slot of order) {
    const unique=new Map();
    for (const state of beam) for (const recipe of pools[slot.meal]) {
      if (state.used.has(recipe.family)) continue;
      const choices=[...state.choices,recipe.id];
      const signature=[...choices].sort().join('|');
      if (unique.has(signature)) continue;
      const quantities=new Map(state.quantities);
      for (const {key,required} of recipe.lines) quantities.set(key,(quantities.get(key)||0)+required);
      const subtotal=price(quantities);
      if (subtotal>limit) continue;
      unique.set(signature,{choices,quantities,used:new Set([...state.used,recipe.family]),
        subtotal,preference:state.preference+recipe.preference});
    }
    if (!unique.size) return null;
    const states=[...unique.values()].sort((a,b)=>a.subtotal-b.subtotal || b.preference-a.preference);
    const cheapest=states.slice(0,6);
    states.sort((a,b)=>(a.subtotal-b.subtotal)/100-(a.preference-b.preference));
    beam=[...new Set([...states.slice(0,12),...cheapest])];
  }
  const best=beam[0],plan=[];
  order.forEach(({day,meal,index},n)=>{plan[index]={day,meal,recipeId:best.choices[n],mode:'cook'};});
  return {plan,quantities:best.quantities};
}

export async function planRetailWeek({profile,have,slots,pools,candidates},input,lookup) {
  const extras=input.extras??[];
  if (!Array.isArray(extras)||extras.length>100||extras.some(row=>!row||typeof row.name!=='string'||
      !row.name.trim()||row.name.length>160||(row.requiredLabel==null
        ? !Number.isFinite(row.need)||row.need<=0||row.need>1e8||typeof row.unit!=='string'||!measure(row.need,row.unit)
        : typeof row.requiredLabel!=='string'||row.requiredLabel.length>120)))
    throw fail(400,'Check the names and quantities of your extra groceries.');
  const extraLines=extras.map(({name,requiredLabel,need,unit})=>requiredLabel==null?{name,need,unit}:{name,requiredLabel});
  const limit=Math.round(profile.budget*100), products=new Map(), failed=new Set();
  const ingredients=new Map(),signals=preferenceSignals(input.signals);
  const goals=profile.planGoals||[];
  const timeLimit=profile.routine==='shifts'?20:['office','hybrid'].includes(profile.routine)?30:0;
  const ranked=new Map(candidates.map(recipe=>{
    for (const line of recipe.lines) ingredients.set(line.key,line);
    const needed=recipe.lines.filter(line=>line.required>(have[line.key]||0));
    return [recipe.id,{...recipe,preference:preferenceScore(recipe.id,signals)+tieBreak(recipe.id,input.seed)
      +(recipe.minutes<=timeLimit?3:0)+(goals.includes('pantry')?recipe.lines.length-needed.length:0),
      unknown:needed.filter(line=>!hasReviewedMatch(term(line.name))).length,needed:needed.length}];
  }));
  const byMeal=Object.fromEntries(Object.entries(pools).map(([meal,ids])=>[meal,ids.map(id=>{
      const r=ranked.get(id);
      return meal==='lunch'&&goals.includes('packed')&&r.minutes<=20?{...r,preference:r.preference+6}:r;
    })
    .sort((a,b)=>a.unknown-b.unknown || b.preference-a.preference || a.needed-b.needed)]));
  const longest=Math.max(...Object.values(byMeal).map(recipes=>recipes.length));
  const linesFor=quantities=>groceryLines(quantities,ingredients,have,extraLines);
  // Look up promising recipes first. Broaden the pool if it cannot fill the week.
  for (let take=Math.min(12,longest);take>0;take=Math.min(longest,take*2)) {
    const trial=Object.fromEntries(Object.entries(byMeal).map(([meal,recipes])=>[meal,recipes.slice(0,take)]));
    const terms=new Set(extraLines.map(line=>term(line.name)));
    for (const recipe of Object.values(trial).flat()) for (const line of recipe.lines) {
      // Multiple meals can exhaust pantry stock even when one serving is covered.
      if (line.required*slots.length>(have[line.key]||0)) terms.add(term(line.name));
    }
    const queued=[...terms].filter(q=>!products.has(q)&&!failed.has(q));
    let cursor=0;
    async function load(){
      while(cursor<queued.length){
        const q=queued[cursor++];
        const started=Date.now();
        try {
          const {options}=await Promise.resolve().then(()=>lookup(q)).catch(error=>{
            if(Date.now()-started>=1500)throw error;
            return lookup(q);
          });
          if (!Array.isArray(options)) throw Error();
          products.set(q,options);
        } catch { failed.add(q); }
      }
    }
    await Promise.all(Array.from({length:Math.min(4,queued.length)},load));
    const price=retailBasketPricer(products,profile);
    if (price(extraLines)>limit) break;
    const cost=quantities=>price(linesFor(quantities));
    for (const [meal,recipes] of Object.entries(trial)) {
      trial[meal]=recipes.filter(r=>cost(new Map(r.lines.map(l=>[l.key,l.required])))<=limit);
    }
    const match=pickWeek(slots,trial,cost,limit);
    if (match) {
      // Final checkout check uses the same rows, pack counts and eligibility as Shopping.
      const {quote}=await quoteWeek({...profile,lines:linesFor(match.quantities)},q=>({options:products.get(q)}));
      if (!quote.missing && quote.subtotal<=limit) return {plan:match.plan,subtotal:quote.subtotal};
    }
    if (take===longest) {
      // Distinguish unavailable dishes from an unaffordable combination. A
      // larger budget cannot buy a required pack that the retailer lacks.
      if (!failed.size && Object.entries(byMeal).some(([meal,recipes])=>{
        const available=recipes.filter(recipe=>Number.isFinite(cost(new Map(recipe.lines.map(l=>[l.key,l.required])))));
        return new Set(available.map(r=>r.family)).size<slots.filter(slot=>slot.meal===meal).length;
      })) throw fail(422,'Too few distinct meals have all their ingredients available at QualityFood. Try fewer days or different meal preferences.','store-coverage');
      break;
    }
    if (failed.size && !products.size && !candidates.some(recipe=>recipe.lines.every(l=>l.required<=(have[l.key]||0)))) break;
  }
  if (failed.size) throw fail(503,'QualityFood prices are temporarily unavailable for this plan.','store-unavailable');
  throw fail(422,'Could not find a complete QualityFood basket within AED '+profile.budget.toFixed(2)+' for these meals. Try fewer days or a different budget.','store-budget');
}
