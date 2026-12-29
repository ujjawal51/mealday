// Local-only mobile checkout regression. The provider response and signed-in
// kitchen are synthetic. All off-origin traffic is blocked.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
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
originServer.on('request',createApp({store,origin,qualityFood:async()=>({options:[]})}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 for(const [width,lang,signed] of [[390,'en',true],[320,'ar',true],[320,'en',false]]){
  const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
  if(signed)await ctx.addCookies([{url:origin,name:'mealday_session',value:lang[0].repeat(43)}]);
  await ctx.addInitScript(({state,lang,signed})=>{
    localStorage.setItem('mealday.android.v1',JSON.stringify(state));
    localStorage.setItem('mealday.locale.v1',lang);
    if(signed)localStorage.setItem('mealday.cloud.v1',JSON.stringify({owner:'test',revision:1,dirty:false}));
    Object.defineProperty(navigator,'clipboard',{value:{writeText:s=>{window.copiedText=s;}},configurable:true});
  },{state,lang,signed});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  page.on('request',r=>{if(/quick-delivery|careem-callback/.test(new URL(r.url()).pathname))calls.push(r.url());});
  const check=async(key)=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+key);
    assert.equal(await page.locator('.quick-entry,.quick-shop,.retailer-grid,[data-action=retailer],[data-action=quick-delivery]').count(),0);
    assert.doesNotMatch(await page.locator('#screen').innerText(),/Quick delivery|noon Minutes|talabat|Deliveroo|Careem|InstaShop|توصيل سريع/i);
    const action=page.locator('[data-action=order-week]');
    assert.equal(await action.count(),1);
    assert.equal(await action.innerText(),lang==='ar'?'تسوّق مع QualityFood':'Shop with QualityFood');
    assert.ok(await action.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.MEALDAY_SCREEN_DIR)await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/'+key+'-'+lang+width+'.png'});
  };
  await page.goto(origin+'/#quick-delivery/careem',{waitUntil:'networkidle'});
  assert.equal(new URL(page.url()).hash,'#shopping');
  await page.locator('.grocery-bar').waitFor();
  assert.equal(await page.locator('#shopping-store').inputValue(),'Carrefour');
  await check('grocery');
  await page.locator('.list-tools summary').click();await page.locator('[data-action=shop-share]').click();
  await check('share');
  await page.locator('[data-action=go-shopping]').click();
  await page.locator('[data-action=go-week]').click();
  await check('week');
  await page.locator('[data-action=order-week]').click();
  const transfer=page.locator('[data-transfer]');
  await transfer.getByRole('button',{name:lang==='ar'?'نسخ القائمة المتبقية':'Copy remaining list'}).click();
  const copied=await page.evaluate(()=>window.copiedText);
  assert.equal(copied.split('\n').length,7);
  assert.doesNotMatch(copied,/Old item|Onion/);
  await transfer.getByRole('button',{name:lang==='ar'?'مراجعة المنتجات':'Review products'}).click();
  await page.locator('.sw-summary h2').waitFor();
  assert.match(await page.locator('.sw-header').textContent(),/QualityFood/);
  assert.equal(await page.locator('.sw-card').count(),7);
  assert.doesNotMatch(await page.locator('.sw-grid').innerText(),/Old item|Onion/);
  await page.locator('.sw-back').click();
  await page.locator('.grocery-bar').waitFor();
  assert.equal(await page.locator('#shopping-store').inputValue(),'Carrefour');
  await page.goto(origin+'/#shop-week');await page.reload();
  await page.locator('.sw-header').waitFor();
  assert.match(await page.locator('.sw-header').textContent(),/QualityFood/);
  await ctx.close();
 }
 assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
 console.log('QualityFood-only checkout passed for guest and signed-in users, English and Arabic, old links, list, week and sharing.');
}finally{await browser.close();originServer.closeAllConnections();originServer.close();}
