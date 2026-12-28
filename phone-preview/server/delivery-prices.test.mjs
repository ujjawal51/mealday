import test from 'node:test';
import assert from 'node:assert/strict';
import {createPinPrices} from './pin-prices.mjs';
import {quoteStorePrices,planningStorePacks,validateOffer,ingredientSignature,priceRequest} from './store-prices.mjs';
import {createIngredientIndex} from './ingredient-index.mjs';
const now=Date.parse('2026-12-28T10:00:00Z');
const iso=t=>new Date(now+t).toISOString();
const ingredients={rice:{name:'Basmati rice',kind:'plant',unit:'g'}};
const request={delivery:true,shop:'Carrefour',city:'Dubai',locationId:'marina',items:[{key:'rice',need:1550,unit:'g'}]};
const row={shop:request.shop,city:request.city,locationId:request.locationId,locationName:'Marina',channel:'delivery',
 ingredientId:'rice',ingredientSignature:ingredientSignature(ingredients.rice),productId:'sku',productName:'Rice',productUrl:'https://example.com/rice',
 stockPacks:2,availability:'in-stock',unit:'g',packQuantity:1000,packLabel:'1 kg',quantityBasis:'packed weight',price:9.52,currency:'AED',taxIncluded:true,
 checkedAt:iso(-45000),validUntil:iso(240000),source:{name:'Test partner',type:'partner-feed',url:'https://example.com/'},
 review:{at:iso(-30000),by:'fixture',approved:true}};
const quote=(input,records)=>quoteStorePrices(input,records,ingredients,now);
const plan=(input,records)=>planningStorePacks(input,records,ingredients,createIngredientIndex(ingredients),now);
test('Delivery needs an explicit zone even with only one fresh offer. No automatic branch or cross-zone fallback',()=>{
 assert.equal(quote(request,[row]).recordedSubtotal,19.04);
 assert.equal(quote(request,[row]).checkoutVerified,false);
 assert.equal(plan(request,[row]).packs.rice.price,9.52);
 for(const patch of [{locationId:''},{locationId:'jlt'},{delivery:false},{city:'Abu Dhabi'},{shop:'LuLu'}]){
  const input={...request,...patch};
  assert.equal(quote(input,[row]).matched,0);
  assert.deepEqual(plan(input,[row]).packs,{});
 }
 assert.throws(()=>priceRequest({...request,branchId:'28'}),{status:400});
 assert.throws(()=>priceRequest({...request,delivery:'true'}),{status:400});
 for(const patch of [{channel:undefined},{source:{...row.source,type:'receipt'}},{validUntil:iso(86400000-45000)},{validUntil:iso(-50)},{availability:'unknown'}]){
  assert.equal(quote(request,[{...row,...patch}]).matched,0);
  assert.deepEqual(plan(request,[{...row,...patch}]).packs,{});
 }
 assert.equal(validateOffer(row,ingredients.rice,now).length,0);
 const newer={...row,checkedAt:iso(-36000),availability:'out-of-stock'};
 assert.deepEqual(plan(request,[newer,row]).packs,{});
 assert.equal(quote(request,[newer,row]).matched,0);
});
const pin={lat:25.08,lon:55.1403,shop:'Carrefour',item:'rice',consent:true};
const pack={quantity:'1 kg',name:'Rice',id:'1003',currency:'AED',available:true,offer_price:8.45};
test('Pin lookup sends a catalogue name and coordinates only on consent, checks product, unit, currency and stock',async()=>{
 let calls=0;
 const lookup=createPinPrices({key:'server-only',reserve:async()=>true,now:()=>now,fetchImpl:async(url,options)=>{
  calls++;assert.equal(options.headers['X-API-Key'],'server-only');
  assert.equal(url.searchParams.get('q'),'Basmati rice');
  assert.equal(url.searchParams.get('platform'),'CarrefourUAE');
  assert.equal(url.searchParams.get('lat'),'25.08000');
  assert.equal(url.searchParams.get('lon'),'55.14030');
  assert.doesNotMatch(url.href,/secret|server-only/);
  return Response.json({status:'success',data:{platform:'CarrefourUAE',lat:pin.lat,lon:pin.lon,
   products:[{},{available:false},{quantity:'1 litre'},{quantity:'2 x 1kg'},{currency:'INR'},{offer_price:2.999}].map(x=>({...pack,...x}))}});
 }}).lookup;
 for(const patch of [{consent:false},{lat:0},{lon:80},{shop:'LuLu'},{item:'__proto__'}])await assert.rejects(lookup({...pin,...patch},ingredients));
 assert.equal(calls,0);
 const result=await lookup({...pin,label:'secret'},ingredients);
 assert.equal(calls,1);assert.equal(result.checkoutVerified,false);
 assert.doesNotMatch(JSON.stringify(result),/secret|server-only|25\.08|55\.14/);
 assert.deepEqual(result.choices,[{id:'1003',name:'Rice',pack:1000,unit:'g',price:8.45}]);
 assert.equal(result.validUntil,iso(300000));
});
test('Pin results fail closed on a different platform or pin, provider error, missing key and daily quota',async()=>{
 for(const data of [{platform:'Other'},{platform:'CarrefourUAE',lat:24.9},{platform:'CarrefourUAE',lon:53.2}]){
  const api=createPinPrices({key:'fixture',reserve:async()=>true,fetchImpl:async()=>Response.json({status:'success',data:{...data,products:[pack]}})});
  await assert.rejects(api.lookup(pin,ingredients),{status:503});
 }
 assert.equal(createPinPrices().supports('Carrefour'),false);
 await assert.rejects(createPinPrices({key:'fixture',reserve:async()=>false}).lookup(pin,ingredients),{status:429});
 await assert.rejects(createPinPrices({key:'fixture',reserve:async()=>true,fetchImpl:async()=>{throw Error('upstream');}}).lookup(pin,ingredients),{status:503});
});

