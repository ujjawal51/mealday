import {nutritionForRecipe} from '../dist/nutrition.js';
import {recipeIngredients} from '../dist/api.js';
import {createHash} from 'node:crypto';
import {completeMealRoles,prepareCompleteMeals} from '../dist/meal-completeness.js';
import {recipeOnHold} from '../dist/recipe-hold.js';
import {publicRecipe,publicSnapshot} from '../dist/catalogue-schema.js';
export async function liveCatalogue(store){
 if(!store.publishedRecipes)throw Object.assign(Error('Live catalogue unavailable.'),{status:503});
 const documents=await store.publishedRecipes();
 if(documents.length>2000)throw Object.assign(Error('Catalogue exceeds the supported size.'),{status:503});
 const {rejected,...snapshot}=publicSnapshot(documents);
 if(rejected)console.warn(`Catalogue: ${rejected} invalid published recipe(s) withheld.`);
 snapshot.recipes=prepareCompleteMeals(snapshot.recipes.filter(r=>!recipeOnHold(r.id,r.baseRecipeId)),snapshot.ingredients);
 const encoded=JSON.stringify(snapshot);
 if(Buffer.byteLength(encoded)>8*1024*1024)throw Object.assign(Error('Catalogue payload exceeds the supported size.'),{status:503});
 const revision=createHash('sha256').update(encoded).digest('hex');
 return {...snapshot,revision};
}
export function catalogueSummary(r){return {id:r.id,baseRecipeId:r.baseRecipeId,ingredientRevision:r.ingredientRevision,name:r.name,minutes:r.time,cuisine:r.cuisine,diet:r.diet,meals:r.mealTypes,componentNames:r.componentNames,mealComplete:r.mealComplete,photoStatus:r.photoStatus,imageUrl:r.imageUrl};}
export function catalogueDetail(r,ingredients){return {...catalogueSummary(r),nutrition:nutritionForRecipe(r,ingredients,recipeIngredients),items:r.items.map(([id,amount])=>({id,amount,name:ingredients[id].name,unit:ingredients[id].unit})),steps:r.steps,appliances:r.appliances,source:r.sourceUrl,sourceName:r.sourceName||r.authorship,licence:r.licence,ingredientCost:Math.round(r.items.reduce((n,[id,amount])=>n+amount/ingredients[id].pack*ingredients[id].price,0)*100)/100};}

export async function liveRecipeDetail(store,id){
 if(recipeOnHold(id))return null;
 if(store.publishedRecipe){
  const row=publicRecipe(await store.publishedRecipe(id));
  if(!row)return null;
  const {data,ingredients}=row;
  if(recipeOnHold(data.id,data.baseRecipeId))return null;
  // Existing complete plates can be served with a single indexed lookup.
  // Recipes that need a side still use the shared stock for meal assembly.
  const roles=completeMealRoles(data,ingredients);
  if(!data.mealTypes.some(meal=>meal==='lunch'||meal==='dinner')||
     (data.mealAssemblyVersion===2&&roles.starch&&roles.protein&&roles.vegetables)){
   return catalogueDetail(prepareCompleteMeals([data],ingredients)[0],ingredients);
  }
 }
 const snapshot=await liveCatalogue(store);
 const recipe=snapshot.recipes.find(row=>row.id===id);
 return recipe?catalogueDetail(recipe,snapshot.ingredients):null;
}

export function matchesCatalogueTag(header,etag){
 const plain=value=>value.trim().replace(/^W\//,'');
 return typeof header==='string'&&header.split(',').some(value=>value.trim()==='*'||plain(value)===plain(etag));
}
