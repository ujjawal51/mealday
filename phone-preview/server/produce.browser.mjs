// Regression for plain produce. Test supplier and local database only.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {createLuluPrices} from './lulu-prices.mjs';
let calls=0;
const items=[['carrot','Carrots',420,500,3],['onion','Onion',380,1000,5]].map(([key,name,need,pack,cost])=>({key,name,need,pack,packs:1,unit:'g',category:'Vegetables',cost}));
const state={profile:{shop:'LuLu',city:'Dubai',people:1,days:[0],mealTypes:['dinner'],budget:100},pantry:{},favorites:[],checked:[],result:{plan:[],items,total:8,meals:[]}};
const luluPrices=createLuluPrices({key:'fixture',reserve:async()=>true,fetchImpl:async(url,options)=>{
 calls++;const {query}=JSON.parse(options.body);
 const pack_size=query==='Carrots'?'500 g':'1 kg',price=query==='Carrots'?3.17:4.65;
 return Response.json({ok:true,meta:{mode:'live',fetched_at:new Date().toISOString()},data:{country:'ae',currency:'AED',results:[
  {product_id:query==='Carrots'?'85928':'86045',name:query+' '+pack_size,price,currency:'AED',url:'https://gcc.luluhypermarket.com/en-ae/p/'+(query==='Carrots'?'303991-ea/':'18652-ea/'),pack_size,in_stock:true,stock:5}]}});
}});
const store={session:async()=>({userId:'demo',email:'test@example.org',csrf:'demo'}),userByEmail:async()=>({_id:'demo'}),storePriceRecords:async()=>[],
 kitchen:async()=>({revision:1,data:{state,history:{version:1,events:[]}}})};
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({store,origin,luluPrices}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const context=await browser.newContext({viewport:{width:360,height:740}});
 await context.addCookies([{name:'mealday_session',value:'a'.repeat(43),url:origin}]);
 const page=await context.newPage();page.setDefaultTimeout(6500);
 await page.route('https://bf1af2.akinoncloudcdn.com/**',route=>route.fulfill({path:new URL('../dist/groceries/carrot.webp',import.meta.url).pathname}));
 await page.goto(origin);await page.waitForSelector('body[data-view="week"]');
 await page.locator('[data-action="go-shopping"]').click();
 const total=async amount=>page.locator('.grocery-bar strong').filter({hasText:'AED '+amount}).waitFor();
 await total('7.82');assert.equal(calls,2);
 assert.equal(await page.locator('.lulu-primary-price').count(),2);
 await page.locator('.lulu-photo[data-sku="303991"][data-done=ok]').waitFor();
 assert.equal(await page.locator('.lulu-photo[data-sku="18652"]').count(),1);
 await page.locator('[data-action="refresh-market"]').click();
 await total('7.82');
 await page.locator('[data-action="edit-pack"][data-id="carrot"]').click();
 await page.locator('#pack-editor input[name="price"]').fill('3.11');
 await page.locator('#pack-editor input[name="pack"]').fill('250');
 await page.locator('#pack-editor button[type="submit"]').click();
 await total('7.82');
 assert.equal(await page.locator('.basket-buy-quantity').first().innerText(),'500 g');
 assert.equal(await page.locator('[data-grocery="carrot"]').isChecked(),false);
 await page.locator('[data-grocery="carrot"]').check();await total('4.65');
 await page.locator('[data-grocery="carrot"]').uncheck();await total('7.82');
 await page.selectOption('#shopping-store','Nesto');await total('8.00');
 assert.equal(await page.locator('[data-source="Your price"]').count(),0);
 const guest=await browser.newPage({viewport:{width:320,height:680}});
 guest.setDefaultTimeout(6500);
 await guest.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),state);
 await guest.goto(origin+'/?shop=LuLu&pack=carrot,g,500,2.85&pack=onion,g,1000,5.65#shopping');
 await guest.locator('.lulu-primary-price').first().waitFor();
 assert.equal(await guest.locator('.lulu-pack-info a').first().isVisible(),false);
 const toggleDetails=async()=>{await guest.locator('.list-tools summary').click();await guest.locator('[data-action="shopping-prices"]').click();};
 await toggleDetails();
 assert.equal(await guest.locator('.lulu-pack-info a').first().innerText(),'Carrots 500 g');
 assert.match(await guest.locator('.lulu-pack-info').last().innerText(),/ReefAPI .*UAE/);
 await toggleDetails();
 await guest.locator('[data-action="review-packs"]').click();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 7.82');
 await guest.locator('[data-action="confirm-packs"]').click();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 7.82');
 await guest.locator('.list-tools summary').click();await guest.locator('[data-action=price-review]').click();
 await guest.locator('.sw-total strong').filter({hasText:'AED 7.82'}).waitFor();
 await guest.getByRole('button',{name:'Back to grocery list'}).click();
 await guest.reload();await guest.locator('[data-source="LuLu UAE"]').first().waitFor();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 7.82');
 assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await guest.locator('[data-action="edit-pack"][data-id="carrot"]').click();
 assert.equal(await guest.locator('#pack-editor input[name="price"]').inputValue(),'2.85');
 await guest.keyboard.press('Escape');
 await guest.route('**/api/supermarkets/lulu-catalogue',r=>r.fulfill({status:503,json:{error:'unavailable'}}));
 await guest.reload();
 await toggleDetails();
 await guest.getByText('LuLu price unavailable').first().waitFor();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'—');
 assert.equal(await guest.locator('[data-source="Your price"]').count(),2);
 await guest.evaluate(()=>{const real=Date.now;Date.now=()=>real()+86401000;window.dispatchEvent(new Event('focus'));});
 await guest.locator('.grocery-bar strong').filter({hasText:'—'}).waitFor();
 assert.equal(calls,2);
 // A second mobile list has a count-based recipe, a multi-pack and an unpriced item.
 const veg=await browser.newPage({viewport:{width:360,height:800}});
 veg.setDefaultTimeout(7500);
 const vegetables=[
  ['carrot','Carrots',500,3],['pepper','Bell pepper',500,7],['kg-b981e5a260df','Green beans (French Beans)',500,7],
  ['lemon','Lemon',3,4],['onion','Onion',1000,5],['cucumber','Cucumber',1000,8],['eggplant','Aubergine',500,5],['tomato','Tomatoes',500,5],['other','Other',500,12]
 ].map(([key,name,need,cost])=>({key,name,need,cost,unit:key==='lemon'?'lemons':'g',pack:key==='lemon'?3:key==='onion'?1000:500,packs:key==='cucumber'?2:1,category:'Vegetables'}));
 await veg.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),{...state,profile:{...state.profile,city:'Abu Dhabi'},result:{...state.result,items:vegetables}});
 await veg.route('**/api/supermarkets/lulu-catalogue',route=>{
  const {items}=route.request().postDataJSON();
  assert(items.length<=2);
  return route.fulfill({json:{items:items.map(({key,pack})=>{
   const choosePacks=key==='lemon',grams=key==='kg-b981e5a260df'?250:choosePacks?500:pack;
   const packs=key==='cucumber'||key==='kg-b981e5a260df'?2:1;
   const product={id:key,name:vegetables.find(v=>v.key===key).name+' '+grams+' g',url:'https://gcc.luluhypermarket.com/en-ae/fixture',price:2.51,currency:'AED',packLabel:grams+' g',inStock:true,stock:4,maxOrderQuantity:2};
   return {key,choosePacks,products:[product],quote:choosePacks?null:{packs,subtotal:packs*2.51},source:'ReefAPI',checkedAt:new Date().toISOString(),validUntil:new Date(Date.now()+300000).toISOString()};
  })}});
 });
 await veg.goto(origin+'/#shopping');
 const bar=veg.locator('.grocery-bar');
 await bar.getByText('Subtotal · 7/9 priced').waitFor();
 assert.equal(await bar.locator('strong').innerText(),'AED 22.59');
 assert.equal(await veg.locator('.basket-row .lulu-primary-price').count(),8);
 assert.equal(await veg.locator('.basket-row .price[data-id="other"]').innerText(),'Check price');
 const lemon=veg.locator('.basket-row:has([data-grocery="lemon"]) .basket-buy-quantity');
 assert.equal(await lemon.innerText(),'Per 500 g');
 assert.equal(await veg.locator('.basket-row:has([data-grocery="cucumber"]) .basket-buy-quantity').innerText(),'2 × 500 g');
 const count=veg.locator('.lulu-pack-count');
 assert.equal(await count.locator('option').count(),3);
 await count.selectOption('2');
 await bar.getByText('Subtotal · 8/9 priced').waitFor();
 assert.equal(await bar.locator('strong').innerText(),'AED 27.61');
 assert.equal(await lemon.innerText(),'2 × 500 g');
 assert.equal(await veg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await veg.locator('.list-tools summary').click();await veg.locator('[data-action=price-review]').click();
 await veg.locator('.sw-total strong').filter({hasText:'AED 27.61 · 8/9 items priced'}).waitFor();
 await veg.getByRole('button',{name:'Back to grocery list'}).click();
 await count.selectOption('');
 await bar.getByText('Subtotal · 7/9 priced').waitFor();
 await veg.locator('[data-grocery="cucumber"]').check();
 await bar.getByText('Subtotal · 6/8 priced').waitFor();
 assert.equal(await bar.locator('strong').innerText(),'AED 17.57');
 console.log('LuLu exact packs, personal prices, quantities, bought items, shop isolation, confirmation, refresh and expiry passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
