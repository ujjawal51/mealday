// Shop-specific preferences and optional checkout totals stay on this device.
(()=>{
 'use strict';
 const memory=new Map();
 const read=k=>{try{return memory.has(k)?memory.get(k):localStorage.getItem(k);}catch{return null;}};
 const save=(k,v)=>{memory.set(k,v);try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true;}catch{return false;}};
 function owner(){try{return JSON.parse(localStorage.getItem('mealday.cloud.v1'))?.owner||'guest';}catch{return 'guest';}}
 const key=p=>'mealday.branch.v1.'+JSON.stringify([owner(),p?.shop,p?.city]);
 function branchId(p){
  const v=read(key(p));
  return v&&/^\d{1,6}$/.test(v)?v:undefined;
 }
 function controls(b,esc){
  if(!b?.choices?.length)return '';
  const date=b.checkedAt?new Date(b.checkedAt).toLocaleDateString('en-GB',{timeZone:'Asia/Dubai',day:'numeric',month:'short'}):'';
  const online=b.shop==='LuLu'?'<option value="">LuLu UAE online</option>':'';
  const caption=!b.id?'Online catalogue':date?'Branch estimate · '+date:'No recent branch prices';
  return '<label class="market-branch"><span>'+esc(b.city)+' · '+esc(caption)+'</span>'+
    '<select aria-label="Price branch" id="market-branch">'+online+b.choices.map(o=>'<option value="'+esc(o.id)+'" '+(o.id===b.id?'selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label>';
 }
 // A receipt belongs to a full list, never to another week, shopper or store.
 const receiptKey=()=> 'mealday.receipt.v1.'+owner();
 const signature=(s,location)=>JSON.stringify([s.profile.shop,s.profile.city,branchId(s.profile),location,
  s.result?.plan?.map(p=>[p.recipeId,p.day,p.meal]),s.result?.items?.map(i=>[i.key,i.name,i.unit,i.need]),
  s.extraGroceries?.map(i=>[i.id,i.name,i.quantity])]);
 // A rearrangement keeps the same recipes, occupied slots and item quantities.
 function sameBasket(a,b){
  if(a===b)return true;
  const canonical=str=>{
   const parts=JSON.parse(str),plan=parts[4];
   if(!Array.isArray(plan))return str;
   parts[4]=[plan.map(x=>x[0]).sort(),plan.map(x=>[x[1],x[2]]).sort()];
   return JSON.stringify(parts);
  };
  return canonical(a)===canonical(b);
 }
 function receipt(s,location){
  try{
   const r=JSON.parse(read(receiptKey()));
   if(r&&sameBasket(r.signature,signature(s,location))&&r.at<=Date.now()&&Date.now()-r.at<7*86400000&&
     Number.isSafeInteger(r.total)&&r.total>=0&&r.total<=6000000)return r;
  }catch{}
 }
 function fields(s,location){
  const r=receipt(s,location);
  return '<label class="market-save"><input type="checkbox" name="saveTotal"> Use this full checkout total in My Week on this device for 7 days</label>'+
   (r?'<button class="button ghost wide" type="button" data-action="forget-total">Remove saved total · AED '+(r.total/100).toFixed(2)+'</button>':'');
 }
 function summary(s,location,data,groceryTotal){
  const r=receipt(s,location);
  if(r)return ['Your checkout · incl. fees',r.total/100,{actual:true}];
  const rows=s.result?.items?.filter(i=>i.packs>0)||[];
  const branch=branchId(s.profile);
  if(data?.branch?.validUntil&&Date.parse(data.branch.validUntil)<=Date.now())
   return ['Recheck prices in Grocery list',null,{partial:true}];
  const bought=rows.some(i=>s.checked.includes(i.key))||s.extraGroceries?.some(i=>i.checked);
  const shop=s.profile.shop;
  if(data?.branch?.id||data?.matched||shop==='LuLu'){
   const [label,cents]=groceryTotal(null);
   if(cents!=null){
    const ratio=label.match(/(\d+)\/(\d+) priced/);
    const partial=bought||(ratio?ratio[1]!==ratio[2]:/subtotal/i.test(label));
    const title=ratio?ratio[0]:data?.branch?.id?'Branch + estimates':'Grocery estimate';
    return [shop+' · '+(bought?'Remaining · ':'')+title,cents/100,{partial}];
   }
  }
  if(rows.some(i=>i.onlineExpiry)){
   if(shop!=='LuLu'||branch||rows.some(i=>i.onlineExpiry&&!(Date.parse(i.onlineExpiry)>Date.now())))
    return ['Recheck prices in Grocery list',null,{partial:true}];
   return ['LuLu · online + estimates',s.result.total,{}];
  }
  if(rows.some(i=>i.branchReference)){
   if(s.result.storeBudget?.shop!==shop||s.result.storeBudget?.city!==s.profile.city||
    rows.some(i=>i.branchReference&&(!(Date.parse(i.branchExpiry)>Date.now())||(branch&&branch!==i.branchReference)||(shop==='LuLu'&&!branch))))
      return ['Recheck prices in Grocery list',null,{partial:true}];
   return [shop+' · branch estimate',s.result.total,{note:s.result.storeBudget?.locationName}];
  }
 }
 async function matches(items,profile,data,vegetables){
  const restricted=profile.allergies?.some(a=>a&&a!=='None');
  const {staples}=await import('/lulu-rules.js').catch(()=>({staples:new Map()}));
  return items.map(i=>i.cataloguePack?{...i,pack:i.cataloguePack}:i).filter(i=>{
   if(!data.items.some(l=>l.key===i.key&&l.status==='no-reviewed-match'))return false;
   const s=staples.get(i.key);
   if(s)return !restricted&&s.unit===i.unit&&s.name===i.name&&s.pack===i.pack;
   return vegetables.get(i.key)?.test(i.name)&&(i.key==='lemon'?i.unit==='lemons'&&i.pack===3:i.unit==='g'&&i.pack===(i.key==='onion'?1000:500));
  });
 }
 window.MealdayPricing={branchId,controls,summary,fields,matches,
  select:(p,id)=>save(key(p),id||null),
  remember:(s,location,total)=>save(receiptKey(),JSON.stringify({at:Date.now(),total,signature:signature(s,location)})),
  forget:()=>save(receiptKey(),null)};
})();
