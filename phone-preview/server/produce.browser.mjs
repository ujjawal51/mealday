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
 const pack_size=query==='Carrots'?'500 g':'1 kg',price=query==='Carrots'?2.85:5.65;
 return Response.json({ok:true,meta:{mode:'live',fetched_at:new Date().toISOString()},data:{country:'ae',currency:'AED',results:[
  {product_id:query,name:query+' '+pack_size,price,currency:'AED',url:'https://gcc.luluhypermarket.com/en-ae/fixture',pack_size,in_stock:true,stock:5}]}});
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
 await page.goto(origin);await page.waitForSelector('body[data-view="week"]');
 await page.locator('[data-action="go-shopping"]').click();
 const total=async amount=>page.locator('.grocery-bar strong').filter({hasText:'AED '+amount}).waitFor();
 await total('8.50');assert.equal(calls,2);
 assert.equal(await page.locator('.lulu-primary-price').count(),2);
 await page.locator('[data-action="edit-pack"][data-id="carrot"]').click();
 await page.locator('#pack-editor input[name="price"]').fill('3.11');
 await page.locator('#pack-editor input[name="pack"]').fill('250');
 await page.locator('#pack-editor button[type="submit"]').click();
 await total('11.87');
 assert.equal(await page.locator('.basket-buy-quantity').first().innerText(),'2 × 250 g');
 assert.equal(await page.locator('[data-grocery="carrot"]').isChecked(),false);
 await page.locator('[data-grocery="carrot"]').check();await total('5.65');
 await page.locator('[data-grocery="carrot"]').uncheck();await total('11.87');
 await page.selectOption('#shopping-store','Nesto');await total('8.00');
 assert.equal(await page.locator('[data-source="Your price"]').count(),0);
 const guest=await browser.newPage({viewport:{width:320,height:680}});
 guest.setDefaultTimeout(6500);
 await guest.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),state);
 await guest.goto(origin+'/?shop=LuLu&pack=carrot,g,500,2.85&pack=onion,g,1000,5.65#shopping');
 await guest.locator('[data-action="review-packs"]').click();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 8.00');
 await guest.locator('[data-action="confirm-packs"]').click();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 8.50');
 await guest.getByRole('button',{name:'Shop at LuLu'}).click();
 await guest.locator('.sw-total strong').filter({hasText:'AED 8.50'}).waitFor();
 await guest.getByRole('button',{name:'Back to grocery list'}).click();
 await guest.reload();await guest.locator('[data-source="Your price"]').first().waitFor();
 assert.equal(await guest.locator('.grocery-bar strong').textContent(),'AED 8.50');
 assert.equal(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await guest.evaluate(()=>{const real=Date.now;Date.now=()=>real()+86401000;window.dispatchEvent(new Event('focus'));});
 await guest.locator('.grocery-bar strong').filter({hasText:'AED 8.00'}).waitFor();
 assert.equal(calls,2);
 console.log('LuLu exact packs, personal prices, quantities, bought items, shop isolation, confirmation, refresh and expiry passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
