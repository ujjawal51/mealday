// Mobile delivery pricing regression. Never contacts a real retailer or spends credits.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';
import {ingredientSignature} from './store-prices.mjs';
const docs=catalogueDocuments(),ingredients=Object.assign({},...docs.map(d=>d.ingredients));
const item={...ingredients.rice,key:'rice',need:750,packs:1,pack:1000,cost:14,category:'Pantry'};
const state={profile:{name:'Test',shop:'Carrefour',city:'Dubai',people:2,days:[0],mealTypes:['dinner'],budget:150},favorites:[],pantry:{},checked:[],result:{total:14,meals:[],plan:[],items:[item]}};
const record=()=>({channel:'delivery',shop:'Carrefour',city:'Dubai',ingredientId:'rice',ingredientSignature:ingredientSignature(ingredients.rice),
 locationId:'marina',locationName:'Marina',productId:'rice-1',productName:'Test rice',productUrl:'https://www.carrefouruae.com/fixture/rice',packQuantity:500,packLabel:'500 g',
 quantityBasis:'Fixture ingredient-state usable weight.',unit:'g',price:7.53,currency:'AED',taxIncluded:true,availability:'in-stock',
 checkedAt:new Date(Date.now()-60000).toISOString(),validUntil:new Date(Date.now()+240000).toISOString(),
 review:{approved:true,by:'Fixture reviewer',at:new Date(Date.now()-30000).toISOString()},source:{type:'partner-feed',name:'Fixture retailer source',url:'https://www.carrefouruae.com/fixture'}});
let hasZone=true;
const store={publishedRecipes:async()=>docs,storePriceRecords:async(shop)=>hasZone&&shop==='Carrefour'?[record()]:[]};
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({store,origin,pinPrices:{supports:shop=>shop==='Carrefour'},marketGuides:async()=>[]}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:320,height:735},reducedMotion:'reduce'});
 const errors=[],sent=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
 page.on('request',req=>{if(req.postData())sent.push(req.postData());});
 await page.addInitScript(s=>{
  if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(s));
  localStorage.setItem('mealday.delivery.v1.'+JSON.stringify(['guest','Dubai']),JSON.stringify({
   active:'old',rows:[{id:'old',label:'Private home',zones:{Carrefour:'marina'}}]}));
 },state);
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const action=name=>page.locator('[data-action="'+name+'"]').first().click();
 const total=value=>page.locator('.grocery-bar strong').filter({hasText:value}).waitFor();
 const noAddress=async()=>{
  assert.equal(await page.locator('[data-action="delivery-address"],.delivery-link,.delivery-form').count(),0);
  assert.doesNotMatch(await page.locator('body').innerText(),/Set delivery address|Private home|حدّد عنوان التوصيل/);
 };
 await page.goto(origin+'/#shopping');
 await page.locator('#delivery-zone').waitFor();
 await noAddress();await total('14.00');
 assert.equal(await page.locator('#delivery-zone').inputValue(),'');
 await page.selectOption('#delivery-zone','marina');await total('15.06');
 await action('go-week');await page.locator('.overview-cost').filter({hasText:'15.06'}).waitFor();
 await action('go-shopping');await page.locator('.list-tools summary').click();await action('price-review');await page.locator('.sw-price').filter({hasText:'15.06'}).first().waitFor();
 await page.locator('.sw-back').click();
 await page.selectOption('#delivery-zone','');await total('14.00');
 await action('edit-pack');
 await page.locator('#pack-editor input[name=pack]').fill('500');
 await page.locator('#pack-editor input[name=price]').fill('5.65');
 await page.locator('#pack-editor button[type=submit]').click();
 await total('11.30');
 await page.reload();await total('11.30');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.MEALDAY_SCREEN_DIR)await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/grocery-list.png'});
 await page.selectOption('#shopping-store','LuLu');await total('—');
 await page.locator('[data-action="refresh-market"]:enabled').waitFor();
 await noAddress();assert.equal(await page.locator('#delivery-zone').count(),0);
 assert.equal(await page.locator('.lulu-primary-price').count(),0);
 // The normal path has no reviewed delivery zones and needs no address.
 hasZone=false;
 await page.selectOption('#shopping-store','Carrefour');await total('11.30');
 await page.locator('[data-action="refresh-market"]:enabled').waitFor();
 await noAddress();assert.equal(await page.locator('#delivery-zone').count(),0);
 let calls=0;
 await page.route('**/api/account',r=>r.fulfill({json:{user:{id:'fixture'},csrf:'test'}}));
 await page.route('**/api/supermarkets/pin-prices',r=>{
  calls++;assert.deepEqual(r.request().postDataJSON(),{lat:25.08,lon:55.1403,item:'rice',shop:'Carrefour',consent:true});
  return r.fulfill({json:{shop:'Carrefour',item:'rice',validUntil:new Date(Date.now()+300000).toISOString(),choices:[{name:'Pin rice',id:'test',price:3.61,unit:'g',pack:500}]}});
 });
 await action('edit-pack');
 await page.locator('.pin-tools summary').click();
 const inputs=page.locator('.pin-inputs input');
 await inputs.nth(0).fill('25.08');await inputs.nth(1).fill('55.1403');
 assert.equal(calls,0);await page.locator('[data-check]').click();
 await page.locator('.pin-offers button').waitFor();await total('11.30');
 await page.locator('.pin-offers button').click();await total('7.22');assert.equal(calls,1);
 assert.doesNotMatch(sent.join('\n'),/Private home/);
 assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/55\.1403/);
 await noAddress();
 await action('go-week');await page.locator('.overview-cost').filter({hasText:'7.22'}).waitFor();
 await action('go-shopping');
 hasZone=true;
 await page.selectOption('#delivery-zone','');await total('11.30');
 await page.selectOption('#delivery-zone','marina');await total('15.06');
 await page.reload();await total('11.30');await noAddress();
 assert.equal(calls,1);
 assert.deepEqual(errors,[]);
 console.log('No address setup, delivery zone, personal prices, reload, switching stores, opt-in pin, My Week, retailer view and privacy passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
