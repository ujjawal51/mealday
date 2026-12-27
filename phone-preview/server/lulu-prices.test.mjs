import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createLuluPrices,plainPack,normalizeLuluProduct,luluPackQuote} from './lulu-prices.mjs';
import {createApp} from './app.mjs';
const now=()=>Date.parse('2026-11-23T06:00:00Z');
const row=(extra={})=>({product_id:'carrot-500',sku:'123',name:'Carrots 500 g',price:3.48,currency:'AED',pack_size:'500 g',in_stock:true,stock:5,url:'https://gcc.luluhypermarket.com/en-ae/carrots/p/123/',...extra});
const envelope=(rows=[row()])=>({ok:true,meta:{mode:'live',fetched_at:new Date(now()).toISOString()},data:{country:'ae',currency:'AED',results:rows}});
test('LuLu packs use exact units and whole-pack cents; ambiguous, drained and incompatible quantities fail closed',()=>{
 assert.deepEqual(plainPack('1.5 kg'),{quantity:1500,unit:'g'});assert.deepEqual(plainPack('2 Litres'),{quantity:2000,unit:'ml'});
 for(const label of ['500 g + free','6 x 200 g','1 bunch','approximately 500 g'])assert.equal(plainPack(label),null);
 const p=normalizeLuluProduct(row());assert.deepEqual(luluPackQuote(p,480,'g'),{packs:1,subtotal:3.48});
 assert.deepEqual(luluPackQuote(p,750,'g'),{packs:2,subtotal:6.96});
 assert.equal(luluPackQuote(p,1,'ml'),null);assert.equal(luluPackQuote({...p,inStock:false},480,'g'),null);
 assert.equal(luluPackQuote({...p,maxOrderQuantity:1},750,'g'),null);
 assert.equal(luluPackQuote({...p,stock:1},750,'g'),null);
 for(const extra of [{currency:'SAR'},{price:0},{url:'https://evil.example/'},{product_id:'../secret'},{hidden_in_country:true}])assert.equal(normalizeLuluProduct(row(extra)),null);
});
test('Reef key stays in fixed server request; safe normalized results preserve provider time and cache duplicates',async()=>{
 let calls=0,credits=0;const service=createLuluPrices({key:'PRIVATE_TEST_KEY',now,reserve:async cost=>{credits+=cost;return true;},fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,'https://api.reefapi.com/luluhypermarket/v1/search');assert.equal(init.headers['x-api-key'],'PRIVATE_TEST_KEY');assert.equal(init.redirect,'error');assert.equal(JSON.parse(init.body).country,'ae');
  return Response.json(envelope([row({secret:'DO_NOT_RETURN'})]));
 }});
 const [a,b]=await Promise.all([service.search({query:'carrots'}),service.search({query:'carrots'})]);
 assert.equal(calls,1);assert.equal(credits,2);assert.equal(a.locationVerified,false);assert.equal(a.checkoutVerified,false);
 assert(!JSON.stringify(a).includes('PRIVATE_TEST_KEY'));assert(!JSON.stringify(a).includes('DO_NOT_RETURN'));
 assert.equal((await service.search({query:'carrots'})).cached,true);assert.equal(calls,1);assert.equal(a.checkedAt,b.checkedAt);
});
test('Missing credentials, malformed data, stale times, provider auth failures and quota never become prices',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return Response.json(envelope());};
 await assert.rejects(createLuluPrices({fetchImpl}).search({query:'carrots'}),/not configured/);assert.equal(calls,0);
 await assert.rejects(createLuluPrices({key:'x',now,reserve:async()=>false,fetchImpl}).search({query:'carrots'}),/limit/);assert.equal(calls,0);
 for(const edit of [v=>v.data.country='sa',v=>v.data.currency='SAR',v=>v.meta.mode='sample',v=>v.meta.fetched_at='2020-01-01',v=>v.data.results=null]){
  const value=envelope();edit(value);await assert.rejects(createLuluPrices({key:'x',now,reserve:async()=>true,fetchImpl:async()=>Response.json(value)}).search({query:'carrots'}));
 }
 const bad=createLuluPrices({key:'x',now,reserve:async()=>true,fetchImpl:async()=>new Response('private upstream details',{status:401})});
 await assert.rejects(bad.search({query:'carrots'}),/credentials or credits/);await assert.rejects(bad.search({query:'milk'}),/temporarily unavailable/);
});
test('Selected product is re-fetched by exact provider ID, with quantity and stock guards',async()=>{
 const service=createLuluPrices({key:'x',now,reserve:async()=>true,fetchImpl:async(url,init)=>{
  assert(url.endsWith('/product'));assert.equal(JSON.parse(init.body).product_id,'carrot-500');
  return Response.json({ok:true,meta:{mode:'live',fetched_at:new Date(now()).toISOString()},data:{country:'ae',currency:'AED',product:row()}});
 }});
 const value=await service.product({productId:'carrot-500',need:480,unit:'g'});assert.deepEqual(value.quote,{packs:1,subtotal:3.48});
 assert.equal((await service.product({productId:'carrot-500',need:480,unit:'ml'})).quote,null);
 await assert.rejects(service.product({productId:'https://evil.example',need:480,unit:'g'}),/valid LuLu/);
});
test('Price requests require signed-in session, same-origin JSON and CSRF; status never exposes credentials',async t=>{
 let count=0;const session={userId:'one',email:'test@example.com',csrf:'csrf',authVersion:0};
 const store={session:async()=>session,userByEmail:async()=>({_id:'one',authVersion:0})};
 const luluPrices={status:()=>({configured:true}),search:async()=>{count++;return {products:[]};}};
 const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;server.on('request',createApp({store,origin,luluPrices}));t.after(()=>new Promise(r=>server.close(r)));
 const call=(extra={})=>fetch(origin+'/api/lulu/search',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'mealday_session='+'a'.repeat(43),'X-CSRF-Token':'csrf',...extra},body:JSON.stringify({query:'carrots'})});
 assert.equal((await call({Cookie:''})).status,401);assert.equal((await call({'X-CSRF-Token':'wrong'})).status,403);assert.equal((await call({Origin:'https://evil.example'})).status,403);assert.equal((await call({'Sec-Fetch-Site':'cross-site'})).status,403);assert.equal(count,0);
 assert.deepEqual(await (await fetch(origin+'/api/lulu/status')).json(),{configured:true});assert.equal(count,0);
 assert.equal((await call()).status,200);assert.equal(count,1);
});

