import {nutritionData} from './nutrition-data.js';
const keys=['kcal','protein','carbs','fat'];
const validNutrients=values=>values&&keys.every(k=>Number.isFinite(values[k])&&values[k]>=0);
export function calculateNutrition(items, data=nutritionData){
  const totals=Object.fromEntries(keys.map(k=>[k,0]));
  const references=[],missing=[];
  if(!Array.isArray(items)||!items.length)return {complete:false,totals:null,references,missing:[{name:'Recipe ingredients',reason:'Ingredient quantities are unavailable.'}]};
  for(const item of items){
    const match=data.ingredients?.[item.id],referenceId=match?.referenceId??match?.fdcId,food=data.foods?.[referenceId];
    const baseValid=match?.status==='mapped'&&match.unit===item.unit&&food&&Number.isFinite(item.amount)&&item.amount>0;
    let scale,grams=null,values;
    if(baseValid&&food.basis){
      const basis=food.basis;
      if(basis.unit===item.unit&&Number.isFinite(basis.amount)&&basis.amount>0&&Number.isFinite(match.unitsPerInput)&&match.unitsPerInput>0){scale=item.amount*match.unitsPerInput/basis.amount;values=food.nutrients;}
    }else if(baseValid&&Number.isFinite(match.gramsPerUnit)&&match.gramsPerUnit>0){
      grams=item.amount*match.gramsPerUnit;scale=grams/100;values=food.per100g;
    }
    const nutrients=validNutrients(values)&&Number.isFinite(scale)&&scale>0?Object.fromEntries(keys.map(k=>[k,values[k]*scale])):null;
    if(!validNutrients(nutrients)||!keys.every(k=>Number.isFinite(totals[k]+nutrients[k]))){missing.push({id:item.id,name:item.name,reason:match?.reason||'A verified nutrient reference and quantity conversion are needed.'});continue;}
    for(const k of keys)totals[k]+=nutrients[k];
    const fallback=match.fdcId?{name:'USDA FoodData Central SR Legacy',url:'https://fdc.nal.usda.gov/food-details/'+match.fdcId+'/nutrients',retrieved:'2026-11-18'}:null;
    const source=food.source||fallback;
    references.push({id:item.id,name:item.name,referenceId,fdcId:match.fdcId??null,description:food.description,grams,amount:item.amount,unit:item.unit,nutrients,note:match.note,matchType:match.matchType||'generic',source,url:source?.url});
  }
  return {complete:missing.length===0,totals:missing.length?null:totals,references,missing};
}
export const nutritionSource=nutritionData.source;

export function nutritionForRecipe(r,stock,approvedStock){
 const fryingOil=r.id==='mealday-chicken-65-complete'&&r.steps.some(step=>step.includes('oil is a purchasing allowance'))
   ? 'kg-5c1aaaa8c917' : null;
 const result=calculateNutrition(r.items.filter(([id])=>id!==fryingOil)
   .map(([id,amount])=>({id,amount,name:stock[id].name,unit:stock[id].unit})));
 if(fryingOil&&r.items.some(([id])=>id===fryingOil)){
   result.missing.push({id:fryingOil,name:stock[fryingOil].name,reason:'The recipe lists oil for frying. Measure how much stays in the served food before calculating macros.'});
   result.complete=false;
   result.totals=null;
 }
 // Existing source conversions are tied to a named ingredient identity and unit.
 const changed=r.items.filter(([id])=>{const approved=approvedStock[id];return approved&&(approved.name!==stock[id].name||approved.unit!==stock[id].unit||approved.kind!==stock[id].kind)});
 if(changed.length)return {...result,complete:false,totals:null,missing:[...result.missing,...changed.map(([id])=>({id,name:stock[id].name,reason:'Ingredient identity changed; nutrition references require review.'}))]};
 return result;
}
