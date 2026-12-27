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
 // Use a UAE weekday evening so the breakfast card is first in the saved-meal test.
 await page.clock.setFixedTime(new Date('2026-12-22T15:00:00Z'));
 await page.goto(origin);
 await action('entry-options').waitFor();
 await check('welcome');
 await action('entry-options').click();await action('md-home').click();
 await page.waitForSelector('.md-card img');
 await check('home');
 for(const width of [320,768,390]){
  await page.setViewportSize({width,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.equal(await page.locator('.db-quick button').count(),4);
 assert.match(await page.locator('.db-meal').innerText(),/Suggested for you/);
 await action('md-save').click();
 assert.equal(await action('md-save').getAttribute('aria-pressed'),'true');
 await action('md-saved').click();
 await page.waitForSelector('#recipe-results .recipe-card');
 await action('collection-edit').click();
 await page.locator('#collection-form input').fill('Family favourites');
 await page.locator('#collection-form button[type=submit]').click();
 await page.selectOption('#saved-collection','Family favourites');
 await page.selectOption('#saved-category','Under 30 min');
 assert.equal(await page.locator('.recipe-card').count(),0);
 await page.selectOption('#saved-category','Breakfast');
 assert.equal(await page.locator('.recipe-card').count(),1);
 await page.selectOption('#saved-category','');
 await check('saved');
 await page.setViewportSize({width:320,height:740});await check("saved320");await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('#recipe-results .recipe-card').count(),1);
 await action('saved').click();
 await page.fill('#search','tomato');
 await page.locator('#quick-results .quick-recipe').first().waitFor({timeout:8000});
 await check('suggest');
 await page.press('#search','Enter');
 await page.fill('#search','');
 await action('recent-query').waitFor({timeout:5000});
 await action('recent-query').click();
 assert.equal(await page.inputValue('#search'),'tomato');
 await page.fill('#search','zzzzzzzzzz');
 await page.locator('.md-blank').waitFor({timeout:5000});
 await action('clear-recipe-filters').click();
 await nav('home');
 await page.waitForSelector('.md-card');
 await page.locator('.db-meal').click();
 await page.waitForSelector('.md-stats');
 await check('detail');
 await page.locator('[data-id=nutrition]').click();
 assert(await page.locator('.md-nutrition').isVisible());
 await action('recipe-back').click();
 await page.locator('[data-action=md-meal][data-id=breakfast]').click();
 await page.waitForSelector('#recipe-results .recipe-card');
 assert.equal(await page.locator('h1').innerText(),'Breakfast');
 await check('lib');
 await nav('pantry');
 await page.waitForSelector('[data-kitchen-item]');
 await check('kitchen');
 await action('go-history').click();
 await page.getByRole('heading',{name:'Cooking history'}).waitFor();
 await action('go-pantry').click();
 await action('kitchen-scan').click();
 await page.locator('[data-stage=capture]').waitFor();
 await nav('settings');
 await check('profile');
 assert.equal(await page.locator('.profile-page .settings-section .setting-row').count(),17);
 assert.equal(await action('delete-account').count(),0);
 const actions=await page.locator('.profile-page [data-action]').evaluateAll(nodes=>nodes.map(n=>n.dataset.action));
 assert.equal(new Set(actions).size,actions.length);
 assert.equal(await page.locator('.profile-page .setting-row svg').count(),0);
 assert.deepEqual(await page.locator('.profile-page section h2').allTextContents(),['App','Notifications','Support','Legal','Account']);
 for(const key of ['language','subscription','weekly-reminder','grocery-reminder','clear-saved','reset-suggestions']){
  await action(key).click();
  await page.locator('dialog[open]').waitFor();
  await page.locator('dialog[open] [data-action=close]').first().click();
 }
 for(const type of ['weekly','grocery']){
   await action(type+'-reminder').click();
   const saved=page.waitForEvent('download',{timeout:5000});
   await page.locator('#reminder-form button[value=download]').click();
   const download=await saved;
   assert.equal(download.suggestedFilename(),'mealday-'+type+'-reminder.ics');
   const ics=await (await import('node:fs/promises')).readFile(await download.path(),'utf8');
   assert.match(ics,/RRULE:FREQ=WEEKLY/);
   assert.match(ics,type==='weekly'?/SUMMARY:Plan your week/:/SUMMARY:Shop for groceries/);
 }
 await action('grocery-reminder').click();
 await action('edit-reminder').click();
 await page.selectOption('#reminder-form select',String(await page.evaluate(()=>(new Date().getDay()+6)%7)));
 await page.fill('#reminder-form input','00:00');
 await page.locator('#reminder-form button[type=submit]').first().click();
 await nav('home');
 await action('dismiss-due').click();
 assert.equal(await page.locator('#due-reminders [data-id=groceryReminder]').count(),0);
 await nav('settings');
 await action('edit-name').click();
 await page.locator('#name-form input').fill('A'.repeat(40));
 await page.locator('#name-form input').press('Enter');
 await page.locator('.settings-profile h2').filter({hasText:'A'.repeat(40)}).waitFor();
 await page.goto(origin+'/?profile#settings');
 await page.locator('.settings-profile').waitFor();
 for(const width of [320,768,390]){
  await page.setViewportSize({width,height:844});
  await check('profile'+width);
  assert.equal(await page.locator('#screen').evaluate(el=>el.getBoundingClientRect().width),Math.min(width,await page.locator('main').evaluate(el=>el.getBoundingClientRect().width)));
 }
 assert.equal(await page.getByText('Kitchen & backup',{exact:true}).count(),0);
 assert(await action('settings-reset').isVisible());
 assert(await action('export-backup').isVisible());
 await action('go-plan').click();
 await check('plan');
 await nav('shopping');
 await check('shop');
 // Sunday evening UTC is already Monday in Dubai.
 await page.clock.setFixedTime(new Date('2026-12-27T21:00:00Z'));
 await page.evaluate(()=>{
  const meals=['breakfast','lunch','dinner'].map((meal,i)=>({id:['arab-shakshuka','arab-ful','arab-hummus'][i],day:i===2?6:0,meal,name:meal,minutes:20,imageUrl:'/recipes/arab-shakshuka.webp'}));
  localStorage.setItem('mealday.android.v1',JSON.stringify({profile:{name:'Sam',city:'Sharjah',people:3,days:[0,6]},result:{meals,items:[],plan:meals,total:0},checked:[],favorites:[],pantry:{},extraGroceries:[]}));
 });
 await page.goto(origin+'/?planned#home');
 await page.locator('.db-meal').waitFor();
 assert.match(await page.locator('.dayboard h1').innerText(),/Sam/);
 assert.match(await page.locator('.db-city').innerText(),/Sharjah/);
 assert.equal(await page.locator('.db-meal').getAttribute('data-id'),'arab-shakshuka');
 assert.match(await page.locator('.db-meal').innerText(),/3 servings/);
 assert.equal(await page.locator('.db-other').count(),1);
 assert.equal(await page.locator('.db-other').getAttribute('data-id'),'arab-ful');
 await check('planned');
 for(const [actionName,target] of [['go-shopping','shopping'],['go-pantry','pantry'],['go-week','week']]){
  await page.locator('.db-quick [data-action="'+actionName+'"]').click();
  await page.locator('body[data-view="'+target+'"]').waitFor();
  await nav('home');
 }
 assert.deepEqual(errors,[]);
 console.log('Home, suggestions, saved meals, nutrition, categories and navigation passed.');
}finally{await browser.close();server.close()}