test('Auto-pricing accepts only an unambiguous exact LuLu produce pack, never a variant or another store',async()=>{
 const {producePrices}=await import('./lulu-prices.mjs');
 const request={shop:'LuLu',items:[{key:'carrot',pack:500,unit:'g',need:501}]};
 const supplier=rows=>createLuluPrices({key:'test',now,reserve:async()=>true,fetchImpl:async()=>Response.json(envelope(rows))});
 const matched=await producePrices(request,supplier([row({price:2.85}),row({name:'Carrot juice'})]));
 assert.deepEqual(matched.items[0].quote,{packs:2,subtotal:5.7});
 assert.equal(matched.items[0].checkoutVerified,false);
 for(const candidates of [[row(),row({product_id:'other'})],[row({pack_size:'1 kg'})],[row({in_stock:false})],[row({stock:1})],[row({name:'Organic baby carrots 500 g'})]]){
  assert.equal((await producePrices(request,supplier(candidates))).items.length,0);
 }
 await assert.rejects(producePrices({...request,shop:'Spinneys'},supplier([row()])),{status:400});
 await assert.rejects(producePrices({...request,items:[{...request.items[0],pack:250}]},supplier([row()])),{status:400});
});
test('Only matching UAE LuLu offers can fill a missing produce price from AZ Labs',async()=>{
 const {producePrices}=await import('./lulu-prices.mjs');
 const {createSupermarketComparison}=await import('./supermarket-comparison.mjs');
 const offers=['ae_spinneys','ae_lulu'].map(store=>({store,price:store==='ae_lulu'?5.65:4,stockState:'in_stock',fetchedAt:new Date(now()).toISOString(),url:store==='ae_lulu'?'https://gcc.luluhypermarket.com/en-ae/fixture':'https://www.spinneys.com/fixture'}));
 const comparison=createSupermarketComparison({key:'fixture',now,reserve:async()=>true,fetchImpl:async()=>Response.json({country:'AE',currency:'AED',matches:[{name:'Onion 1 kg',size:'1 kg',offers}]})});
 const req={shop:'LuLu',items:[{key:'onion',pack:1000,need:300,unit:'g'}]};
 const {items}=await producePrices(req,null,comparison);
 assert.equal(items[0].source,'AZ Labs');
 assert.equal(items[0].quote.subtotal,5.65);
});

