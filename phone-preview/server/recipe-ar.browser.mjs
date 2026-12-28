import {fixturePacks} from './retail-browser-fixture.mjs';
// Fresh guest on the production entrypoint, with the published catalogue and no external writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';
const rows=catalogueDocuments();
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({qualityFood:fixturePacks,origin,store:{publishedRecipes:async()=>rows,storePriceRecords:async()=>[]}}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state={profile:{name:'Recipe test',shop:'Carrefour',city:'Dubai',people:1,days:[0],mealTypes:['dinner'],budget:100},favorites:[],pantry:{},checked:[],result:{total:15,plan:[{recipeId:'arab-shakshuka',day:0,meal:'dinner'}],items:[],meals:[{id:'arab-shakshuka',name:'Classic Shakshuka with Pita',day:0,meal:'dinner',minutes:30,diet:'vegetarian',cuisine:'Arab',ingredientCost:15,imageUrl:'/recipes/arab-shakshuka.webp'}]}};
const errors=[];
async function start(data,view){
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(7000);
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.addInitScript(s=>{if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(s));},data);
 await page.goto(origin+'/#'+view);
 return page;
}
const nav=(page,v)=>page.locator('.nav [data-view="'+v+'"]').click();
const stored=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mealday.android.v1')));
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
try{
 const page=await start(state,'settings');
 const action=a=>page.locator('[data-action="'+a+'"]').first();
 const choose=async n=>{await action('language').click();await page.locator('[data-locale="'+n+'"]').click();};
 const check=async label=>{
  assert(await fits(page),label);
  if(process.env.MEALDAY_SCREEN_DIR)await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/ar-'+label+'.png'});
 };
 await nav(page,'settings');
 await choose(1);
 await page.waitForFunction(()=>window.MealdayLanguages.food()?.byId);
 await nav(page,'home');await action('md-search').click();
 await page.fill('#search','شكشوكة');
 const result=page.locator('.recipe-card').filter({hasText:'شكشوكة تقليدية'}).first();
 await result.waitFor();
 assert(await page.evaluate(()=>window.MealdayUX.matches('الطماطم').includes('arab-shakshuka')));
 assert.doesNotMatch(await page.locator('.cuisine-discover-grid').innerText(),/[a-z]/i);
 await check('search');
 await result.locator('[data-action=recipe]').click();
 const title=page.locator('.recipe-page h1');
 await title.waitFor();
 assert.equal(await title.innerText(),'شكشوكة تقليدية مع خبز عربي');
 await page.locator('.recipe-ingredients').scrollIntoViewIfNeeded();
 await check('detail');
 const ingredients=await page.locator('.recipe-ingredients').innerText();
 assert.match(ingredients,/بيض/);assert.doesNotMatch(ingredients,/[a-z]/i);
 await page.locator('[data-id=instructions]').click();
 await page.locator('.recipe-instructions').getByText(/71°م/).waitFor();
 await page.locator('.recipe-instructions').evaluate(e=>e.scrollIntoView());
 await check('method');
 assert.doesNotMatch(await page.locator('.recipe-instructions').innerText(),/[a-z]/i);
 await page.locator('.recipe-original summary').click();
 assert.match(await page.locator('.recipe-original ol').innerText(),/tomato/i);
 assert.match(await page.locator('.recipe-instructions').innerText(),/الطماطم/);
 await action('cook-entry').click();
 await page.locator('.guided-cook>p').waitFor();
 assert.match(await page.locator('.guided-cook>p').innerText(),/الطماطم/);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:760});await check('cook'+width);
 }
 await action('guide-next').click();assert.match(await page.locator('.guided-cook>p').innerText(),/الزيت/);
 await page.goto(origin+'/#settings');await page.reload();await nav(page,'settings');
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 await choose(0);await nav(page,'week');
 assert.match(await page.locator('.meal-name').innerText(),/Classic Shakshuka/);
 assert.equal((await stored(page)).result.plan[0].recipeId,'arab-shakshuka');
 assert.deepEqual(errors,[]);
 console.log('Arabic name search, ingredients, method, RTL cooking and English switching passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
