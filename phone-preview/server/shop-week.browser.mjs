import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';

const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const carrot={id:'425',name:'Carrots 500 g',variant:'',image:'/groceries/carrot.webp',available:true,cents:550,url:'https://www.qualityfood.ae/products/carrots'};
let first=true,price=5593,lookups=0;
server.on('request',createApp({origin,store:{},qualityFood:async q=>{
  if (/^ingredient \d+$/.test(q)) {
    lookups++;
    const i=Number(q.slice('ingredient '.length));
    return {options:i>=22?[]:[{...carrot,id:String(100+i),name:'Product '+i,kind:'plant',packAmounts:{g:1},cents:i===0?price:2000}]};
  }
  if(q==='milk'&&first){first=false;throw Error('store busy');}
  const options={carrots:[carrot],milk:[],miso:[],oat:[{...carrot,id:'120',name:'Whole milk 1 kg'}],paste:[{...carrot,id:'908',name:'Miso paste 500 g'}]};
  return {options:options[q]||[]};
}}));
const state={profile:{name:'Test',shop:'QualityFood',city:'Dubai',days:[0],people:1},pantry:{},favorites:[],checked:['eggs'],extraGroceries:[{name:'Miso',quantity:'1 jar',id:'1'}],result:{total:20,meals:[],plan:[],items:['Carrots','Eggs','Milk'].map(name=>({name,key:name.toLowerCase(),packs:1,need:750,unit:'g',pack:1000,cost:10,category:'Groceries'}))}};
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
  const page=await browser.newPage({viewport:{width:360,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),state);
  await page.goto(origin);await page.locator('.nav [data-view="shopping"]').click();
  await page.locator('.grocery-bar').getByText('AED 11.00').waitFor();
  const carrots=page.locator('.basket-row').filter({hasText:'Carrots'});
  assert.equal(await carrots.locator('img').getAttribute('src'),'/groceries/carrot.webp');
  assert.equal(await carrots.locator('.price').innerText(),'AED 11.00');
  assert.equal(await carrots.locator('.basket-buy-quantity').innerText(),'2 × Carrots 500 g');
  await page.getByRole('button',{name:'QualityFood · Review 2 remaining items'}).click();
  const card=name=>page.locator('.sw-card').filter({has:page.getByRole('heading',{name,exact:true})});
  await page.getByRole('heading',{name:'Still needed · 2'}).waitFor();
  await card('Milk').getByText('Try again').click();await card('Milk').getByText('No available match').waitFor();
  await card('Carrots').getByRole('button',{name:'One more pack of Carrots'}).click();
  await page.locator('.sw-cart[href*="/cart/"]').waitFor();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/425:3/);
  assert.equal(await card('Eggs').count(),0);
  await card('Miso').getByText('Search alternatives').click();
  await page.getByLabel('Search QualityFood').fill('paste');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  await page.locator('.sw-cart[href*="/cart/"]').waitFor();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/425:3,908:1/);
  assert.match(await page.locator('.sw-total').innerText(),/22.00/);
  await card('Carrots').getByRole('button',{name:'Remove Carrots from basket'}).click();
  await page.locator('.sw-cart[href*="/cart/"]').waitFor();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/cart\/908:1/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Back to grocery list'}).click();
  await page.getByRole('heading',{name:'Grocery list'}).waitFor();
  // Changes survive revisiting the list. A partial cart stays open for resolution.
  await page.route('https://www.qualityfood.ae/cart/**',route=>route.fulfill({contentType:'text/html',body:'<h1>Retailer cart</h1>'}));
  await page.locator('.list-tools summary').click();await page.getByRole('button',{name:'Review QualityFood products'}).click();
  await page.getByRole('link',{name:'Open partial QualityFood cart'}).waitFor();
  await page.locator('.sw-cart[href*="/cart/"]').waitFor();
  assert.match(await page.locator('.sw-cart').getAttribute('href'),/cart\/908:1/);
  await page.getByRole('region',{name:'Still needed'}).getByRole('button',{name:'Milk'}).click();
  await page.getByLabel('Search QualityFood').fill('oat');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  await page.getByRole('region',{name:'Still needed'}).getByRole('button',{name:'Carrots'}).click();
  await page.getByRole('button',{name:'Select',exact:true}).click();
  await page.getByRole('link',{name:'Open QualityFood cart · 3'}).waitFor();
  await page.getByRole('button',{name:'Back to grocery list'}).click();
  await page.getByRole('button',{name:'Shop with QualityFood'}).click();
  await page.waitForURL('https://www.qualityfood.ae/cart/**');
  assert.match(page.url(),/425:2,120:1,908:1/);
  // The same priced packs must drive the plan, grocery list, review and retailer link.
  const budgetPage=await browser.newPage({viewport:{width:320,height:750}});
  const ingredients=Array.from({length:30},(_,i)=>({name:'Ingredient '+i,key:'item-'+i,packs:1,need:1,unit:'g',pack:1,cost:1}));
  await budgetPage.addInitScript(items=>localStorage.setItem('mealday.android.v1',JSON.stringify({
    profile:{shop:'QualityFood',budget:425,days:[0],people:2},pantry:{},favorites:[],checked:[],
    result:{total:334,meals:[],plan:[],items}
  })),ingredients);
  await budgetPage.goto(origin);
  const quote=budgetPage.locator('[data-store-quote]');
  await quote.getByText('AED 475.93',{exact:true}).waitFor();
  assert.doesNotMatch(await quote.innerText(),/included|over budget|weekly budget/i);
  assert.equal(await quote.locator(".budget-stats strong").last().innerText(),"—");
  assert.equal(await quote.locator("progress").count(),0);
  await budgetPage.locator('.nav [data-view=shopping]').click();
  assert.equal(await quote.count(),0);
  await budgetPage.locator('.list-tools summary').click();
  await budgetPage.getByRole('button',{name:'Review QualityFood products'}).click();
  const footer=budgetPage.locator('.sw-total');
  await footer.getByText('AED 475.93',{exact:true}).waitFor();
  assert.equal(lookups,30);
  assert.match(await footer.innerText(),/AED 50.93 over grocery budget/);
  await budgetPage.getByRole('button',{name:'One more pack of Ingredient 0',exact:true}).click();
  await footer.getByText('AED 531.86',{exact:true}).waitFor();
  assert.match(await budgetPage.locator('.sw-cart').getAttribute('href'),/100:2,/);
  await budgetPage.getByRole('button',{name:'Back to grocery list'}).click();
  assert.equal(await quote.count(),0);
  await budgetPage.getByLabel('Bought Ingredient 1',{exact:true}).check();
  await budgetPage.getByRole('button',{name:'Back to my week'}).click();
  await quote.getByText('AED 511.86',{exact:true}).waitFor();
  assert.equal(await budgetPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  price=5693;
  await budgetPage.evaluate(()=>{const now=Date.now();Date.now=()=>now+360000;window.dispatchEvent(new Event('focus'));});
  await quote.getByText('AED 513.86',{exact:true}).waitFor();
  await budgetPage.close();
  // All checkout entry points must send the same unbought packs, never an order.
  for (const mode of ['default','saved','share','budget','offline','arabic','retry']) {
    const preferred=mode==='saved'||mode==='share'?'Carrefour':'Any supermarket';
    const p=await browser.newPage({viewport:{width:320,height:740}});
    p.setDefaultTimeout(6500);
    p.on('pageerror',e=>errors.push(e.message));
    const kitchen={...state,profile:{...state.profile,shop:preferred,budget:mode==='budget'?5:20},extraGroceries:[],
      result:{...state.result,items:state.result.items.slice(0,2)}};
    await p.addInitScript(({kitchen,mode})=>{
      localStorage.setItem('mealday.android.v1',JSON.stringify(kitchen));
      if(mode==='arabic')localStorage.setItem('mealday.locale.v1','ar');
    },{kitchen,mode});
    let quotes=0,offline=mode==='offline';
    const opened=[];
    await p.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){
        if(route.request().isNavigationRequest())opened.push(u.href);
        return route.fulfill({contentType:'text/html',body:'<h1>Test cart</h1>'});
      }
      if(u.pathname==='/api/shop-week/quote'){
        quotes++;
        if(offline||(mode==='retry'&&quotes===1))return route.fulfill({status:503,json:{error:'Test outage'}});
      }
      return route.continue();
    });
    await p.goto(origin);
    await p.locator('.nav [data-view=shopping]').click();
    const bar=p.locator('.grocery-bar');
    const checkout=p.locator('.grocery-shop-week');
    await bar.waitFor();
    if(preferred==='Carrefour'){
      await p.getByRole('button',{name:'Shop with QualityFood',exact:true}).waitFor();
      assert.equal(quotes,0);
      assert.equal(await p.locator('#shopping-store').inputValue(),preferred);
    }else{
      await bar.getByText(offline||mode==='retry'?'—':'AED 11.00',{exact:true}).waitFor();
      assert.match(await bar.innerText(),/QualityFood/);
      if(mode==='retry')await bar.getByText(/Prices unavailable/).waitFor();
      if(offline){
        await bar.getByText(/Prices unavailable/).waitFor();
        offline=false;
        await p.locator('[data-action=refresh-market]').click();
        await bar.getByText('AED 11.00',{exact:true}).waitFor();
      }
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.MEALDAY_SCREEN_DIR)await p.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/quality-'+mode+'.png'});
    if(mode==='share'){
      await p.locator('.list-tools summary').click();
      await p.locator('[data-action=shop-share]').click();
      assert.equal(await p.locator('[data-action=retailer],.retailer-grid,.retailer-actions a').count(),0);
      await p.getByRole('button',{name:'Shop with QualityFood',exact:true}).click();
    }else await checkout.click();
    if(mode==='budget'){
      await p.getByText('AED 6.00 over grocery budget').waitFor();
    }
    await p.waitForURL('https://www.qualityfood.ae/cart/**');
    if(mode==='retry')assert.equal(quotes,2);
    assert.deepEqual(opened,['https://www.qualityfood.ae/cart/425:2?storefront=true']);
    await p.close();
  }
  // The screenshot's 24 ingredient names, with representative quantities where
  // not visible. This fixture tests navigation, not live merchant coverage.
  const names=['Cooked fava beans','Ready-made regag bread','Ground cumin','Fine salt','Lemon','Cucumber',
    'Tomatoes','Onion','Olive oil','Dried lime (loomi)','Red lentils','Carrots','Chickpeas (drained weight)',
    'Coarse cracked wheat (jareesh)','Emirati bzar spice blend','Green chilli','Spinach','Peeled pumpkin',
    'Wheat flour','Canned white beans (drained weight)','Basmati rice','Bell pepper','Potatoes','Courgette (zucchini)'];
  for(const count of [24,16]){
    const p=await browser.newPage({viewport:{width:360,height:780}});
    p.setDefaultTimeout(9000);
    p.on('pageerror',e=>errors.push(e.message));
    const items=names.map((name,i)=>({...ingredients[i],name,need:i===0?1320:i===1?14:100,unit:i===1?'pieces':i===8?'ml':'g'}));
    const kitchen={...state,checked:[],extraGroceries:[],profile:{...state.profile,shop:'LuLu',allergies:['Mustard']},result:{...state.result,items}};
    await p.addInitScript(data=>localStorage.setItem('mealday.android.v1',JSON.stringify(data)),kitchen);
    const opened=[];
    await p.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin){
        if(req.isNavigationRequest())opened.push(url.href);
        return route.fulfill({contentType:'text/html',body:'<h1>Cart</h1>'});
      }
      if(url.pathname!=='/api/shop-week/quote')return route.continue();
      const body=req.postDataJSON();
      assert.deepEqual(body.lines.map(row=>row.name),names);
      const {quoteWeek}=await import('./shop-week-quote.mjs');
      const json=await quoteWeek(body,async query=>{
        const i=names.findIndex(n=>n.toLowerCase()===query);
        return {options:i>=count?[]:[{...carrot,id:String(i+500),name:names[i],kind:'plant',packAmounts:{g:500,ml:500,each:5}}]};
      });
      return route.fulfill({json});
    });
    await p.goto(origin+'/#shopping');
    const shop=p.locator('[data-action=order-week]');
    await shop.click();
    if(count===16){
      await p.getByText(/16 of 24 covered/).waitFor();
      if(process.env.MEALDAY_SCREEN_DIR)await p.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/transfer.png'});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.locator('#dialog [data-action=close]').click();
      assert.equal(new URL(p.url()).hash,'#shopping');
      await shop.click();
      await p.getByText(/16 of 24 covered/).waitFor();
    }
    assert.equal(await p.locator('.sw-card').count(),0);
    await p.waitForURL('https://www.qualityfood.ae/cart/**');
    assert.deepEqual(opened,['https://www.qualityfood.ae/cart/'+items.slice(0,count).map((_,i)=>(500+i)+':'+(i<2?3:1)).join(',')+'?storefront=true']);
    await p.goBack();
    await shop.waitFor();
    assert.equal(new URL(p.url()).hash,'#shopping');
    assert.equal(await p.locator('#dialog[open]').count(),0);
    await p.close();
  }
  assert.deepEqual(errors,[]);console.log('Weekly product review, retry, alternatives and bulk cart passed');
}finally{await browser.close();server.close();}
