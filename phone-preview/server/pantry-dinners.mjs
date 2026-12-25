import {allowedIngredient,foodRules} from '../dist/uae-rules.js';
import {createIngredientIndex} from './ingredient-index.mjs';
import {measure} from '../dist/shop-week-model.js';

const words = {
  paneer: ['paneer','पनीर'], pepper: ['bell pepper','bell peppers','capsicum','shimla mirch','shimla mirchi','शिमला मिर्च'],
  'quality-roti': ['roti','rotis','rotiyan','chapati','chapatis','chapatti','रोटी','रोटियां','रोटियाँ'],
  potato: ['potato','aloo','आलू'], tomato: ['tomato','tamatar','टमाटर'], onion: ['onions','pyaaz','pyaz','प्याज','प्याज़'],
  rice: ['basmati','basmati chawal','बासमती चावल'], spinach: ['palak','पालक'], milk: ['doodh','दूध'],
  yogurt: ['dahi','दही'], chickpeas: ['chana','chole','छोले'], carrot: ['gajar','गाजर'],
  cucumber: ['kheera','खीरा'], peas: ['matar','मटर'], besan: ['besan','बेसन'], flour: ['atta','आटा'],
  ginger: ['adrak','अदरक'], emiratiGarlic: ['lahsun','lehsun','लहसुन'], emiratiSalt: ['namak','नमक'],
  turmeric: ['haldi','हल्दी'], egg: ['egg','eggs','anda','ande','अंडे'], lentils: ['masoor dal','मसूर दाल']
};
const numbers = new Map([
  ['ek',1],['one',1],['एक',1],['do',2],['two',2],['दो',2],['teen',3],['three',3],['तीन',3],
  ['chaar',4],['char',4],['four',4],['चार',4],['paanch',5],['five',5],['पांच',5],
  ['aadha',0.5],['half',0.5],['आधा',0.5]
]);
const clean = text => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const round = number => Math.round(number*1e6)/1e6;
const invalid = message => { throw Object.assign(Error(message),{status:400}); };