test('HTTP delivery routes isolate zones from default prices and require a signed-in, CSRF-checked request before pin lookup',async t=>{
 const {createServer}=await import('node:http');
 const {once}=await import('node:events');
 const {createApp}=await import('./app.mjs');
 const {catalogueDocuments}=await import('./recipe-catalogue.mjs');
 const docs=catalogueDocuments();
 const stock=Object.assign({},...docs.map(r=>r.ingredients));
 const store={session:async()=>({userId:'one',email:'test@example.invalid',csrf:'csrf-fixture'}),
  userByEmail:async()=>({_id:'one'}),publishedRecipes:async()=>docs,
  storePriceRecords:async()=>[{...row,ingredientSignature:ingredientSignature(stock.rice),checkedAt:new Date(Date.now()-4000).toISOString(),
   validUntil:new Date(Date.now()+60000).toISOString(),review:{...row.review,at:new Date(Date.now()-3000).toISOString()}}]};
 const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{server.closeAllConnections();server.close();});
 const origin='http://127.0.0.1:'+server.address().port;
 let calls=0;
 server.on('request',createApp({origin,store,pinPrices:{supports:s=>s==='Carrefour',lookup:async()=>{calls++;return {choices:[]};}},
  branchPrices:async()=>{throw Error('Branch reached');},marketGuides:async()=>{throw Error('Guide reached');}}));
 const post=(path,data,headers={})=>fetch(origin+'/api/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 const delivery=await post('store-prices',request).then(r=>r.json());
 assert.equal(delivery.pinLookup,true);assert.equal(delivery.recordedSubtotal,19.04);
 const missing=await post('store-prices',{...request,locationId:''}).then(r=>r.json());
 assert.equal(missing.recordedSubtotal,null);assert.equal(missing.items[0].guide,undefined);
 const planning=await post('supermarkets/planning-prices',request).then(r=>r.json());
 assert.equal(planning.packs.rice.price,9.52);
 const other=await post('supermarkets/planning-prices',{...request,locationId:'jlt'}).then(r=>r.json());
 assert.deepEqual(other.packs,{});
 const compare=await post('supermarkets/records',{city:'Dubai',delivery:true,locations:{Carrefour:'marina'},item:request.items[0]}).then(r=>r.json());
 assert.deepEqual(compare.stores.filter(s=>s.item.status==='recorded-price').map(s=>s.shop),['Carrefour']);
 const path='supermarkets/pin-prices',Cookie='mealday_session='+'a'.repeat(43);
 assert.equal((await post(path,pin)).status,401);
 assert.equal((await post(path,pin,{Cookie})).status,403);assert.equal(calls,0);
 const result=await post(path,pin,{Cookie,'X-CSRF-Token':'csrf-fixture'});
 assert.equal(result.status,200);assert.equal(calls,1);assert.equal(result.headers.get('Cache-Control'),'no-store');
});
