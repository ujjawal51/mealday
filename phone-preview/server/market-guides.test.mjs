import test from 'node:test';
import assert from 'node:assert/strict';
import {ministryRows,guide,addGuides,basketRows} from './market-guides.mjs';
const html='<span>Last Updated: <span class="ms-1">Dec 25, 2026 | 12:00 AM</span><thead><th><span class="truncate-th">Spinneys</span></th><th><span class="truncate-th">Carrefour hypermarket</span></th></thead><tr data-category="Basmati Rice"><td>1</td><td>Rice</td><td>KG</td><td></td><td><span class="badge-num">23.70 AED</span><span class="badge-num">5.00 KG</span></td></tr>';
const now=Date.parse('2026-12-26T10:00:00Z'),input={city:'Dubai',shop:'Carrefour'},item={key:'rice',need:5001,unit:'g'};
test('national table uses pack price, preserves blank columns and rejects layout drift',()=>{
 const rows=ministryRows(html);
 assert.equal(rows.length,1);
 assert.equal(guide(rows,input,item,now).subtotal,47.4);
 assert.equal(guide(rows,input,{...item,need:500},now).subtotal,23.7);
 assert.equal(guide(rows,input,item,now).date,'2026-12-25');
 for(const bad of [html.replace('5.00 KG','5.00 L'),html.replace('<td></td>',''),html.replace('AED','USD')])assert.deepEqual(ministryRows(bad),[]);
 for(const bad of [{shop:'LuLu'},{locationId:'branch'}])assert.equal(guide(rows,{...input,...bad},item,now),undefined);
 for(const t of [now-2*86400000,now+2*86400000])assert.equal(guide(rows,input,item,t),undefined);
 assert.equal(guide(rows,input,{...item,unit:'ml'},now),undefined);
 const quote={items:[{status:'no-reviewed-match'}],matched:0,locations:[],recordedSubtotal:null};
 addGuides(quote,{...input,items:[item]},rows,now);
 assert.equal(quote.items[0].guide.packs,2);assert.equal(quote.recordedSubtotal,null);assert.equal(quote.matched,0);
});
test('Dubai index is location restricted, requires pack and stock and expires',()=>{
 const offer={store:'ae_waitrose',packSize:'1 kg',matchedName:'Example Basmati Rice 1kg',inStock:true,stockState:'in_stock',url:'https://www.waitrose.ae/example',shelfPrice:12.55,fetchedAt:new Date(now).toISOString()};
 const parse=patch=>basketRows({country:'AE',currency:'AED',region:'Dubai',items:[{id:'ae-basmati-rice-1kg',offers:{ae_waitrose:{...offer,...patch}}}]});
 const req={shop:'Waitrose',city:'Dubai'};
 assert.equal(guide(parse(),req,item,now).subtotal,75.3);
 assert.equal(guide(parse(),{...req,city:'Sharjah'},item,now),undefined);
 assert.equal(guide(parse(),req,item,now+7*86400000),undefined);
 for(const patch of [{inStock:false},{packSize:'2 kg'},{url:'https://www.waitrose.ae.invalid/'}])assert.deepEqual(parse(patch),[]);
});
