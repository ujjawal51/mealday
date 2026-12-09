import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {liveCatalogue} from './live-catalogue.mjs';
import {findPantryDinners} from './pantry-dinners.mjs';
import {dinnerBasket,reviseDinners,removeDinner,recountStock} from '../dist/pantry-allocation.js';

function missingGroceries(items,amounts){
  const state={pantry:{}};
  const ledger=reviseDinners(state,{id:'dinner',items},amounts);
  return dinnerBasket(state,state.pantry,ledger).extras.map(row=>({...row,id:row.ingredientId}));
}

const catalogue=await liveCatalogue({publishedRecipes:async()=>catalogueDocuments()});
const profile={people:2,diet:'Vegetarian',allergies:[],appliances:['Hob'],minutes:30,cuisines:['UAE mix'],dislikedIngredients:[]};
const example='Ghar mein paneer, shimla mirch aur do roti hain.';
const find=(query,other={})=>findPantryDinners(catalogue,{query,profile,...other});

test('Hindi pantry matches a published dinner and subtracts the confirmed quantities for two people',()=>{
  const {results,unknown}=find(example);
  assert.deepEqual(unknown,[]);
  const meal=results[0];
  assert.match(meal.name,/paneer bhurji roti/i);
  assert.equal(meal.matches,3);
  assert.deepEqual(find('मेरे पास पनीर, शिमला मिर्च और दो रोटी हैं।').results[0],meal);
  const given=new Map([['paneer',175],['pepper',160]]);
  const missing=missingGroceries(meal.items,given);
  assert.equal(missing.find(i=>i.id==='paneer').need,25);
  assert.equal(missing.find(i=>i.id==='quality-roti').need,2);
  assert.equal(missing.some(i=>i.id==='pepper'),false);
  assert.deepEqual(find('paneer 175g, 0.16 kg capsicum and 2 rotis').results[0].items.filter(i=>i.home>0).map(i=>i.home),[175,160,2]);
  assert.equal(find('2 paneer, 1 shimla mirch and 2 roti').results[0].items.find(i=>i.id==='pepper').home,null);
  assert.deepEqual(missingGroceries(meal.items.map(i=>({...i,home:i.required})),new Map()),[]);
});
test('saved stock, explicit quantities and exclusions respect aliases and preferences',()=>{
  const result=find(example,{pantry:{'kg-5a86174cdbcd':80,'quality-roti':8}});
  assert.equal(result.results[0].items.find(i=>i.id==='paneer').home,80);
  assert.equal(result.results[0].items.find(i=>i.id==='quality-roti').home,2);
  for(const restriction of [{diet:'Vegan'},{allergies:['Milk']},{dislikedIngredients:['kg-5a86174cdbcd']},{cuisines:['Emirati']},{minutes:5},{appliances:[]}]){
    assert.ok(find('paneer',{profile:{...profile,...restriction}}).results.every(m=>!m.items.some(i=>i.id==='paneer')));
  }
  assert.deepEqual(find('paneer nahi hai',{pantry:{paneer:100}}).results,[]);
  assert.deepEqual(find('xyzzy').unknown,['xyzzy']);
  assert.deepEqual(find('xyzzy').results,[]);
  assert.throws(()=>find('paneer',{profile:{...profile,people:-1}}));
});
test('two dinners share confirmed stock and only persistent shortages go shopping',()=>{
  const coffee={id:'custom',name:'Coffee',checked:true};
  let state={pantry:{},extraGroceries:[coffee]};
  const meal=id=>({id,name:id,items:[{id:'roti',name:'Roti',unit:'pieces',required:2,home:2,reported:true,sources:[['roti',1],['pairs',2]]}]});
  function commit(ledger){
    const result=dinnerBasket(state,state.pantry,ledger);
    state=JSON.parse(JSON.stringify({...state,pantryDinners:ledger,extraGroceries:result.extras}));
    return result;
  }
  const add=id=>commit(reviseDinners(state,meal(id),new Map()));
  assert.deepEqual(add('first').extras,[coffee]);
  assert.equal(add('second').extras[1].need,2);
  state.extraGroceries[1].checked=true;
  assert.equal(add('second').extras[1].checked,true);
  assert.deepEqual(commit(removeDinner(state.pantryDinners,'first')).extras,[coffee]);
  state.pantry={pairs:2};
  assert.deepEqual(commit(recountStock(state.pantryDinners,'pairs',state.pantry)).pantry,{roti:2});
  state.pantry={};
  assert.equal(commit(recountStock(state.pantryDinners,'pairs',state.pantry)).extras[1].need,2);
  assert.deepEqual(commit(removeDinner(state.pantryDinners,'second')).extras,[coffee]);
});
