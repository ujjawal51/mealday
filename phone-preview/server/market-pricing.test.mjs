import {test} from 'node:test';
import assert from 'node:assert/strict';
import {branchOffers,branchQuote,branchPlan,branchGuides,createBranchPricing} from './branch-prices.mjs';
import snapshot from './branch-snapshot.json' with {type:'json'};
import {createLuluCatalogue,cachedLuluPlan,normalizeLuluProduct} from './lulu-prices.mjs';
import {quoteStorePrices,priceRequest} from './store-prices.mjs';
import {api} from '../dist/api.js';

const rice={key:'rice',need:950,unit:'g'};
const request={city:'Abu Dhabi',shop:'Carrefour',branchId:'35',items:[rice]};
const row={emirate:'Abu Dhabi',entityId:'9',storeName:'Carrefour hypermarket',isOnlineStore:false,branchId:'35',
 productId:'190',productName:'Example Basmati Rice 1kg',price:10,quantity:1,actualUnit:'kg',standardizedPrice:10,standardizedUnit:'KG',subCategoryId:'1'};

test('Branch observations enforce city, store, unit, identity, pack, date and scope',async()=>{
 const data=[row,...[{emirate:'Dubai'},{branchId:'425'},{entityId:'3'},{storeName:'Spinneys'},{actualUnit:'L'},
  {productName:'Non-basmati 1kg'},{productName:'Basmati rice 500g'},{productName:'Basmati rice 1kg + 500g'},
  {standardizedPrice:8},{price:0},{isOnlineStore:true}].map(v=>({...row,price:0.5,standardizedPrice:0.5,...v}))];
 const offers=branchOffers({data},request);
 assert.deepEqual(offers.map(v=>v.price),[10]);
 assert.equal(branchQuote(offers,{...rice,unit:'ml'}),undefined);
 assert.equal(branchQuote(offers,{...rice,need:1000.01}).subtotal,20);
 const when=snapshot.time+3600000;
 const service=createBranchPricing({now:()=>when,load:async()=>({data})});
 const choice=await service(request,when);
 const response=branchGuides(quoteStorePrices(request,[],{}),request,choice);
 assert.equal(response.items[0].guide.subtotal,10);
 assert.equal(response.branch.locationVerified,false);
 assert.equal(response.matched,0);
 assert.equal(response.checkoutVerified,false);
 assert.equal(response.recordedSubtotal,null);
 await assert.rejects(service({...request,branchId:'425'},when),{status:400});
 assert.throws(()=>priceRequest({...request,branchId:['35']}),{status:400});
 assert.equal(await service({...request,locationId:'reviewed'},when),null);
 const expired=createBranchPricing({now:()=>snapshot.time+72*3600000});
 assert.equal((await expired(request,snapshot.time)).offers.length,0);
});

test('All eight reference branches have usable, dated packs with no delivery verification',async()=>{
 const get=createBranchPricing({now:()=>snapshot.time+86400000});
 for(const [city,shops] of Object.entries(snapshot.stores))for(const [shop,store] of Object.entries(shops)){
  const branch=await get({shop,city,branchId:store.defaultId});
  assert.equal(branch.info.city,city);
  assert.equal(branch.info.shop,shop);
  const plan=branchPlan(branch,{rice});
  assert.equal(plan.checkoutVerified,false);
  assert.ok(plan.packs.rice.options.length>0);
  assert.equal(plan.packs.rice.branchId,store.defaultId);
  if(shop==='LuLu')assert.deepEqual((await get({shop,city})).offers,[]);
 }
});

test('Weekly cost uses the cheapest sufficient pack after pantry and stock checks',async()=>{
 const profile={people:2,budget:400,minutes:90,diet:'Any',cuisine:'South Asian',city:'Dubai',shop:'Carrefour',
  days:[0,1],mealTypes:['dinner'],appliances:['Hob','Oven','Microwave','Air fryer'],allergies:[]};
 async function run(path,payload,pricing){
  const url=new URL('https://mealday.test/api/'+path);
  const response=await api(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,pantry:{},...payload})}),url,pricing);
  assert.ok(response.ok);return response.json();
 }
 const {plan,items}=await run('plan',{seed:3});
 const line=items.find(i=>i.need>=10);
 const pricing={packs:{[line.key]:{branchId:'35',unit:line.unit,checkedAt:new Date().toISOString(),validUntil:new Date(Date.now()+90000).toISOString(),pack:line.need,price:9,
  options:[{pack:line.need/2,price:5},{pack:line.need,price:9},{pack:line.need/4,price:1,stockPacks:1}]}}};
 const cost=async amount=>{
  const quote=await run('quote',{plan,pantry:{[line.key]:amount}},pricing);
  assert.equal(quote.storeBudget.reviewed,0);
  assert.equal(quote.storeBudget.branchEstimates,1);
  return quote.items.find(i=>i.key===line.key).cost;
 };
 assert.equal(await cost(0),9);
 assert.equal(await cost(line.need/2),5);
});

test('LuLu catalogue compares whole-pack totals and excludes stale, duplicate, wrong or depleted products',async()=>{
 const now=Date.now(),stamp=new Date(now).toISOString();
 const make=(id,name,label,price,stock=10)=>normalizeLuluProduct({product_id:String(id),url:'https://gcc.luluhypermarket.com/en-ae/p/'+id+'-ea/',
  name,pack_size:label,price,brand:'Test',currency:'AED',stock,in_stock:true});
 const products=[make(1,'Test Basmati Rice 500 g','500 g',5.11),make(2,'Test Basmati Rice 1 kg','1 kg',9.99),
  make(3,'Test Basmati Rice 1 kg','500 g',1),make(4,'Test Rice Flour 1 kg','1 kg',1),
  make(5,'Test Basmati Rice 250 g','250 g',1,1),make(6,'Test Basmati Rice 1 kg','1 kg',1),make(6,'Test Basmati Rice 1 kg','1 kg',2)];
 let calls=0,docs=[];
 const store={cacheLuluPack:async(_id,entry)=>docs.push({_id,entry}),readLuluPacks:async()=>docs};
 const lookup=createLuluCatalogue({status:()=>({configured:true}),search:async({query})=>{
   assert.equal(query,'basmati rice');calls++;return {products,checkedAt:stamp};}},null,{store,now:()=>now});
 const get=need=>lookup({shop:'LuLu',items:[{...rice,pack:1000,need}]});
 const full=(await get(1000)).items[0];
 assert.equal(full.quote.subtotal,9.99);
 assert.equal(full.products.length,2);
 assert.equal(full.locationVerified,false);
 assert.equal((await get(480)).items[0].quote.subtotal,5.11);
 assert.equal((await get(1450)).items[0].quote.subtotal,15.33);
 const catalogue={rice:{name:'Basmati rice',unit:'g'}};
 assert.ok((await cachedLuluPlan(store,catalogue,false,now)).rice.online);
 assert.deepEqual(await cachedLuluPlan(store,catalogue,false,now+21600000),{});
 assert.equal(calls,1);
 await assert.rejects(lookup({shop:'LuLu',items:[{...rice,pack:500}]}),{status:400});
});
