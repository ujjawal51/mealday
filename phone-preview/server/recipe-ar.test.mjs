import test from 'node:test';
import assert from 'node:assert/strict';
import {liveCatalogue} from './live-catalogue.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {dinnerCoverageDocuments} from './dinner-coverage.mjs';
import {recipeIngredients} from '../dist/api.js';
import {recipeLabel} from '../dist/recipe-labels.js';
import ar from '../dist/recipe-ar.js';
import method from '../dist/steps-ar.js';

const isArabic=(s,key)=>{
 assert.ok(s&&/[\u0621-\u064a]/.test(s),key);
 assert.doesNotMatch(s,/[a-zA-Z<>�]/,key);
};
test('All published and offline recipe titles, sides, ingredients and instructions have Arabic text',async()=>{
 const docs=[...catalogueDocuments(),...dinnerCoverageDocuments(recipeIngredients)];
 const {recipes,ingredients}=await liveCatalogue({publishedRecipes:async()=>docs});
 for(const r of [...recipes,...docs.map(d=>d.data)]){
  assert.ok(ar.byId[r.id],r.id);
  for(const name of [r.name,...r.componentNames||[]]){
   isArabic(ar.titles[name],name);
   isArabic(ar.titles[recipeLabel(r.id,name)],name);
  }
  for(const [id] of r.items){
   const label=ingredients[id]?.name||recipeIngredients[id]?.name;
   isArabic(ar.ingredients[label],r.id+' '+label);
  }
  for(const s of r.steps)isArabic(method[s],r.id+' '+s);
 }
});
test('Arabic directions retain every number, fraction and Celsius target in order',()=>{
 const numbers=s=>s.match(/\d+(?:\.\d+)?|[¼½¾]/gu)||[];
 for(const [en,translation] of Object.entries(method)){
  assert.deepEqual(numbers(translation),numbers(en),en);
  assert.deepEqual([...translation.matchAll(/(\d+)°م/g)].map(m=>m[1]),[...en.matchAll(/(\d+)°C/g)].map(m=>m[1]),en);
 }
});
