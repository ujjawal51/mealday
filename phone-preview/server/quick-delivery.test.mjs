import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createPinPrices} from './pin-prices.mjs';
import {createCareem} from './careem-quik.mjs';
import {createApp} from './app.mjs';
import {digest} from './security.mjs';
import {suggestedPacks} from '../source/quick-delivery/quick-delivery.js';

const pin={lat:25.08,lon:55.1403,consent:true};
const input={...pin,shop:'noon Minutes',action:'search',query:'Basmati rice'};
const product={name:'Rice',quantity:'500 g',id:'Z-1',offer_price:6.58,currency:'AED',available:true,inventory:4,max_order_quantity:3,
  deeplink:'https://minutes.noon.com/uae-en/now-product/Z-1/?lat=25.08'};
const stamp=Date.now();
test('One UAE platform per check, scoped key, consent, credit guard, safe links and pack units',async()=>{
  const calls=[];
  let credits=4;
  const api=createPinPrices({key:'private-fixture',now:()=>stamp,reserve:async()=>credits-->0,fetchImpl:async(url,opts)=>{
    const platform=url.searchParams.get('platform'),query=url.searchParams.get('q');
    assert.equal(url.origin,'https://api.quickcommerceapi.com');
    assert.equal(opts.headers['X-API-Key'],'private-fixture');
    assert.equal(opts.redirect,'error');
    assert.doesNotMatch(url.href,/private|notes/);
    calls.push([url.pathname,platform,query]);
    return Response.json({status:'success',data:{platform,query,lat:25.08,lon:55.1403,open:true,eta:'16 mins',
      products:[{},{inventory:0,id:'limited'},{id:'Z-2',currency:'INR'},{id:'Z-3',available:false},{id:'Z-4',offer_price:-1},
        {id:'Z-5',deeplink:'https://minutes.noon.com.example.org/evil'},{id:'Z-6',platform:{open:false}},
        {id:'Z-7',deeplink:'javascript:alert(1)'},{id:'Z-8',quantity:'4 x 250g'},{}].map(p=>({...product,...p}))}});
  }});
  for(const change of [{lat:0},{lon:2},{consent:false},{shop:'Careem Quik'},{shop:'Carrefour'},{action:'order'},{query:'  '}])
    await assert.rejects(api.quick({...input,...change}),{status:400});
  assert.equal(credits,4);
  const response=await api.quick({...input,notes:'private'});
  assert.equal(response.checkoutVerified,false);
  assert.equal(Date.parse(response.validUntil)-stamp,300000);
  assert.deepEqual(response.choices.map(c=>c.id),['Z-1','Z-5','Z-7','Z-8']);
  assert.equal(response.choices[0].max,3);
  assert.equal(response.choices[0].url,'https://minutes.noon.com/uae-en/now-product/Z-1/');
  assert.equal(response.choices[1].url,null);
  assert.equal(response.choices[2].url,null);
  assert.doesNotMatch(JSON.stringify(response),/private|25\.08|55\.1403/);
  const needed={need:750,unit:'g'};
  assert.equal(suggestedPacks(needed,response.choices[0]),2);
  assert.equal(suggestedPacks(needed,response.choices[3]),null);
  assert.equal(suggestedPacks({...needed,unit:'ml'},response.choices[0]),null);
  assert.equal(suggestedPacks({quantity:'1 bottle'},response.choices[0]),null);
  for(const shop of api.quickShops){
    const result=await api.quick({...input,shop,action:'eta'});
    assert.equal(result.eta,'16 mins');assert.equal(result.open,true);
  }
  assert.deepEqual(calls,[['/v1/search','NoonMinutes','Basmati rice'],['/v1/eta','NoonMinutes',null],
    ['/v1/eta','TalabatMart',null],['/v1/eta','DeliverooHop',null]]);
  await assert.rejects(api.quick(input),{status:429});
  assert.deepEqual(createPinPrices().quickShops,[]);
});
test('Closed or mismatched stores cannot quote current delivery',async()=>{
  const api=patch=>createPinPrices({key:'fixture',reserve:async()=>true,fetchImpl:async()=>Response.json({
    status:'success',data:{platform:'NoonMinutes',open:true,eta:'10 mins',...patch}})});
  const eta={...input,action:'eta'};
  assert.equal((await api({open:false}).quick(eta)).eta,null);
  for(const patch of [{platform:'DeliverooHop'},{open:null},{lat:25.1},{failed_platforms:['NoonMinutes']}]){
    await assert.rejects(api(patch).quick(eta),{status:503});
  }
});
test('QualityFood-only deployment never serves the quick-delivery API or scripts',async t=>{
  const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const origin='http://127.0.0.1:'+server.address().port;
  let calls=0;
  server.on('request',createApp({origin,store:{},pinPrices:{quickShops:['noon Minutes'],quick:()=>calls++}}));
  for(const path of ['/api/quick-delivery','/quick-delivery.js?v=1','/quick-delivery.css','/careem-callback.js']){
    assert.equal((await fetch(origin+path)).status,404);
  }
  const result=await fetch(origin+'/api/quick-delivery',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(input)});
  assert.equal(result.status,404); assert.equal(calls,0);
  const oldCallback=await fetch(origin+'/careem-callback.html?code=ignore',{redirect:'manual'});
  assert.equal(oldCallback.status,302);assert.equal(oldCallback.headers.get('Location'),'/#shopping');
});
test('Public discovery uses no credit. Checks require a valid login, origin, CSRF and a rate limit',async t=>{
  const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const origin='http://127.0.0.1:'+server.address().port;
  const store={session:async()=>({userId:'one',email:'fixture@example.invalid',csrf:'csrf'}),userByEmail:async()=>({_id:'one'})};
  let calls=0;
  server.on('request',createApp({origin,store,quickDelivery:{quickShops:['noon Minutes'],quick:async()=>({calls:++calls})}}));
  const path=origin+'/api/quick-delivery',auth={Cookie:'mealday_session='+'x'.repeat(43),'X-CSRF-Token':'csrf'};
  const send=(headers={},data=input)=>fetch(path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  const result=await fetch(path);
  assert.equal(result.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await result.json(),{shops:['noon Minutes'],signedIn:false,careem:false,connected:false});
  assert.equal((await send()).status,401);
  assert.equal((await send({...auth,Origin:'https://example.invalid'})).status,403);
  assert.equal((await send({...auth,'X-CSRF-Token':'wrong'})).status,403);
  assert.equal((await send(auth,{shop:'Careem Quik',action:'connect'})).status,503);
  assert.equal(calls,0);
  for(let i=0;i<8;i++)assert.equal((await send(auth)).status,200);
  assert.equal((await send(auth)).status,429);assert.equal(calls,8);
});
test('Careem is opt-in, bound to login and location, allows only selected packs once, and never pays',async()=>{
  assert.equal(createCareem({origin:'https://example.invalid'}),null);
  let clock=stamp,challenge,cartCount=0;
  const client=createCareem({origin:'https://example.invalid',clientId:'test',now:()=>clock,fetchImpl:async(url,options)=>{
    if(url.endsWith('/openid-configuration'))return Response.json({issuer:'https://identity.careem.com/',
      authorization_endpoint:'https://identity.careem.com/authorize',token_endpoint:'https://identity.careem.com/token'});
    if(url.endsWith('/token')){
      assert.equal(digest(options.body.get('code_verifier')),challenge);
      return Response.json({access_token:'private-token',expires_in:3600});
    }
    const {method,id,params}=JSON.parse(options.body);
    assert.equal(options.headers.Authorization,'Bearer private-token');
    const response=result=>Response.json({id,jsonrpc:'2.0',result});
    if(method==='initialize')return response({protocolVersion:'2025-06-18'});
    if(method==='notifications/initialized')return new Response(null,{status:202});
    if(method==='tools/list')return response({tools:[{name:'search_groceries_items'},{name:'create_grocery_cart_with_quantities',
      inputSchema:{properties:{items:{items:{properties:{keyword:{},price:{},catalog_item_id:{type:'string'},quantity:{}}}}}}}]});
    const args=params.arguments;
    assert.equal(args.longitude,55.1403);assert.equal(args.latitude,25.08);
    if(params.name==='search_groceries_items'){
      assert.deepEqual(args.search_terms,['Basmati rice']);
      const result={structuredContent:{merchant_id:41,groups:[{items:[{catalog_item_id:'501',title:'Rice',price:8.5,currency:'AED'}]}]}};
      return new Response(': keepalive\n\ndata: '+JSON.stringify({id,result})+'\n\n',{headers:{'Content-Type':'text/event-stream'}});
    }
    assert.equal(params.name,'create_grocery_cart_with_quantities');
    assert.equal(args.merchant_id,41);
    assert.deepEqual(args.items,[{catalog_item_id:'501',price:8.5,quantity:2,keyword:'Basmati rice'}]);
    cartCount++;
    if(cartCount===2)throw Error('Unknown outcome');
    return response({structuredContent:{basket_id:100}});
  }});
  const run=body=>client.handle('login',body);
  const url=new URL((await run({action:'connect'})).url);
  assert.equal(url.searchParams.get('redirect_uri'),'https://example.invalid/careem-callback.html');
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  challenge=url.searchParams.get('code_challenge');
  const callback={action:'callback',code:'fixture',state:url.searchParams.get('state')};
  await assert.rejects(client.handle('other',callback),{status:400});
  await assert.rejects(run({...callback,state:'wrong'}),{status:400});
  await run(callback);await assert.rejects(run(callback),{status:400});
  const search=()=>run({...input,shop:'Careem Quik'});
  const products=await search();
  assert.doesNotMatch(JSON.stringify(products),/private-token|catalog_item_id|merchant_id|longitude/);
  const order={...pin,action:'cart',items:[{id:products.choices[0].id,quantity:2,price:0}],confirm:true};
  for(const patch of [{lat:25.1},{confirm:false},{items:[...order.items,...order.items]},{items:[{id:'fake',quantity:1}]}])
    await assert.rejects(run({...order,...patch}),{status:400});
  assert.equal(cartCount,0);
  assert.deepEqual(await run(order),{reviewInCareem:true,checkoutVerified:false});
  await assert.rejects(run(order),{status:400});
  order.items[0].id=(await search()).choices[0].id;
  await assert.rejects(run(order),{status:503});
  await assert.rejects(run(order),{status:400});
  assert.equal(cartCount,2);
  order.items[0].id=(await search()).choices[0].id;
  clock+=300001;
  await assert.rejects(run(order),{status:400});
  assert.equal(client.connected('login'),true);
  await run({action:'disconnect'});assert.equal(client.connected('login'),false);
});
