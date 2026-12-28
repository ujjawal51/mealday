// Local-only mobile checkout regression. The provider response and signed-in
// kitchen are synthetic. All off-origin traffic is blocked.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {createPinPrices} from './pin-prices.mjs';
const originServer=createServer();originServer.listen(0,'127.0.0.1');await once(originServer,'listening');
const origin='http://127.0.0.1:'+originServer.address().port;
const state={profile:{name:'Test',city:'Dubai',shop:'Carrefour',people:2,days:[0],mealTypes:['dinner'],budget:150,allergies:['Eggs']},
  pantry:{},favorites:[],checked:['onion'],extraGroceries:[{id:'extra-a',name:'Egg & dairy-free bread',quantity:'2 loaves',checked:false},{id:'extra-b',name:'Old item',checked:true}],
  result:{total:55,plan:[],meals:[],items:['Rice','Onion','Tomatoes','Fresh garlic','Chicken breast','Olive oil','Salt'].map((name,i)=>({
    key:name.toLowerCase(),name,need:i?180:750,unit:'g',pack:1000,packs:1,cost:8,category:'Pantry'
  }))}};
const calls=[],errors=[];
const store={session:async key=>({userId:key,csrf:'fixture',email:key+'@example.invalid'}),userByEmail:async email=>({_id:email.split('@')[0]}),
 kitchen:async()=>({revision:1,data:{state,history:{version:1,events:[]}}}),storePriceRecords:async()=>[]};
