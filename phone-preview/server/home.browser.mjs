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
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const action=name=>page.locator('[data-action="'+name+'"]').first();
 const nav=name=>page.locator('.nav [data-view="'+name+'"]').click();
 const check=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
  if(process.env.MEALDAY_SCREEN_DIR){
   await page.waitForTimeout(350);
   await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/mm'+name+'.png'});
  }
 };
 await page.goto(origin);
 await action('md-home').waitFor();
 await check('welcome');
 await action('md-home').click();
 await page.waitForSelector('.md-card img');
 await check('home');
 for(const width of [320,768,390]){
  await page.setViewportSize({width,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 const hero=page.locator('.md-hero-photo');
 const first=await hero.getAttribute('src');
 await page.locator('.md-dots button').nth(1).click();
 assert.notEqual(await hero.getAttribute('src'),first);
 await action('md-slide').click();
 await action('md-save').click();
 assert.equal(await action('md-save').getAttribute('aria-pressed'),'true');
 await action('md-saved').click();
 await page.waitForSelector('#recipe-results .recipe-card');
 await nav('home');
 await page.waitForSelector('.md-card');
 await page.locator('.md-hero [data-action=recipe]').click();
 await page.waitForSelector('.md-stats');
 await check('detail');
 await page.locator('[data-id=nutrition]').click();
 assert(await page.locator('.md-nutrition').isVisible());
 await action('recipe-back').click();
 await action('md-meal').click();
 await page.waitForSelector('#recipe-results .recipe-card');
 assert.equal(await page.locator('h1').innerText(),'Breakfast');
 await check('lib');
 await nav('pantry');
 await page.waitForSelector('[data-kitchen-item]');
 await check('kitchen');
 await nav('settings');
 await check('profile');
 await action('go-plan').click();
 await check('plan');
 await nav('shopping');
 await check('shop');
 assert.deepEqual(errors,[]);
 console.log('Home, carousel, saved meals, nutrition, categories and navigation passed.');
}finally{await browser.close();server.close()}
