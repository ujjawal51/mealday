import {personalizedApi,createPersonalizedApi} from './recommendations.js';
import {legacyRecipes} from '../server/legacy-recipes.mjs';
import {dinnerCoverageDocuments} from '../server/dinner-coverage.mjs';
import {recipePhotos} from './recipe-photos.js';
import {recipeCatalogue,recipeIngredients,installLiveCatalogue,api as catalogueApi} from './api.js';
import {createLiveCatalogue} from './live-recipes.js';
function installBundled(){
 const additional=[...legacyRecipes,...dinnerCoverageDocuments(recipeIngredients).map(doc=>doc.data)];
 const recipes=[...recipeCatalogue.values(),...additional].map(recipe=>recipePhotos[recipe.id]
   ? {...recipe,imageUrl:recipePhotos[recipe.id],photoStatus:'generated'} : recipe);
 installLiveCatalogue({ingredients:recipeIngredients,recipes});
}
const catalogue=createLiveCatalogue({install:installLiveCatalogue,installBundled});
async function planningPrices(request,offline){
  const empty={packs:{},locationName:null};
  if(offline)return empty;
  try{
    const {profile}=await request.clone().json();
    const response=await fetch('/api/supermarkets/planning-prices',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({shop:profile.shop,city:profile.city,restricted:profile.allergies?.some(a=>a!=='None'),branchId:window.MealdayPricing?.branchId(profile)}),signal:AbortSignal.timeout(6000),
    });
    if(!response.ok)return empty;
    const data=await response.json(),now=Date.now();
    const packs=Object.fromEntries(Object.entries(data.packs||{}).filter(([,r])=>
      Number.isFinite(r?.pack)&&r.pack>=0.000001&&Number.isFinite(r.price)&&r.price>0&&
      Date.parse(r.checkedAt)<=now&&Date.parse(r.validUntil)>now));
    return {packs,locationName:data.locationName??null};
  }catch{return empty;}
}
window.MealdayRecipeEngine=async(request,url,offline=false,useStorePrices=false)=>{
 if(offline)catalogue.restore();else await catalogue.refresh();
 const pricing=useStorePrices?await planningPrices(request,offline):null;
 const handler=pricing?createPersonalizedApi((req,path)=>catalogueApi(req,path,pricing)):personalizedApi;
 const response=await handler(request,url);
 response.headers.set('X-Mealday-Catalogue',offline?catalogue.offlineMode():catalogue.mode());
 return response;
};
