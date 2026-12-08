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
 console.log('Legacy phone plan blocked; fresh five-dinner plan builds without deleting pantry.');
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));
}
