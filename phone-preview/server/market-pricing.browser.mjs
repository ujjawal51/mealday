// Exercise the mobile price selector, optional receipt and LuLu handoff offline.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {createBranchPricing} from './branch-prices.mjs';
import {normalizeLuluProduct} from './lulu-prices.mjs';

const state={profile:{name:'Test',shop:'Carrefour',city:'Abu Dhabi',budget:80,people:2,days:[0],mealTypes:['dinner']},
 pantry:{},favorites:[],checked:[],result:{plan:[],meals:[],total:14,items:[
  {key:'rice',name:'Basmati rice',unit:'g',need:950,pack:1000,packs:1,cost:14,category:'Pantry'}]}};
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const now=Date.now();
const branchPrices=createBranchPricing({load:async({shop,branchId})=>({data:[{emirate:'Abu Dhabi',entityId:shop==='Carrefour'?'9':'10',
 storeName:shop==='Carrefour'?'Carrefour hypermarket':'LuLu hypermarket',isOnlineStore:false,branchId,
 productId:'190',productName:'Example Basmati Rice 1kg',price:10.30,quantity:1,actualUnit:'kg',standardizedPrice:10.3,standardizedUnit:'KG',subCategoryId:'1'}]})});
let calls=0;
const luluPrices={status:()=>({configured:true}),search:async()=>{
 calls++;return {checkedAt:new Date().toISOString(),products:[normalizeLuluProduct({
  name:'Basmati Rice 1 kg',price:8.25,pack_size:'1 kg',currency:'AED',in_stock:true,product_id:'193',
  url:'https://gcc.luluhypermarket.com/en-ae/p/193-ea/'})]};
}};
server.on('request',createApp({origin,store:{storePriceRecords:async()=>[]},branchPrices,luluPrices,marketGuides:async()=>[{time:now}]}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'});
 page.setDefaultTimeout(7000);
 await page.addInitScript(state=>{
  localStorage.setItem('mealday.android.v1',JSON.stringify(state));
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}});
 },state);
 await page.goto(origin+'/#shopping');
 const total=value=>page.locator('.grocery-bar strong').filter({hasText:'AED '+value}).waitFor();
 const week=value=>page.locator('.overview-cost').filter({hasText:'AED '+value}).waitFor();
 const click=action=>page.locator('[data-action="'+action+'"]').first().click();
 await total('10.30');
 assert.equal(await page.locator('#market-branch').inputValue(),'35');
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await page.locator('.list-tools summary').click();await click('compare-checkout');
 const form=page.locator('#checkout-comparison');
 await form.locator('[name=subtotal]').fill('11.10');await form.locator('[name=fees]').fill('4.20');
 await form.locator('[name=saveTotal]').check();await form.locator('[type=submit]').click();
 assert.match(await form.locator('output').innerText(),/15.30.*Saved to My Week/);
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
 await click('go-week');await week('15.30');
 await click('go-shopping');
 const other=await page.locator('#market-branch option:not([value="35"])').first().getAttribute('value');
 await page.selectOption('#market-branch',other);await total('10.30');
 await click('go-week');await week('10.30');
 await click('go-shopping');await page.selectOption('#shopping-store','LuLu');await total('8.25');
 await click('go-week');await week('8.25');
 await click('go-shopping');await page.locator('.list-tools summary').click();await click('price-review');
 await page.locator('.sw-lulu-selection a').first().waitFor();
 await page.locator('.copy-market').click();
 assert.match(await page.evaluate(()=>window.copied),/1 × 1 kg.*8.25.*\n.*193-ea/);
 await page.locator('.sw-back').click();
 await page.selectOption('#market-branch','504');await total('10.30');
 assert.equal(await page.locator('.lulu-primary-price').count(),0);
 assert.equal(calls,1);
 console.log('Mobile branch, receipt scope, LuLu matching, pack links, store and online price isolation passed.');
}finally{await browser.close();server.close();}
