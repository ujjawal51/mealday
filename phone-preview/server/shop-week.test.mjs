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
  assert.equal(autoPick(row,[{...carrot,name:'Farmhouse Carrots 500 g',vendor:'Farmhouse'}]).count,2);
  assert.equal(autoPick(row,[{...carrot,name:'Farmhouse Carrot Cake 500 g',vendor:'Farmhouse'}]),null);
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
  await assert.rejects(retry('unlisted ingredient'));assert.deepEqual(await retry('unlisted ingredient'),{options:[]});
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

test('extra groceries support packs, optional quantities, pounds and fractions',()=>{
  for(const [requiredLabel,count] of [['',1],['2 packs',2],['3',3],['2 lb',2],['1/2 kg',1],['1 1/2 kg',3],['2 handfuls',null],['0',null]]){
    assert.equal(suggestedPacks({requiredLabel},carrot),count,requiredLabel);
  }
  assert.equal(suggestedPacks({name:'Bread',need:18,unit:'slices'},{name:'Bread 12 slices'}),2);
  assert.equal(suggestedPacks({name:'Wraps',need:12,unit:'wraps'},{name:'Tortilla wraps 8 pcs'}),2);
});

test('drained amounts use the reviewed variant yield and dairy, nut and shellfish exclusions apply',()=>{
  const chickpeas={...carrot,name:'Mr Organic Chick Peas 400 g',kind:'plant',packAmounts:{g:240}};
  assert.equal(autoPick({name:'Chickpeas (drained weight)',need:340,unit:'g'},[chickpeas]).count,2);
  for(const [kind,profile] of [['dairy',{diet:'Vegan'}],['dairy',{allergies:['Milk']}],['shellfish',{diet:'Vegetarian'}],['shellfish',{allergies:['Shellfish']}],['treeNut',{allergies:['Tree nuts']}],['honey',{diet:'Vegan'}]]){
    assert.equal(autoPick(row,[{...carrot,kind}],profile),null);
  }
});

test('recipe aliases resolve the same reviewed merchant variant before fuzzy store results',async()=>{
  const urls=[];
  const lookup=createQualityFood(async target=>{
    urls.push(target);
    return Response.json({title:'Organic Long Eggplant - Packet 500g',variants:[{id:68146866716968,title:'Packet',price:870,available:true}]});
  });
  const first=await lookup('brinjal');
  assert.deepEqual(await lookup('aubergine'),first);assert.equal(first.options[0].kind,'plant');
  assert.equal(urls.length,1);assert.match(urls[0],/\/products\/.*eggplant.*\.js/);
});

test('server pools equivalent needs before rounding packs and uses merchant prices for edited quantities',async()=>{
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const product={...carrot,name:'Zucchini 500 g',kind:'plant',id:'498',cents:799};
  const lines=[{name:'Courgette',need:0.14,unit:'kg'},{name:'Courgette (zucchini)',need:200,unit:'g'}];
  const lookup=async()=>({options:[product]});
  const result=await quoteWeek({lines,budget:8},lookup);
  assert.equal(result.rows.length,1);
  assert.deepEqual(result.rows[0].indices,[0,1]);
  assert.equal(result.rows[0].need,340);
  assert.equal(result.quote.subtotal,799);
  assert.equal(result.quote.selected,2);
  assert.equal(result.quote.canOpenDirect,true);
  assert.match(result.quote.url,/498:1\?/);
  const edit={id:'498',query:'courgette',count:2,pooled:true,cents:1};
  const edited=await quoteWeek({lines:lines.map(line=>({...line,edit})),budget:8},lookup);
  assert.equal(edited.quote.subtotal,1598);
  assert.equal(edited.quote.over,798);
  assert.equal(edited.quote.canOpenDirect,false);
  assert.match(edited.quote.url,/498:2\?/);
  const unavailable=await quoteWeek({lines:[{...lines[0],edit:{...edit,id:'876'}}]},lookup);
  assert.equal(unavailable.quote.missing,1);
  assert.equal(unavailable.quote.url,'');
});

