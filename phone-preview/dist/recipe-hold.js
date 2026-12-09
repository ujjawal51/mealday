// Confirmed conflicts between cooking steps and the list of ingredients.
// Keep these recipes unavailable until an editor verifies steps, quantities and labels.
const hold = new Set([
 'kaggle-299', 'kaggle-457', 'kaggle-1567', 'kaggle-3273',
 'kaggle-1295', 'kaggle-3467', 'kaggle-4811', 'kaggle-5553',
]);
const baseId = id => typeof id === 'string' ? id.replace(/-complete$/, '') : '';
export const recipeOnHold = (id, base) => hold.has(baseId(id)) || hold.has(baseId(base));
export const withoutHeldRecipes = recipes => recipes.filter(r => !recipeOnHold(r.id,r.baseRecipeId));
export const planHasHeldRecipe = result => !!result && (
 (result.plan||[]).some(r=>recipeOnHold(r.recipeId)) ||
 (result.meals||[]).some(r=>recipeOnHold(r.id,r.baseRecipeId)) ||
 Object.entries(result.recipes||{}).some(([id,r])=>recipeOnHold(id,r?.baseRecipeId))
);
