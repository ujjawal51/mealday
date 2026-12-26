import {fixturePacks} from './retail-browser-fixture.mjs';
// Fresh guest on the production entrypoint, with the published catalogue and no external writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {liveCatalogue} from './live-catalogue.mjs';
import {createIngredientIndex} from './ingredient-index.mjs';
const rows=catalogueDocuments();
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({qualityFood:fixturePacks,origin,store:{publishedRecipes:async()=>rows,storePriceRecords:async()=>[]}}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try {
 const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce'});
 await page.goto(origin);
 const headline=page.getByRole('heading',{name:'Your week, served up.',exact:true});
 const signin=page.getByRole('button',{name:'I already have an account',exact:true});
 await page.getByRole('button',{name:'Open Mealday'}).click();
 await headline.waitFor();
 await page.waitForFunction(()=>{const hero=document.querySelector('.entry-pan img');return hero?.complete&&hero.naturalWidth>0;});
 await page.evaluate(()=>document.fonts.load('800 30px "DM Sans"','Mealday'));
 assert.match(await headline.evaluate(el=>getComputedStyle(el).fontFamily),/^"DM Sans"/);
 assert.equal(await page.locator('.entry-brand').textContent(),'mealday.');
 for (const [width,height] of [[320,640],[390,844],[768,900]]){
  await page.setViewportSize({width,height});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert((await signin.boundingBox()).y<height,'Sign in should be visible without scrolling');
  assert.equal(await page.locator('.home-previews').count(),0);
 }
 await page.setViewportSize({width:390,height:844});
 if(process.env.HOME_SCREENSHOT)await page.screenshot({path:process.env.HOME_SCREENSHOT});
 await signin.click();
 await page.waitForURL('**/#login');
 await page.getByRole('heading',{name:'Sign in to Mealday',exact:true}).waitFor();
 await page.goto(origin);
 await page.setViewportSize({width:320,height:740});
 await page.locator('.entry-more').click();await page.getByRole('button',{name:'Quick start',exact:true}).click();
 await page.getByRole('heading',{name:'Plan your first week'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('spinbutton',{name:'People',exact:true}).fill('3');
 await page.locator('[name=cuisine]').selectOption('South Asian');
 await page.getByText('Diet, allergies & cooking preferences',{exact:true}).click();
 await page.locator('[name=minutes]').selectOption('15');
 await page.getByRole('button',{name:'Build my week'}).click();
 await page.getByRole('alert').waitFor({timeout:25000});
 assert.match(await page.getByRole('alert').innerText(),/recipes match/);
 assert.equal(await page.locator('[name=minutes]').inputValue(),'15');
 assert.equal(await page.locator('[name=cuisine]').inputValue(),'South Asian');
 assert.equal(await page.locator('[name=days]:checked').count(),5);
 assert.equal(await page.evaluate(()=>localStorage.getItem('mealday.android.v1')),null);
 await page.getByRole('button',{name:'Try 2 days',exact:true}).waitFor();
 await page.getByRole('button',{name:'Try up to 30 minutes',exact:true}).click();
 await page.waitForSelector('body[data-view=week]',{timeout:30000});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
 assert.equal(saved.profile.people,3);assert.equal(saved.profile.budget,150);assert.equal(saved.profile.shop,'Any supermarket');assert.equal(saved.profile.city,'Dubai');
 assert.equal(saved.result.meals.length,5);assert(saved.result.qualityFoodSubtotal>0 && saved.result.qualityFoodSubtotal<=150);
 assert.equal(new Set(saved.result.meals.map(m=>m.id)).size,5);
 for(const meal of saved.result.meals){assert.equal(meal.cuisine,'South Asian');assert.equal(meal.mealComplete,true);assert(meal.minutes<=30);}
 await page.locator('[data-store-quote]').getByText('AED '+saved.result.qualityFoodSubtotal.toFixed(2),{exact:true}).waitFor();
 await page.getByRole('button',{name:'Profile',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Manage subscription'}).count(),1);
 await page.getByRole('button',{name:/Contact us/}).click();
 const support=page.getByRole('dialog',{name:'Contact us'});
 assert.match(await support.innerText(),/privately/);assert.equal(await support.getByRole('link').count(),0);
 assert.equal(await support.getByRole('textbox',{name:'How can we help?'}).count(),1);
 for(const cuisine of ['South Asian','Emirati']){
  const fallback=await browser.newPage({viewport:{width:390,height:844}});
  let storeAttempts=0;
  await fallback.route('**/api/shop-week/plan',route=>{
    storeAttempts++;
    return route.fulfill({status:503,json:{code:'store-unavailable',error:'QualityFood temporarily unavailable'}});
  });
  await fallback.goto(origin);
  await fallback.locator('.entry-more').click();await fallback.getByRole('button',{name:'Quick start',exact:true}).click();
  await fallback.getByRole('spinbutton',{name:'People',exact:true}).fill('3');
  await fallback.locator('[name=cuisine]').selectOption(cuisine);
  await fallback.getByRole('button',{name:'Build my week'}).click();
  await fallback.getByRole('button',{name:'Retry store prices'}).click();
  await fallback.getByRole('button',{name:'Continue with estimated plan'}).waitFor();
  assert.equal(storeAttempts,2);
  assert.equal(await fallback.getByRole('button',{name:'Try 4 days'}).count(),0);
  await fallback.getByRole('button',{name:'Continue with estimated plan'}).click();
  await fallback.getByText('Weekly grocery estimate',{exact:true}).waitFor({timeout:30000});
  const snapshot=()=>fallback.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
  const estimated=await snapshot();
  assert.equal(estimated.result.pricingMode,'estimate');
  assert.equal(estimated.result.qualityFoodSubtotal,undefined);
  assert.equal(estimated.profile.people,3);
  assert.equal(estimated.profile.budget,150);
  assert.equal(estimated.result.meals.length,5);
  assert(estimated.result.total<=150);
  assert(estimated.result.meals.every(meal=>meal.cuisine===cuisine&&meal.mealComplete&&meal.minutes<=30));
  let changedSlot=-1;
  for(const [index,day] of ['Monday','Tuesday','Wednesday','Thursday','Friday'].entries()){
    await fallback.getByRole('button',{name:'Swap '+day+' dinner',exact:true}).click();
    const choice=fallback.locator('.swap-option button').first();
    await choice.or(fallback.getByText('No other meal fits these settings.',{exact:false})).waitFor();
    if(await choice.count()){
      await choice.click();
      await fallback.getByRole('button',{name:'Confirm swap',exact:true}).click();
      changedSlot=index;
      break;
    }
    await fallback.keyboard.press('Escape');
  }
  assert.notEqual(changedSlot,-1,'Expected at least one in-budget swap');
  const changed=await snapshot();
  assert.equal(changed.result.pricingMode,'estimate');
  assert(changed.result.total<=150);
  assert.notEqual(changed.result.meals[changedSlot].id,estimated.result.meals[changedSlot].id);
  console.log(JSON.stringify({cuisine,estimatedTotal:estimated.result.total,afterSwap:changed.result.total}));
  await fallback.close();
 }
 const selectedStore=await browser.newPage({viewport:{width:390,height:844}});
 const catalogue=await liveCatalogue({publishedRecipes:async()=>rows});
 const canonical=createIngredientIndex(catalogue.ingredients).canonical;
 await selectedStore.route('**/api/supermarkets/planning-prices',route=>{
   const {shop,city}=route.request().postDataJSON();
   assert.equal(city,'Dubai');
   const now=Date.now();
   const packs=shop==='Carrefour'?Object.fromEntries(Object.entries(canonical).map(([key,item])=>
     [key,{pack:10000,price:2,unit:item.unit,checkedAt:new Date(now-60000).toISOString(),validUntil:new Date(now+60000).toISOString()}])):{};
   return route.fulfill({json:{packs,locationName:shop==='Carrefour'?'Fixture Carrefour branch':null}});
 });
 await selectedStore.goto(origin);
 await selectedStore.locator('.entry-more').click();await selectedStore.getByRole('button',{name:'Quick start',exact:true}).click();
 await selectedStore.getByText('Diet, allergies & cooking preferences',{exact:true}).click();
 await selectedStore.locator('[name=shop]').selectOption('Carrefour');
 await selectedStore.getByRole('button',{name:'Build my week'}).click();
 await selectedStore.getByText('Carrefour weekly grocery estimate',{exact:true}).waitFor({timeout:30000});
 const selectedSnapshot=()=>selectedStore.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
 const carrefour=await selectedSnapshot();
 assert.equal(carrefour.result.storeBudget.shop,'Carrefour');
 assert.equal(carrefour.result.total,carrefour.result.storeBudget.reviewed*2);
 await selectedStore.locator('.nav [data-view="shopping"]').click();
 await selectedStore.getByLabel('Supermarket',{exact:true}).selectOption('Waitrose');
 await selectedStore.waitForFunction(()=>JSON.parse(localStorage.getItem('mealday.android.v1')).result.storeBudget.shop==='Waitrose');
 const waitrose=await selectedSnapshot();
 assert.equal(waitrose.result.storeBudget.reviewed,0);
 assert.deepEqual(waitrose.result.plan,carrefour.result.plan);
 await selectedStore.close();
 console.log(JSON.stringify({message:'Guest planning and recovery passed',total:saved.result.total,meals:saved.result.meals.map(m=>m.name)}));
} finally {await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
