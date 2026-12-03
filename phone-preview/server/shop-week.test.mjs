import test from 'node:test';
import assert from 'node:assert/strict';
import {autoPick,basket,related,suggestedPacks} from '../dist/shop-week-model.js';
import {createQualityFood} from './qualityfood.mjs';

const carrot={name:'Organic Carrot 500 g',variant:'',available:true,id:'22',cents:600};
const row={name:'Carrots',need:700,unit:'g'};

test('only known equivalent quantities and ingredient names are preselected',()=>{
  assert.equal(autoPick(row,[carrot],false).count,2);
  assert.equal(autoPick(row,[carrot],{diet:"Vegan",allergies:["Milk"]}),null);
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
  const [a,b]=await Promise.all([search('baby carrots'),search('baby carrots')]);
  assert.deepEqual(a,b);assert.equal(calls.length,2);
  const product=a.options[0];
  assert.equal(product.id,'192');assert.equal(product.cents,900);assert.equal(product.was,1050);
  assert.equal(product.image,'https://cdn.shopify.com/carrot.jpg');
  assert.equal(product.url,'https://www.qualityfood.ae/products/carrots?variant=192');
  let count=0;
  const retry=createQualityFood(async()=>++count===1?new Response('',{status:503}):Response.json({resources:{results:{products:[]}}}));
  await assert.rejects(retry('rice'));assert.deepEqual(await retry('rice'),{options:[]});
});

test('prepares a cart with the dietary preferences and quantities from the reported mobile screen',()=>{
  const profile={diet:'Non-vegetarian',allergies:['Egg','Milk']};
  const a=(name,kind,cents,id)=>({...carrot,name,kind,cents,id});
  const breast=a('Skinless Chicken Breast - Family Pack 1 Kg','meat',4750,'100');
  const premium=a('Organic Skinless & Boneless Chicken Breast 1 kg','meat',8950,'101');
  const oil=a('Arzak Extra Virgin Cold-Pressed Olive Oil 500 ml','plant',4900,'102');
  const pita=a('White Pita Bread Medium 14 cm (6pcs) 480 g','pita',1950,'103');
  const cumin=a('Meadows Organic Cumin Powder 80 g','plant',2950,'104');
  const lemon=a('Lemon Bag 1 kg','wholeFruit',850,'105');
  const rows=[
    [{name:'Chicken breast',need:780,unit:'g'},[premium,breast]],
    [{name:'Olive oil',need:108,unit:'ml'},[oil]],
    [{name:'Arabic pita bread',need:12,unit:'pieces'},[pita]],
    [{name:'Ground cumin',need:19,unit:'g'},[cumin]],
    [{name:'Lemon',need:0.5,unit:'lemons'},[lemon]]
  ];
  const matches=rows.map(([r,p])=>autoPick(r,p,profile));
  assert.deepEqual(matches.map(m=>m.count),[1,1,2,1,1]);
  assert.match(basket(matches).url,/100:1,102:1,103:2,104:1,105:1/);
  assert.equal(autoPick(rows[0][0],[breast],{diet:'Vegetarian'}),null);
  assert.equal(autoPick(rows[2][0],[pita],{allergies:['Soy']}),null);
  assert.equal(autoPick(rows[3][0],[{...cumin,labelWarnings:['Milk']}],profile),null);
  assert.equal(autoPick({name:'Egg- and dairy-free whole-wheat bread',need:4,unit:'slices'},[{...carrot,name:'Milk bread 4 slices'}],profile),null);
});
test('reviewed cumin is resolved by a real variant and its current warnings before store search',async()=>{
  const urls=[];
  const lookup=createQualityFood(async url=>{
    urls.push(url);
    return Response.json({title:'Meadows Organic Cumin Powder 80 g',description:'Ingredients: Cumin. May contain traces of milk.',variants:[{id:51153205199144,title:'Piece',price:1200,available:true}]});
  });
  const {options}=await lookup('ground cumin');
  assert.equal(urls.length,1);
  assert.match(urls[0],/cumin-powder-80-g\.js$/);
  assert.equal(options[0].kind,'plant');assert.equal(options[0].cents,1200);
  assert.deepEqual(options[0].labelWarnings,['Milk']);
});
