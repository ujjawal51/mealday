import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {liveCatalogue,liveRecipeDetail} from './live-catalogue.mjs';
import {recipeNeedsCorrection,currentRecipeRevision} from '../dist/recipe-corrections.js';
import {planHasHeldRecipe} from '../dist/recipe-hold.js';
import {api,installLiveCatalogue} from '../dist/api.js';

test('Eight repaired recipes have the same ingredients and revision in live listings and direct reads',async()=>{
 const rows=catalogueDocuments();
 const originals=rows.filter(r=>recipeNeedsCorrection(r.id,r.data.baseRecipeId));
 assert.equal(originals.length,8);
 const alias=structuredClone(originals.find(r=>r.id==='kaggle-299'));
 alias.data.baseRecipeId=alias.id;alias.id=alias.data.id='derived-fixture';rows.push(alias);
 const store={publishedRecipes:async()=>rows,publishedRecipe:async id=>rows.find(r=>r.id===id)};
 const snapshot=await liveCatalogue(store);
 assert.equal(snapshot.recipes.length,420);
 assert.equal(await liveRecipeDetail(store,'derived-fixture'),null);
 for(const {id} of originals){
  const detail=await liveRecipeDetail(store,id);
  const listing=snapshot.recipes.find(r=>r.id===id);
  assert.equal(detail.ingredientRevision,currentRecipeRevision,id);
  assert.deepEqual(detail.items.map(i=>[i.id,i.amount]),listing.items,id);
  assert.deepEqual(detail.steps,listing.steps,id);
  assert.doesNotMatch(detail.steps.join(' '),/\b(?:butter|ghee)\b/i,id);
  assert.ok(detail.items.some(i=>i.name==='Sunflower Oil'&&i.amount>0),id);
 }
 const curry=snapshot.recipes.find(r=>r.id==='kaggle-4811-complete');
 assert.equal(curry.items.find(([id])=>id==='reviewed-raw-cashews')[1],10);
 assert.deepEqual(snapshot.ingredients['reviewed-raw-cashews'].allergens,['Tree nuts']);
 assert.equal(snapshot.recipes.find(r=>r.id==='kaggle-3273').timing.waitMinutes,120);
});

test('Old saved plans are flagged while corrected meals retain normal planner eligibility',async()=>{
 const rows=catalogueDocuments();
 const store={publishedRecipes:async()=>rows};
 const snapshot=await liveCatalogue(store);
 assert.equal(planHasHeldRecipe({plan:[{recipeId:'kaggle-1295-complete'}]}),true);
 const corrected={recipeId:'kaggle-1295-complete'};
 assert.equal(planHasHeldRecipe({plan:[corrected],recipes:{[corrected.recipeId]:{ingredientRevision:currentRecipeRevision}}}),false);
 assert.equal(planHasHeldRecipe({recipes:{'derived-id':{baseRecipeId:'kaggle-5553'}}}),true);
 installLiveCatalogue(snapshot);
 const id='kaggle-4811-complete';
 const url=new URL('https://mealday.test/api/saved-recipes?ids='+id);
 const response=await api(new Request(url),url);
 assert.equal((await response.json()).recipes[0].id,id);
 const excludes=new URL(url);
 excludes.searchParams.set('avoid','Tree nuts');
 assert.deepEqual((await (await api(new Request(excludes),excludes)).json()).recipes,[]);
 excludes.searchParams.set('avoid','Mustard');
 assert.deepEqual((await (await api(new Request(excludes),excludes)).json()).recipes,[]);
 const quoteUrl=new URL('https://mealday.test/api/quote');
 const profile={people:3,budget:150,minutes:120,diet:'Vegan',cuisine:'South Asian',city:'Dubai',shop:'Carrefour',
   days:[0],mealTypes:['dinner'],appliances:['Hob'],allergies:[]};
 const quoteRequest=new Request(quoteUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
   profile,pantry:{},plan:[{day:0,meal:'dinner',recipeId:id}],
 })});
 const quote=await (await api(quoteRequest,quoteUrl)).json();
 assert.equal(quote.items.find(item=>item.sourceKeys.includes('reviewed-raw-cashews')).need,30);
 assert.equal(planHasHeldRecipe(quote),false);
});