const pinPrices=createPinPrices({key:'fixture',reserve:async()=>true,fetchImpl:async url=>{
 const platform=url.searchParams.get('platform'),query=url.searchParams.get('q');
 calls.push([platform,query]);
 if(query==='Fresh garlic')return new Response('',{status:503});
 return Response.json({status:'success',data:{platform,query,open:true,eta:'14 mins',products:query==='Salt'?[]:[
   {id:'sku-1',name:'Basmati rice',quantity:'500 g',currency:'AED',offer_price:6.58,available:true,deeplink:'https://minutes.noon.com/uae-en/now-product/sku-1/'},
   {id:'sku-2',name:'Extra long grain basmati',quantity:'1 kg',currency:'AED',offer_price:10.95,available:true}
 ]}});
}});
originServer.on('request',createApp({store,origin,pinPrices}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 for(const [width,lang,signed] of [[390,'en',true],[320,'ar',true],[320,'en',false]]){
  const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',geolocation:{latitude:25.08012,longitude:55.1403},permissions:['geolocation']});
  if(signed)await ctx.addCookies([{url:origin,name:'mealday_session',value:lang[0].repeat(43)}]);
  await ctx.addInitScript(({state,lang,signed})=>{
    localStorage.setItem('mealday.android.v1',JSON.stringify(state));
    localStorage.setItem('mealday.locale.v1',lang);
    if(signed)localStorage.setItem('mealday.cloud.v1',JSON.stringify({owner:'test',revision:1,dirty:false}));
    Object.defineProperty(navigator,'clipboard',{value:{writeText:s=>{window.copiedText=s;}},configurable:true});
  },{state,lang,signed});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const q=name=>page.locator('[data-quick="'+name+'"]');
  const storeButton=i=>page.locator('[data-store="'+i+'"]');
  const frame=async key=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+key);
    if(process.env.MEALDAY_SCREEN_DIR)await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/'+key+'-'+lang+width+'.png'});
  };
  const start=calls.length;
  await page.goto(origin+'/#shopping',{waitUntil:'networkidle'});
  if(!await page.locator('.quick-entry').count())await page.locator('[data-view=shopping]').first().click();
  await page.locator('.quick-entry').waitFor();await frame('grocery');
  await page.locator('.quick-entry').click();await q(signed?'gps':'login').waitFor();
  assert.equal(await page.locator('.qd-items article').count(),7);
  await page.evaluate(()=>document.fonts.ready);await frame('stores');
  assert.equal(await page.locator('.qd-search').last().getAttribute('href'),'https://minutes.noon.com/uae-en/search?q=Egg%20%26%20dairy-free%20bread');
  await q('copy').click();
  const copied=await page.evaluate(()=>window.copiedText);
  assert.match(copied,/Rice — 750 g/);assert.match(copied,/Egg & dairy-free bread — 2 loaves/);assert.doesNotMatch(copied,/Old item|Onion|AED|25.08/);
  for(const [i,domain] of ['minutes.noon.com','www.talabat.com','deliveroo.ae','www.careem.com'].entries()){
    await storeButton(i).click();assert.equal(new URL(await page.locator('.qd-open').getAttribute('href')).hostname,domain);
  }
  assert.equal(await q('connect').count(),0);
  assert.equal(calls.length,start);
  await storeButton(0).click();
  if(signed){
    await q('gps').click();await q('eta').waitFor();assert.equal(calls.length,start);
    await q('eta').click();await page.locator('.qd-eta').filter({hasText:lang==='ar'?/14\s+دقيقة/:'14 mins'}).waitFor();
    await q('find').first().click();await q('pick').first().waitFor();
    assert.equal(await page.locator('.qd-product input').first().inputValue(),'2');await frame('products');
    await q('pick').first().click();await page.locator('.qd-bar strong').filter({hasText:'AED 13.16'}).waitFor();
    assert.match(await page.locator('.qd-bar').innerText(),/1\/7/);
    assert.deepEqual(calls.slice(start),[['NoonMinutes',null],['NoonMinutes','Rice']]);
    await storeButton(1).click();assert.equal(await page.locator('.qd-chosen').count(),0);
    await q('find').first().click();await q('pick').first().waitFor();assert.equal(await page.locator('.qd-options a').count(),0);
    await storeButton(2).click();await q('find').nth(5).click();await page.locator('.qd-options p').waitFor();
    assert.deepEqual(calls.slice(start+2),[['TalabatMart','Rice'],['DeliverooHop','Salt']]);
    await q('find').nth(2).click();await page.waitForFunction(()=>!document.querySelector('.quick-shop').hasAttribute('aria-busy'));
    assert.ok(await page.locator('.qd-message').innerText());
    await q('reset').click();assert.equal(await q('find').count(),0);
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/55\.1403|25\.08012|Basmati rice/);
  }else{
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await q('copy').click();assert.equal(await page.locator('.qd-fallback textarea').inputValue(),copied);
  }
  await q('back').click();await page.locator('.grocery-header').waitFor();
  assert.equal(await page.locator('#shopping-store').inputValue(),'Carrefour');
  assert.equal(await page.locator('[data-grocery="onion"]').isChecked(),true);
  if(signed&&lang==='en'){
    // Exercise the approval-gated Careem UI, including cancellation, without contacting Careem.
    let carts=0;
    await page.route('**/api/quick-delivery',r=>{
      if(r.request().method()==='GET')return r.fulfill({json:{shops:[],signedIn:true,careem:true,connected:true}});
      const body=r.request().postDataJSON();
      assert.equal(body.shop,'Careem Quik');
      if(body.action==='search')return r.fulfill({json:{shop:body.shop,action:'search',validUntil:new Date(Date.now()+120000).toISOString(),
        choices:[{id:'offer',name:'Basmati fixture',price:8.5,pack:{quantity:500,unit:'g'},label:'500 g',max:20}]}});
      assert.equal(body.action,'cart');assert.equal(body.confirm,true);
      assert.deepEqual(body.items,[{id:'offer',quantity:2}]);carts++;
      return r.fulfill({json:{reviewInCareem:true}});
    });
    await page.locator('.list-tools summary').click();await page.locator('[data-action=shop-share]').click();
    await page.getByRole('button',{name:'Careem Quik',exact:true}).click();
    await q('disconnect').waitFor();await q('gps').click();await q('find').first().click();await q('pick').click();
    page.once('dialog',d=>d.dismiss());await q('cart').click();assert.equal(carts,0);
    page.once('dialog',d=>d.accept());await q('cart').click();
    await page.locator('.qd-message').filter({hasText:'No order placed'}).waitFor();
    assert.equal(carts,1);assert.equal(await q('cart').count(),0);
  }
  await ctx.close();
 }
 assert.deepEqual(errors,[]);console.log('Quick delivery mobile passed. Guest, login, English, Arabic, ETA, stock, packs, privacy, switching and copy fallback.');
}finally{await browser.close();originServer.closeAllConnections();originServer.close();}