test('server covers the entire need with mixed pack sizes when a single size exceeds the budget',async()=>{
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const lines=[{name:'Carrots',need:1500,unit:'g'}];
  const options=[{...carrot,name:'Carrots 1 kg',kind:'plant',id:'100',cents:1200},
    {...carrot,name:'Carrots 500 g',kind:'plant',id:'101',cents:700}];
  const lookup=async()=>({options});
  const {rows,quote}=await quoteWeek({lines,budget:20},lookup);
  assert.deepEqual(rows[0].mix.map(p=>p.count),[1,1]);
  assert.equal(quote.subtotal,1900);
  assert.equal(quote.canOpenDirect,true);
  assert.match(quote.url,/100:1,101:1\?/);
  const partial=await quoteWeek({lines:[...lines,{name:'Missing',need:2,unit:'g'}],budget:18},async q=>q==='missing'?{options:[]}:lookup());
  assert.equal(partial.quote.over,100);
  assert.equal(partial.quote.missing,1);
  assert.equal(partial.quote.canOpenDirect,false);
  const manual=await quoteWeek({lines:[{...lines[0],edit:{id:'100',query:'carrots',count:2}}],budget:20},lookup);
  assert.equal(manual.quote.subtotal,2400);
  assert.equal(manual.quote.canOpenDirect,false);
  await assert.rejects(quoteWeek({lines:[{name:'Carrots',edit:{id:'100',query:'carrots',count:-2}}]},lookup),{status:400});
});

test('automatic and edited quotes keep the requested preparation and free-from labels',async()=>{
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const fish={name:'Fresh boneless sardine fillets',need:280,unit:'g'};
  const bread={name:'Egg- and dairy-free whole-wheat bread',need:4,unit:'slices'};
  const option={...carrot,name:'Fresh boneless sardine fillets 500 g',kind:'fish'};
  const loaf={...carrot,name:'Whole-wheat bread 12 slices',kind:'wheat',freeFrom:['Egg','Milk']};
  for(const [line,p] of [[fish,{...option,name:'Whole cleaned sardines 500 g'}],
    [fish,{...option,name:'Boneless sardine fillets in oil 500 g'}],[bread,{...loaf,freeFrom:[]}],
    [bread,{...loaf,labelWarnings:['Milk']}],[bread,{...loaf,name:'Whole-wheat loaf 650 g'}]]){
    for(const edit of [undefined,{query:'other products',id:p.id,count:1}]){
      const {quote}=await quoteWeek({lines:[{...line,edit}]},async()=>({options:[p]}));
      assert.equal(quote.missing,1);assert.equal(quote.url,'');
    }
  }
  assert.equal(autoPick(fish,[option]).count,1);
  assert.equal(autoPick(fish,[option],{diet:'Vegan'}),null);
  assert.equal(autoPick(bread,[loaf],{allergies:['Egg','Milk']}).count,1);
  assert.equal(autoPick(bread,[loaf],{allergies:['Gluten']}),null);
});

test('recipe availability checks separate quantities, respect exclusions and skip incomplete meals',async()=>{
  const {availableReplacements}=await import('../dist/qualityfood-basket.js');
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const need=(name,grams)=>({name,need:grams,unit:'g'});
  const large=need('Carrots',49500),small=need('Carrots',500);
  const options=[{id:'partial',needs:[small,need('Missing',500)]},{id:'large',needs:[large]},
    {id:'small',needs:[small]},{id:'pantry',needs:[]}];
  const seen=[];
  const check=async(_,req)=>{
    const input=JSON.parse(req.body);assert.deepEqual(input.allergies,['Milk']);
    const result=await quoteWeek(input,async q=>({options:q==='carrots'?[{...carrot,kind:'plant'}]:[]}));
    seen.push(...result.rows);return Response.json(result);
  };
  const verified=await availableReplacements(options,{allergies:['Milk']},()=>true,check);
  assert.deepEqual(verified.map(r=>r.id),['large','small','pantry']);
  assert.deepEqual(seen.filter(r=>r.name==='Carrots').map(r=>r.count).sort((a,b)=>a-b),[1,99]);
  assert.deepEqual(await availableReplacements(options,{},()=>false,check),[]);
  const noStore=()=>Promise.resolve(Response.json({rows:[{indices:[0],status:'error',count:0}]}));
  await assert.rejects(()=>availableReplacements([{needs:[small]}],{},()=>true,noStore),/availability/);
});