test('Guest catalogue uses only fixed UAE SKUs and caches products separately from shopper totals',async()=>{
 const calls=[];
 const luluPrices=createLuluPrices({key:'fixture',reserve:async()=>true,fetchImpl:async(_,init)=>{
  const {query}=JSON.parse(init.body);calls.push(query);
  const carrot=query==='Carrots';
  const item=row({sku:carrot?'303991':'18652',name:carrot?'Carrots 500 g':'Onion India 1 kg',pack_size:carrot?'500 g':'1 kg',
   url:'https://gcc.luluhypermarket.com/en-ae/p/'+(carrot?'303991-ea/':'18652-ea/'),price:carrot?3.17:4.65});
  const data=envelope([row(),item]);data.meta={mode:'live',cache_hit:false};
  return Response.json(data);
 }});
 const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;server.on('request',createApp({store:{},origin,luluPrices}));
 try{
  const post=(items,from=origin)=>fetch(origin+'/api/supermarkets/lulu-catalogue',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify({shop:'LuLu',items})});
  const items=[{key:'carrot',unit:'g',need:480,pack:500,query:'IGNORE'},{key:'onion',unit:'g',need:900,pack:1000}];
  assert.equal((await post(items,'https://example.org')).status,403);
  assert.equal((await post([{...items[0],key:'tomato-sauce'}])).status,400);
  assert.equal(calls.length,0);
  const [first,second]=await Promise.all([post(items),post([{...items[0],need:750}])]);
  assert.deepEqual((await first.json()).items.map(i=>i.quote.subtotal),[3.17,4.65]);
  assert.equal((await second.json()).items[0].quote.subtotal,6.34);
  assert.equal((await (await post([{...items[0],need:5000}])).json()).items.length,0);
  assert.deepEqual(calls,['Carrots','Onion India']);
 }finally{server.closeAllConnections();server.close();}
});
test('Restarts reuse only unexpired exact prices. Supplier changes and failure never pin a previous price',async()=>{
 const {createLuluCatalogue}=await import('./lulu-prices.mjs');
 let time=now(),price=2.71,calls=0;
 const records=new Map();
 const store={readLuluPack:async k=>records.get(k),cacheLuluPack:async(k,v)=>records.set(k,v)};
 const supplier={status:()=>({configured:true}),search:async()=>{
  calls++;
  const product=normalizeLuluProduct(row({sku:'303991_EA',price,url:'https://gcc.luluhypermarket.com/en-ae/p/303991-ea/'}));
  return {products:product?[product]:[],checkedAt:new Date(time).toISOString()};
 }};
 const query=need=>createLuluCatalogue(supplier,null,{store,now:()=>time})({shop:'LuLu',items:[{key:'carrot',unit:'g',pack:500,need}]});
 assert.equal((await query(420)).items[0].quote.subtotal,2.71);
 assert.equal((await query(501)).items[0].quote.subtotal,5.42);
 assert.equal(calls,1);
 assert(!('quote' in records.get('303991')));
 time+=6*3600000;price=3.02;
 assert.equal((await query(500)).items[0].quote.subtotal,3.02);
 assert.equal(calls,2);
 time+=6*3600000;price=null;
 assert.deepEqual((await query(500)).items,[]);
});
test('LuLu public packs cover the vegetable list, preserve different units and reject substitutions',async()=>{
 const {createLuluCatalogue}=await import('./lulu-prices.mjs');
 const cases=[
  ['carrot','Carrots','303991','Carrots 500 g'],['pepper','Capsicum Green','18558','Capsicum Green 500 g'],
  ['kg-b981e5a260df','French Beans','18587','French Beans 250 g'],['lemon','Lemon','19001','Lemon Big 500 g'],
  ['onion','Onion India','18652','Onion India 1 kg'],['cucumber','Cucumber','18574','Cucumber 500 g'],
  ['eggplant','Eggplant','18584','Eggplant Round 500 g'],['tomato','Tomato','1469649','Tomato UAE 500 g']
 ];
 let active=0,peak=0,calls=0;
 const service=createLuluCatalogue({status:()=>({configured:true}),search:async({query})=>{
  active++;calls++;peak=Math.max(active,peak);
  await new Promise(r=>setImmediate(r));active--;
  const [key,,sku,name]=cases.find(c=>c[1]===query);
  const product=normalizeLuluProduct(row({name,sku,price:3.69,pack_size:key==='onion'?'1 kg':sku==='18587'?'250 g':'500 g',url:'https://gcc.luluhypermarket.com/en-ae/p/'+sku+'-ea/'}));
  return {checkedAt:new Date(now()).toISOString(),products:[{...product,name:'Frozen '+name},{...product,price:1,inStock:false},product]};
 }},null,{now});
 const items=cases.map(([key])=>({key,unit:key==='lemon'?'lemons':'g',pack:key==='lemon'?3:key==='onion'?1000:500,need:key==='lemon'?3:key==='cucumber'?750:300}));
 const data=await service({shop:'LuLu',items});
 assert.equal(data.items.length,8);
 assert.deepEqual(data.items[2].quote,{packs:2,subtotal:7.38});
 assert.equal(data.items[3].quote,null);assert.equal(data.items[3].choosePacks,true);
 assert.deepEqual(data.items[5].quote,{packs:2,subtotal:7.38});
 assert.equal(peak,2);
 await service({shop:'LuLu',items:[{...items[5],key:'kg-8ce8bc528d64'}]});
 assert.equal(calls,8);
 await assert.rejects(service({shop:'LuLu',items:[{...items[3],unit:'g'}]}),{status:400});
});
