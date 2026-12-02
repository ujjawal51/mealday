import test from 'node:test';
import assert from 'node:assert/strict';
import {autoPick,basket,related,suggestedPacks} from '../dist/shop-week-model.js';
import {createQualityFood} from './qualityfood.mjs';

const carrot={name:'Organic Carrot 500 g',variant:'',available:true,id:'22',cents:600};
const row={name:'Carrots',need:700,unit:'g'};

test('only known equivalent quantities and ingredient names are preselected',()=>{
  assert.equal(autoPick(row,[carrot],false).count,2);
  assert.equal(autoPick(row,[carrot],true),null);
  assert.equal(autoPick({...row,name:'Onion'},[{...carrot,name:'Spring onion 500 g'}],false),null);
  assert.equal(autoPick({...row,name:'Onion'},[{...carrot,name:'Brown Onion Packet 500g'}],false).count,2);
  assert.equal(related({...row,name:'Basmati rice'},{...carrot,name:'Cauliflower rice'}),false);
  assert.equal(autoPick(row,[{...carrot,available:false}],false),null);
  assert.equal(autoPick({...row,name:'Sea bream'},[{...carrot,name:'Tilapia fillet 500 g'}],false),null);
  assert.equal(autoPick({...row,name:'Noodles'},[{...carrot,name:'Chicken ramen noodles 500 g'}],false),null);
  assert.equal(suggestedPacks(row,{...carrot,variant:'1 kg'}),1);
  assert.equal(suggestedPacks(row,{...carrot,name:'Carrots 2 x 200 g'}),2);
  assert.equal(suggestedPacks(row,{...carrot,name:'Carrots by the piece'}),null);
  assert.equal(suggestedPacks(row,{...carrot,name:'Carrots 300-500 g'}),null);
  assert.equal(suggestedPacks({...row,unit:'ml'},carrot),null);
});
test('cart groups variant IDs, sums actual pack prices and excludes unselected products',()=>{
  const a={option:carrot,count:2}, b={option:{...carrot,id:'45'},count:1};
  assert.deepEqual(basket([a,b,a,{...a,count:0}]),{items:2,subtotal:3000,url:'https://www.qualityfood.ae/cart/22:4,45:1?storefront=true'});
  assert.equal(basket([]).url,'');
});
test('retailer variant prices and photos are cached and incomplete upstream responses can be retried',async()=>{
  const calls=[];
  const search=createQualityFood(async url=>{
    calls.push(url);
    const payload=url.includes('suggest')?{resources:{results:{products:[{handle:'carrots'},{handle:'//another-site'}]}}}:
      {title:'Carrots 1 kg',featured_image:'//cdn.shopify.com/carrot.jpg',variants:[{id:192,title:'packet',price:900,compare_at_price:1050,available:true}]};
    return Response.json(payload);
  });
  const [a,b]=await Promise.all([search('carrot'),search('carrot')]);
  assert.deepEqual(a,b);assert.equal(calls.length,2);
  const product=a.options[0];
  assert.equal(product.id,'192');assert.equal(product.cents,900);assert.equal(product.was,1050);
  assert.equal(product.image,'https://cdn.shopify.com/carrot.jpg');
  assert.equal(product.url,'https://www.qualityfood.ae/products/carrots?variant=192');
  let count=0;
  const retry=createQualityFood(async()=>++count===1?new Response('',{status:503}):Response.json({resources:{results:{products:[]}}}));
  await assert.rejects(retry('rice'));assert.deepEqual(await retry('rice'),{options:[]});
});
