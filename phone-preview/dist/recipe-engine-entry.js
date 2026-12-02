import {personalizedApi} from './recommendations.js';
import {legacyRecipes} from '../server/legacy-recipes.mjs';
import {dinnerCoverageDocuments} from '../server/dinner-coverage.mjs';
import {recipePhotos} from './recipe-photos.js';
import {recipeCatalogue,recipeIngredients,installLiveCatalogue} from './api.js';
import {createLiveCatalogue} from './live-recipes.js';
function installBundled(){
 const additional=[...legacyRecipes,...dinnerCoverageDocuments(recipeIngredients).map(doc=>doc.data)];
 const recipes=[...recipeCatalogue.values(),...additional].map(recipe=>recipePhotos[recipe.id]
   ? {...recipe,imageUrl:recipePhotos[recipe.id],photoStatus:'generated'} : recipe);
 installLiveCatalogue({ingredients:recipeIngredients,recipes});
}
const catalogue=createLiveCatalogue({install:installLiveCatalogue,installBundled});
window.MealdayRecipeEngine=async(request,url,offline=false)=>{
 if(offline)catalogue.restore();else await catalogue.refresh();
 const response=await personalizedApi(request,url);
 response.headers.set('X-Mealday-Catalogue',offline?catalogue.offlineMode():catalogue.mode());
 return response;
};
