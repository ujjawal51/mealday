import test from 'node:test';
import assert from 'node:assert/strict';
import {planRetailWeek} from './retail-week.mjs';

const recipe=(id,ingredient,need)=>({id,family:id,lines:[{key:ingredient,name:ingredient,unit:'g',required:need}]});
const recipes=[recipe('premium','expensive',100),recipe('rice-a','rice',260),recipe('rice-b','rice',260),recipe('unavailable','missing',5)];
const args=(budget,have={})=>({profile:{budget,diet:'Any',allergies:[]},have,
 slots:[{day:0,meal:'dinner'},{day:1,meal:'dinner'}],pools:{dinner:recipes.map(r=>r.id)},candidates:recipes});
const lookup=async name=>({options:name==='missing'?[]:[{name,id:name==='rice'?'11':'12',available:true,
  kind:'plant',packAmounts:{g:500},cents:name==='rice'?2100:42600}]});

test('uses actual whole packs across days, subtracts pantry once, and enforces the last fil',async()=>{
 const preferred={seed:1,signals:{saved:['premium']}};
 const result=await planRetailWeek(args(42),preferred,lookup);
 assert.deepEqual(result.plan.map(s=>s.recipeId).sort(),['rice-a','rice-b']);
 assert.equal(result.subtotal,4200);
 await assert.rejects(planRetailWeek(args(41.99),preferred,lookup),e=>e.status===422);
 assert.equal((await planRetailWeek(args(21,{rice:20}),preferred,lookup)).subtotal,2100);
 assert.equal((await planRetailWeek(args(20,{rice:520}),preferred,lookup)).subtotal,0);
 // A merchant outage on other recipes cannot invalidate a fully stocked week.
 assert.equal((await planRetailWeek(args(20,{rice:520}),preferred,async()=>{throw Error('offline');})).subtotal,0);
});
test('includes extra groceries and rejects unavailable or unverified baskets',async()=>{
 await assert.rejects(planRetailWeek(args(42),{extras:[{name:'rice',requiredLabel:'1 pack'}]},lookup),e=>e.status===422);
 await assert.rejects(planRetailWeek(args(425),{},async()=>({options:[]})),e=>e.status===422);
 await assert.rejects(planRetailWeek(args(425),{},async()=>{throw Error('store failed');}),e=>e.status===503);
});
