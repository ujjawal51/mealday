// Use a legacy local snapshot with a reviewed ingredient inconsistency.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {fixturePacks} from './retail-browser-fixture.mjs';
const docs=catalogueDocuments();
const paused='kaggle-299';
const state={profile:{city:'Dubai',shop:'LuLu',people:3,budget:150,minutes:30,cuisine:'South Asian',cuisines:['South Asian'],diet:'Any',days:[0,1,2,3,4],mealTypes:['dinner'],allergies:[],appliances:['Hob'],priorities:[]},
 seed:2,pantry:{rice:450},favorites:[],checked:[],planLocked:true,extraGroceries:[],
 result:{total:15,plan:[{recipeId:paused,day:0,meal:'dinner'}],
  meals:[{id:paused,name:'Old Tofu Bhurji',day:0,meal:'dinner',minutes:30}],
  recipes:{[paused]:{id:paused,steps:['Old instructions must not appear.']}},items:[]}};
const server=createServer().listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({origin,qualityFood:fixturePacks,store:{publishedRecipes:async()=>docs,storePriceRecords:async()=>[]}}));
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.addInitScript(saved=>{if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(saved));},state);
 await page.goto(origin+'/#recipe/'+paused);
 await page.getByText('This recipe is paused for ingredient review.',{exact:true}).waitFor();
 assert.equal(await page.getByText('Old instructions must not appear.').count(),0);
 await page.goto(origin+'/#shopping');
 await page.getByRole('heading',{name:'Your plan needs an update'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Shop ingredients'}).count(),0);
 await page.getByRole('button',{name:'Rebuild plan'}).click();
 await page.locator('.meal-open').first().waitFor({timeout:30000});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
 assert.equal(saved.result.meals.length,5);
 assert(!saved.result.meals.some(m=>m.id===paused));
 assert.equal(saved.pantry.rice,450);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const browserState=async p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
 const outage=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await outage.addInitScript(snapshot=>{if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(snapshot));},state);
 await outage.route('**/api/shop-week/plan',route=>route.fulfill({status:503,json:{error:'Store quote unavailable'}}));
 await outage.goto(origin+'/#shopping');
 await outage.getByRole('button',{name:'Rebuild plan',exact:true}).click();
 const estimate=outage.getByRole('button',{name:'Continue with estimated plan',exact:true});
 await estimate.waitFor();
 assert.deepEqual(await browserState(outage),state,'no silent replacement');
 await estimate.click();
 await outage.getByText('Weekly grocery estimate',{exact:true}).waitFor({timeout:30000});
 const replacement=await browserState(outage);
 assert.equal(replacement.result.meals.length,5);
 assert(replacement.result.total<=state.profile.budget);
 assert(!replacement.result.recipes[paused]);
 assert.equal(replacement.result.pricingMode,'estimate');
 await outage.locator('.nav [data-view=shopping]').click();
 await outage.reload();
 await outage.getByRole('heading',{name:'Grocery list',exact:true}).waitFor();
 await outage.getByRole('checkbox',{name:/^Bought /}).first().waitFor();
 assert.equal((await browserState(outage)).pantry.rice,450);
 await outage.goto(origin+'/#recipe/'+paused);
 await outage.getByText('This recipe is paused for ingredient review.',{exact:true}).waitFor();
 await outage.close();

 const control=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await control.addInitScript(snapshot=>{if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(snapshot));},saved);
 await control.route('**/api/shop-week/plan',route=>route.fulfill({status:503,json:{error:'Store quote unavailable'}}));
 await control.goto(origin+'/#week');
 await control.getByRole('button',{name:'Rebuild plan',exact:true}).click();
 await control.getByText('QualityFood prices are temporarily unavailable for this plan.',{exact:true}).waitFor();
 await control.getByRole('button',{name:'Continue with estimated plan'}).waitFor();
 assert.deepEqual(await browserState(control),saved,'a valid saved week stays intact');
 await control.close();
 console.log('Held plan recovered with store prices or an explicit estimate; valid plan unchanged on outage.');
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));
}