function lexicon(stock,index){
  const names=new Map();
  function add(name,id){
    const key=clean(name);
    if(!key || !Object.hasOwn(index.byId,id))return;
    const canonical=index.byId[id].key;
    if(names.has(key) && names.get(key)!==canonical)names.set(key,null);
    else names.set(key,canonical);
  }
  for(const [id,i] of Object.entries(stock)){
    add(i.name,id);
    if(!id.startsWith('kg-') && /^[a-z]+$/.test(id))add(id,id);
  }
  for(const [id,list] of Object.entries(words))for(const name of list)add(name,id);
  return names;
}
function parsePhrase(raw,names,index){
  let text=raw.trim().toLowerCase().replace(/[।!?.,]+$/u,'').trim()
    .replace(/^(?:ghar (?:mein|me|main)|mere (?:ghar (?:mein|me)|paas)|i (?:have|have got)|i['’]ve got|we have|घर में|मेरे पास)\s+/u,'')
    .replace(/\s+(?:hain?|hai|hai[nm]|hai mere paas|है|हैं|at home)$/u,'').trim();
  if(!text)return null;
  const negated=/(?:^|\s)(?:no|without|nahi|nahin|नहीं)(?:\s|$)/u.test(text) || /^(?:i |we )?(?:don['’]t|do not) have /i.test(text);
  if(negated)text=text.replace(/^(?:(?:i |we )?(?:don['’]t|do not) have |no |without )/i,'').replace(/\s+(?:nahi|nahin|नहीं)$/u,'').trim();
  text=text.replace(/[०-९]/gu,d=>String(d.charCodeAt(0)-0x966)).replace(/½/g,'0.5').replace(/(\d+)\s*\/\s*(\d+)/g,(_,a,b)=>b>0?String(+a/+b):'invalid');
  text=text.split(/\s+/).map(token=>numbers.has(token)?String(numbers.get(token)):token).join(' ');
  const quantity=/^(\d+(?:\.\d+)?)\s*(kg|kgs|kilograms?|g|gm|grams?|ml|l|litres?|liters?|pieces?|pcs?|slices?|kilo|kilos|किलो|ग्राम|लीटर)?\s+(?:of\s+)?(.+)$/iu;
  const suffix=/^(.+?)\s+(\d+(?:\.\d+)?)\s*(\p{L}+)?$/u;
  let name=text,amount,unit;
  const prefix=text.match(quantity),end=text.match(suffix);
  if(end){[,name,amount,unit]=end;}
  else if(prefix){[,amount,unit,name]=prefix;}
  const id=names.get(clean(name));
  if(!id)return {unrecognized:raw.trim()};
  if(negated||amount==='0')return {id,amount:0};
  if(amount===undefined)return {id,amount:null};
  const native=index.canonical[id].unit;
  const standardized=new Map([['kilo','kg'],['kilos','kg'],['किलो','kg'],['ग्राम','g'],['लीटर','l']]).get(unit)||unit;
  const count=!/^(g|kg|ml|l|litres?)$/i.test(native);
  const from=measure(Number(amount),standardized||(count?native:'each')),to=measure(1,native);
  const value=from&&to&&from.unit===to.unit?round(from.amount/to.amount):!standardized&&count?Number(amount):null;
  if(value!==null && (!Number.isFinite(value)||value>100000))invalid('Enter a pantry amount up to 100,000.');
  return {id,amount:value};
}

function eligible(r,profile,stock,index,disliked){
  if(!r.mealTypes.includes('dinner')||r.mealComplete===false||r.time>profile.minutes||!r.appliances.every(a=>profile.appliances.includes(a)))return false;
  if(!profile.cuisines.includes('UAE mix')&&!profile.cuisines.includes(r.cuisine))return false;
  const kinds=new Set();
  for(const [id] of r.items){
    const i=stock[id]; if(!allowedIngredient(i,profile.foodRules)||disliked.has(index.byId[id].key))return false;
    const allergens=new Set([i.allergen,...(i.allergens||[])]);
    if(i.kind==='egg')allergens.add('Egg');
    if(i.kind==='dairy')allergens.add('Milk');
    if(i.kind==='fish')allergens.add(/shellfish|shrimp|prawn|crab|lobster|mussel|clam|oyster|scallop|squid|octopus|cuttlefish|crayfish|crawfish/i.test(i.name)?'Shellfish':'Fish');
    if(profile.allergies.some(a=>allergens.has(a)))return false;
    kinds.add(i.kind);
    if(allergens.has('Egg'))kinds.add('egg');
    if(allergens.has('Milk'))kinds.add('dairy');
  }
  const meat=kinds.has('meat'),fish=kinds.has('fish'),animal=[...kinds].some(k=>k!=='plant');
  if((r.diet==='vegan'&&animal)||(r.diet==='vegetarian'&&(meat||fish))||(r.diet==='fish'&&meat))return false;
  return profile.diet==='Any'||(profile.diet==='Non-vegetarian'&&(meat||fish))||(profile.diet==='Vegan'&&!animal)||
    (profile.diet==='Vegetarian'&&!meat&&!fish)||(profile.diet==='Eggless vegetarian'&&!meat&&!fish&&!kinds.has('egg'))||(profile.diet==='Pescatarian'&&!meat);
}

export function findPantryDinners(snapshot,input){
  const {query='',pantry={},marked=[],profile:p}=input||{};
  if(typeof query!=='string'||query.length>600||!pantry||typeof pantry!=='object'||Array.isArray(pantry)||Object.keys(pantry).length>100||!Array.isArray(marked)||marked.length>100)invalid('Enter up to 600 characters and 100 pantry items.');
  if(!p||!Number.isInteger(p.people)||p.people<1||p.people>12||!Number.isFinite(p.minutes)||p.minutes<=0||
    (p.foodRules!==undefined&&(!Array.isArray(p.foodRules)||p.foodRules.some(r=>!foodRules.includes(r))))||![p.appliances,p.allergies,p.cuisines,p.dislikedIngredients].every(a=>Array.isArray(a)&&a.length<=100&&a.every(x=>typeof x==='string'))||typeof p.diet!=='string')invalid('Check your dinner preferences.');
  const stock=snapshot.ingredients,index=createIngredientIndex(stock),names=lexicon(stock,index),home=new Map(),unknown=[];
  for(const key of marked)if(typeof key==='string'&&Object.hasOwn(index.byId,key))home.set(index.byId[key].key,null);
  for(const [key,qty] of Object.entries(pantry))if(Object.hasOwn(index.byId,key)&&Number.isFinite(qty)&&qty>0){
    const {key:id,factor}=index.byId[key];home.set(id,round((home.get(id)||0)+qty*factor));
  }
  const entered=new Set(),reported=new Set();
  for(const phrase of query.split(/[,;\n]|\s+(?:aur|and|और)\s+|\s*&\s*/iu)){
    const item=parsePhrase(phrase,names,index);if(!item)continue;
    if(item.unrecognized){unknown.push(item.unrecognized);continue;}
    if(item.amount!==null)reported.add(item.id);
    if(item.amount===0){home.delete(item.id);entered.delete(item.id);continue;}
    if(item.amount!==null||!home.has(item.id))home.set(item.id,item.amount);
    entered.add(item.id);
  }
  const disliked=new Set(p.dislikedIngredients.map(k=>Object.hasOwn(index.byId,k)?index.byId[k].key:k));
  const ranked=[];
  for(const r of snapshot.recipes){
    if(!eligible(r,p,stock,index,disliked))continue;
    const needed=new Map();
    for(const [key,amount] of r.items){
      if(key==='water')continue;
      const {key:id,factor}=index.byId[key];
      needed.set(id,round((needed.get(id)||0)+amount*factor*p.people));
    }
    const items=Array.from(needed,([id,required])=>({id,name:index.canonical[id].name,unit:index.canonical[id].unit,required,home:home.has(id)?home.get(id):0,reported:reported.has(id),sources:index.aliases[id].map(key=>[key,index.byId[key].factor])}));
    const matches=items.filter(i=>home.has(i.id)).length,typed=items.filter(i=>entered.has(i.id)).length;
    if(!matches||(entered.size&&!typed))continue;
    const missing=items.filter(i=>i.home!==null&&i.home<i.required).length;
    ranked.push({id:r.id,name:r.name,minutes:r.time,matches,typed,missing,items,steps:r.steps,family:r.familyId||r.id});
  }
  ranked.sort((a,b)=>b.typed-a.typed||b.matches-a.matches||a.missing-b.missing||a.minutes-b.minutes||a.name.localeCompare(b.name));
  const seen=new Set(),results=[];
  for(const {family,typed,...meal} of ranked){if(!seen.has(family)){results.push(meal);seen.add(family);}if(results.length===5)break;}
  return {servings:p.people,unknown,results};
}
