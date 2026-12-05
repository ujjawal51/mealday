import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';

const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const carrot={id:'425',name:'Carrots 500 g',variant:'',image:'',available:true,cents:550,url:'https://www.qualityfood.ae/products/carrots'};
let first=true;
server.on('request',createApp({origin,store:{},qualityFood:async q=>{
  if(q==='milk'&&first){first=false;throw Error('store busy');}
  const options={carrots:[carrot],milk:[],miso:[],oat:[{...carrot,id:'120',name:'Oat milk 1 L'}],paste:[{...carrot,id:'908',name:'Miso paste 500 g'}]};
  return {options:options[q]||[]};
}}));
const state={profile:{name:'Test',shop:'LuLu',city:'Dubai',days:[0],people:1},pantry:{},favorites:[],checked:['eggs'],extraGroceries:[{name:'Miso',quantity:'1 jar',id:'1'}],result:{total:20,meals:[],plan:[],items:['Carrots','Eggs','Milk'].map(name=>({name,key:name.toLowerCase(),packs:1,need:750,unit:'g',pack:1000,cost:10,category:'Groceries'}))}};
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
  const page=await browser.newPage({viewport:{width:360,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),state);
  await page.goto(origin);await page.locator('.nav [data-view="shopping"]').click();
  await page.getByRole('button',{name:'Shop ingredients'}).click();
  const card=name=>page.locator('.sw-card').filter({has:page.getByRole('heading',{name,exact:true})});
  await page.getByRole('heading',{name:'Still needed · 2'}).waitFor();
  await card('Carrots').getByRole('button',{name:'One more pack of Carrots'}).click();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/425:3/);
  assert.equal(await card('Eggs').count(),0);
  await card('Milk').getByText('Try again').click();await card('Milk').getByText('No available match').waitFor();
  await card('Miso').getByText('Search alternatives').click();
  await page.getByLabel('Search QualityFood').fill('paste');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/425:3,908:1/);
  assert.match(await page.locator('.sw-total').innerText(),/22.00/);
  await card('Carrots').getByRole('button',{name:'Remove Carrots from basket'}).click();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/cart\/908:1/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Back to grocery list'}).click();
  await page.getByRole('heading',{name:'Grocery list'}).waitFor();
  // Changes survive revisiting the list. A partial cart stays open for resolution.
  await page.route('https://www.qualityfood.ae/cart/**',route=>route.fulfill({contentType:'text/html',body:'<h1>Retailer cart</h1>'}));
  await page.getByRole('button',{name:'Order matched items at QualityFood'}).click();
  await page.getByRole('link',{name:'Continue with 1 of 3'}).waitFor();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/cart\/908:1/);
  await page.getByRole('region',{name:'Still needed'}).getByRole('button',{name:'Milk'}).click();
  await page.getByLabel('Search QualityFood').fill('oat');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  await page.getByRole('region',{name:'Still needed'}).getByRole('button',{name:'Carrots'}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  await page.getByRole('link',{name:'Open QualityFood cart · 3'}).waitFor();
  await page.getByRole('button',{name:'Back to grocery list'}).click();
  await page.getByRole('button',{name:'Order matched items at QualityFood'}).click();
  await page.waitForURL('https://www.qualityfood.ae/cart/**');
  assert.match(page.url(),/425:2,120:1,908:1/);
  // The same priced packs must drive the plan, grocery list, review and retailer link.
  const budgetPage=await browser.newPage({viewport:{width:320,height:750}});
  const ingredients=Array.from({length:30},(_,i)=>({name:'Ingredient '+i,key:'item-'+i,packs:1,need:1,unit:'g',pack:1,cost:1}));
  await budgetPage.addInitScript(items=>localStorage.setItem('mealday.android.v1',JSON.stringify({
    profile:{shop:'LuLu',budget:425,days:[0],people:2},pantry:{},favorites:[],checked:[],
    result:{total:334,meals:[],plan:[],items}
  })),ingredients);
  let price=5593, lookups=0;
  await budgetPage.route('**/api/shop-week/products?*',route=>{
    const i=Number(new URL(route.request().url()).searchParams.get('q').split(' ')[1]);
    lookups++;
    return route.fulfill({json:{options:i>=22?[]:[{...carrot,id:String(100+i),name:'Product '+i,kind:'plant',packAmounts:{g:1},cents:i===0?price:2000}]}});
  });
  await budgetPage.goto(origin);
  const quote=budgetPage.locator('[data-store-quote]');
  await quote.getByText('AED 475.93',{exact:true}).waitFor();
  assert.match(await quote.innerText(),/22 of 30 included · 8 excluded/);
  assert.match(await quote.innerText(),/AED 50.93 over budget/);
  await budgetPage.locator('.nav [data-view=shopping]').click();
  await quote.getByText('AED 475.93',{exact:true}).waitFor();
  await budgetPage.getByRole('button',{name:'Shop ingredients',exact:true}).click();
  const footer=budgetPage.locator('.sw-total');
  await footer.getByText('AED 475.93',{exact:true}).waitFor();
  assert.equal(lookups,30);
  assert.match(await footer.innerText(),/AED 50.93 over budget/);
  await budgetPage.getByRole('button',{name:'One more pack of Ingredient 0',exact:true}).click();
  await footer.getByText('AED 531.86',{exact:true}).waitFor();
  assert.match(await budgetPage.locator('.sw-cart').getAttribute('href'),/100:2,/);
  await budgetPage.getByRole('button',{name:'Back to grocery list'}).click();
  await quote.getByText('AED 531.86',{exact:true}).waitFor();
  await budgetPage.getByLabel('Bought Ingredient 1',{exact:true}).check();
  await quote.getByText('AED 511.86',{exact:true}).waitFor();
  assert.match(await quote.innerText(),/21 of 29 included/);
  await budgetPage.getByRole('button',{name:'Back to my week'}).click();
  await quote.getByText('AED 511.86',{exact:true}).waitFor();
  assert.equal(await budgetPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  price=5693;
  await budgetPage.evaluate(()=>{const now=Date.now();Date.now=()=>now+360000;window.dispatchEvent(new Event('focus'));});
  await quote.getByText('AED 513.86',{exact:true}).waitFor();
  await budgetPage.close();
  assert.deepEqual(errors,[]);console.log('Weekly product review, retry, alternatives and bulk cart passed');
}finally{await browser.close();server.close();}
