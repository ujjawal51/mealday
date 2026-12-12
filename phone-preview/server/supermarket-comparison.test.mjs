import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSupermarketComparison} from './supermarket-comparison.mjs';

const now=Date.parse('2026-12-12T12:00:00Z');
const found={name:'Brand milk 500 ml',price:3.85,
  inStock:true,stockState:'in_stock',fetchedAt:new Date(now-5000).toISOString()};
const input={query:'  Brand   milk ',need:750,unit:'ml'};
test('UAE comparison keeps exact groups, shop scope, trustworthy links and real pack totals',async()=>{
  let calls=0,reservations=0;
  const comparison=createSupermarketComparison({
    key:'fixture',now:()=>now,reserve:async day=>{assert.equal(day,'2026-12-12');reservations++;return true;},
    fetchImpl:async(url,options)=>{
      calls++;
      assert.equal(url.origin,'https://azlabs.ai');
      assert.equal(url.searchParams.get('country'),'ae');
      assert.equal(url.searchParams.get('q'),'brand milk');
      assert.equal(options.headers.Authorization,'Bearer fixture');
      return Response.json({country:'AE',currency:'AED',pricedAt:{ae_spinneys:'Dubai'},
        errors:{ae_lulu:'internal diagnostic'},matches:[{name:found.name,size:'500 ml',offers:[
          {...found,store:'ae_spinneys',url:'https://www.spinneys.com/en-ae/milk'},
          {...found,store:'ae_waitrose',price:4,url:'https://example.com/milk',inStock:false},
          {...found,store:'ae_unioncoop',fetchedAt:'2026-12-11T12:00:00Z'},
          {...found,store:'untested'}]}]});
    },
  });
  const [first,second]=await Promise.all([comparison.compare(input),comparison.compare({...input,restricted:true})]);
  assert.equal(calls,1);assert.equal(reservations,1);
  assert.deepEqual(first.errors,['LuLu']);
  const [spinneys,waitrose]=first.matches[0].offers;
  assert.equal(spinneys.area,'Dubai');
  assert.deepEqual(spinneys.quote,{packs:2,subtotal:7.7});
  assert.equal(waitrose.url,null);
  assert.equal(waitrose.quote,null);
  assert.equal(second.matches[0].offers[0].quote,null);
  assert(!JSON.stringify(first).includes('fixture'));
});
test('unconfigured, exhausted and wrong-currency upstream requests fail closed',async()=>{
  await assert.rejects(createSupermarketComparison().compare(input),{status:503});
  await assert.rejects(createSupermarketComparison({key:'x',reserve:async()=>false}).compare(input),{status:429});
  await assert.rejects(createSupermarketComparison({key:'x',reserve:async()=>true,
    fetchImpl:async()=>Response.json({country:'AE',currency:'USD',matches:[]})}).compare(input),{status:503});
});
