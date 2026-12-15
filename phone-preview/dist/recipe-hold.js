import {recipeNeedsCorrection,currentRecipeRevision} from './recipe-corrections.js';
export {recipeOnHold} from './recipe-corrections.js';

export function planHasHeldRecipe(result){
 if(!result)return false;
 const stale=(id,recipe)=>recipeNeedsCorrection(id,recipe?.baseRecipeId)&&recipe?.ingredientRevision!==currentRecipeRevision;
 return (result.plan||[]).some(({recipeId})=>stale(recipeId,result.recipes?.[recipeId]))||
   (result.meals||[]).some(recipe=>stale(recipe.id,result.recipes?.[recipe.id]||recipe))||
   Object.entries(result.recipes||{}).some(([id,recipe])=>stale(id,recipe));
}
