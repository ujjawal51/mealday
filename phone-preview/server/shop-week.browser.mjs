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
  assert.deepEqual(errors,[]);console.log('Weekly product review, retry, alternatives and bulk cart passed');
}finally{await browser.close();server.close();}
