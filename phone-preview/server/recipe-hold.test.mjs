import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {liveCatalogue,liveRecipeDetail} from './live-catalogue.mjs';
import {recipeOnHold,planHasHeldRecipe} from '../dist/recipe-hold.js';
import {api,installLiveCatalogue} from '../dist/api.js';

test('Known recipe conflicts are absent from listings and direct reads without deleting source records',async()=>{
 const rows=catalogueDocuments();
 assert.equal(rows.filter(r=>recipeOnHold(r.id,r.data.baseRecipeId)).length,8);
 const alias=structuredClone(rows.find(r=>r.id==='kaggle-299'));
 alias.data.baseRecipeId=alias.id;alias.id=alias.data.id='derived-fixture';rows.push(alias);
 const store={publishedRecipes:async()=>rows,publishedRecipe:async id=>rows.find(r=>r.id===id)};
 const snapshot=await liveCatalogue(store);
 assert.equal(snapshot.recipes.length,412);
 assert.equal(await liveRecipeDetail(store,'kaggle-299'),null);
 assert.equal(await liveRecipeDetail(store,'derived-fixture'),null);
 assert.ok(await liveRecipeDetail(store,'tomato-pasta'));
 assert.ok(rows.some(r=>r.id==='kaggle-299'&&r.published));
});

test('Held records in old snapshots never become offline recipe details or plan slots',async()=>{
 const held=catalogueDocuments().find(doc=>doc.id==='kaggle-299');
 installLiveCatalogue({ingredients:held.ingredients,recipes:[held.data]});
 const url=new URL('https://mealday.test/api/recipe/kaggle-299');
 assert.equal((await api(new Request(url),url)).status,404);
 assert.equal(planHasHeldRecipe({plan:[{recipeId:'kaggle-1295-complete'}]}),true);
 assert.equal(planHasHeldRecipe({meals:[{id:'kaggle-4811-complete'}]}),true);
 assert.equal(planHasHeldRecipe({recipes:{'derived-id':{baseRecipeId:'kaggle-5553'}}}),true);
 assert.equal(planHasHeldRecipe({plan:[{recipeId:'tomato-pasta'}]}),false);
});