test('a meal edit must cover the full week and extra dinners with available packs inside the budget',async()=>{
  const {verifyPlanEdit}=await import('../dist/qualityfood-basket.js');
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const product={...carrot,name:'Carrots 500 g',kind:'plant',cents:800};
  const input={purpose:'plan-edit',budget:8,lines:[{name:'Carrots',need:200,unit:'g'}]};
  const lookup=async()=>({options:[product]});
  const result={items:[{...input.lines[0],packs:1}],swapImpact:{}};
  const state={profile:{budget:8},extraGroceries:[{pantryDinner:'first',ingredientId:'carrot',name:'Carrots',quantity:'250 g'}]};
  const fetcher=async(_,req)=>Response.json(await quoteWeek(JSON.parse(req.body),lookup));
  await verifyPlanEdit(result,state,fetcher);
  assert.equal(result.qualityFoodSubtotal,8);
  state.extraGroceries[0].quantity='350 g';
  await assert.rejects(()=>verifyPlanEdit(result,state,fetcher),/budget/);
  await assert.rejects(quoteWeek(input,async()=>({options:[]})),{status:422});
  await assert.rejects(quoteWeek(input,async()=>{throw Error('offline');}),{status:503});
  const underfilled={...input,lines:[{...input.lines[0],need:550,edit:{query:'carrots',id:product.id,count:1}}]};
  await assert.rejects(quoteWeek(underfilled,lookup),/quantities/);
  const partial=await quoteWeek({...underfilled,purpose:undefined},lookup);
  assert.equal(partial.rows[0].covered,false);
  assert.equal(partial.quote.selected,0);
  assert.equal(partial.quote.missing,1);
  assert.equal(partial.quote.subtotal,product.cents);
  assert.equal(partial.quote.canOpenDirect,false);
});

test('Mustard and legacy allergy names do not suppress unrelated products or allow labelled allergens',async()=>{
  const {quoteWeek}=await import('./shop-week-quote.mjs');
  const fixture=description=>createQualityFood(async url=>Response.json(url.includes('cumin')?
    {title:'Meadows Organic Cumin Powder 80 g',description,variants:[{id:51153205199144,title:'Piece',price:1200,available:true}]}:
    {title:'Carrots 1 kg',variants:[{id:32688359866419,title:'Bag',price:700,available:true}]}));
  const lines=[row,{name:'Ground cumin',need:9,unit:'g'}];
  const profile={lines,allergies:['Mustard','Eggs'],diet:'Vegetarian'};
  const ok=await quoteWeek(profile,fixture('Ingredients: Cumin.'));
  assert.equal(ok.quote.selected,2);
  for(const warning of ['May contain mustard seeds.','Ingredients: Cumin and sarson.','May contain eggs.']){
    const result=await quoteWeek(profile,fixture(warning));
    assert.equal(result.quote.selected,1);
    assert.equal(result.quote.url,'https://www.qualityfood.ae/cart/32688359866419:1?storefront=true');
    assert.equal(result.quote.canOpenDirect,false);
  }
  assert.equal(autoPick(row,[{...carrot,kind:'plant'}],{allergies:['Unrecognised']}),null);
  assert.equal(autoPick(row,[{...carrot,kind:'egg'}],{allergies:['Eggs']}),null);
});

test('reviewed lemon bags use a count estimate only if the product is sold by weight',()=>{
  const line={name:'Lemon',unit:'lemons',need:4};
  const bag={...carrot,name:'Lemon Bag 1 kg',kind:'wholeFruit'};
  assert.equal(suggestedPacks(line,bag),1);
  assert.equal(suggestedPacks(line,{...bag,name:'Lemon 500 g'}),2);
  assert.equal(suggestedPacks(line,{...bag,name:'Lemon 500 g 4 pcs'}),1);
  assert.equal(suggestedPacks(line,{...bag,name:'Lime 500 g'}),null);
  assert.equal(suggestedPacks(line,{...bag,kind:null}),null);
});
