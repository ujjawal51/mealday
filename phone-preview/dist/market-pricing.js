// Shop-specific preferences and optional checkout totals stay on this device.
(()=>{
 'use strict';
 const memory=new Map();
 const read=k=>{try{return memory.has(k)?memory.get(k):localStorage.getItem(k);}catch{return null;}};
 const save=(k,v)=>{memory.set(k,v);try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true;}catch{return false;}};
 let currentOwner;
 function owner(){if(currentOwner)return currentOwner();try{return JSON.parse(localStorage.getItem('mealday.cloud.v1'))?.owner||'guest';}catch{return 'guest';}}
 // Only an explicit zone selection or a confirmed product at a pin changes the
 // price scope. Never infer either from a past address label or a nearby branch.
 const selections=new Map();
 const selectionKey=p=>JSON.stringify([owner(),p.shop,p.city]);
 const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ar=()=>document.documentElement.lang==='ar';
 const t=(en,arabic)=>ar()?arabic:en;
 const pinSession=Math.random().toString(36).slice(2);
 let nextPin=0;
 function active(p){
  const entry=p&&selections.get(selectionKey(p));
  if(entry)return {id:entry.id,locationId:entry.locationId,label:entry.label};
 }
 function scope(p){
  const selected=active(p);
  return selected?{delivery:true,locationId:selected.locationId}:{branchId:branchId(p)};
 }
 function identity(p){return active(p)?.id||'';}
 function chooseZone(p,id,label){
  const key=selectionKey(p);
  if(id)selections.set(key,{id:'zone/'+id,locationId:id,label});
  else selections.delete(key);
 }
 function zoneControl(p,data){
  const selected=active(p),zones=data?.delivery?data.locations:data?.deliveryZones;
  if(!selected&&!zones?.length)return '';
  const options=(zones||[]).map(l=>'<option value="'+html(l.id)+'" '+(l.id===selected?.locationId?'selected':'')+'>'+html(l.name)+'</option>').join('');
  const current=selected&&!zones?.some(l=>l.id===selected.locationId)?
   '<option disabled selected>'+html(selected.label)+'</option>':'';
  return '<label class="market-branch">'+t('Prices for','الأسعار بحسب')+
   '<select id="delivery-zone"><option value="">'+t('Catalogue or branch','الكتالوج أو الفرع')+'</option>'+current+options+'</select></label>';
 }
 function clearPrices(who){
  // Account deletion also clears address books left by older app versions.
  for(const city of ['Dubai','Abu Dhabi','Sharjah','Ajman','Ras Al Khaimah','Fujairah','Umm Al Quwain'])save('mealday.delivery.v1.'+JSON.stringify([who,city]),null);
  selections.clear();save('mealday.receipt.v1.'+who,null);
 }
 function deliveryTotal(rows,extras,checked,find){
  const left=rows.filter(i=>!checked.includes(i.key)),count=left.length+extras.filter(i=>!i.checked).length;
  const lines=left.map(find).filter(v=>Number.isFinite(v?.subtotal));
  return ['Subtotal · '+lines.length+'/'+count+' priced',lines.length?lines.reduce((c,r)=>c+Math.round(r.subtotal*100),0):null];
 }
 function copyForDelivery(data){
  return data?.matched?t('Dated delivery-zone prices. Confirm stock and fees at checkout.','أسعار منطقة التوصيل حسب وقت التحقق. تأكد من المخزون والرسوم عند الدفع.'):
   data?.pinLookup?t('Tap an item price to check your delivery pin.','اضغط على سعر المنتج للتحقق من موقع التوصيل.'):t('No confirmed zone price yet. Tap a price and enter the pack shown at your retailer’s checkout.','لم يتأكد سعر المنطقة بعد. اضغط على السعر وأدخل سعر العبوة الظاهر عند الدفع.');
 }
 function pinTools(p,form,item,current,accept){
  const key=selectionKey(p),previous=selections.get(key)?.pin;
  const host=document.createElement('section');host.className='pin-tools';
  host.innerHTML='<details><summary>'+t('Find packs at delivery pin','ابحث عن عبوات عند موقع التوصيل')+'</summary>'+
   '<p>'+t('Checking shares the delivery coordinates and product with QuickCommerceAPI. Check the exact pack and label before selecting. Prices expire in 5 minutes.','عند التحقق، تتم مشاركة الإحداثيات واسم المنتج مع خدمة التسعير. تحقق من العبوة والملصق. تنتهي الأسعار بعد 5 دقائق.')+'</p>'+
   '<div class="pin-inputs"><label>'+t('Latitude','خط العرض')+'<input class="control" inputmode="decimal" placeholder="25.08" autocomplete="off" value="'+(previous?.lat??'')+'"></label>'+
   '<label>'+t('Longitude','خط الطول')+'<input class="control" inputmode="decimal" placeholder="55.14" autocomplete="off" value="'+(previous?.lon??'')+'"></label></div>'+
   '<button type="button" data-gps class="button ghost wide">'+t('Use current location','استخدم موقعي الحالي')+'</button>'+
   '<button type="button" data-check class="button green wide">'+t('Check prices at this pin','تحقق من أسعار الموقع')+'</button><output role="status"></output><div class="pin-offers"></div></details>';
  form.prepend(host);
  const [latitude,longitude]=host.querySelectorAll('input'),out=host.querySelector('output'),list=host.querySelector('.pin-offers'),go=host.querySelector('[data-check]');
  const usable=()=>host.isConnected&&form.closest('dialog')?.open&&current();
  const gps=host.querySelector('[data-gps]');
  gps.hidden=!navigator.geolocation;
  let run=0;
  const reset=()=>{++run;list.replaceChildren();out.textContent='';go.disabled=false;};
  host.oninput=reset;
  gps.onclick=()=>navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!usable())return;
   reset();latitude.value=coords.latitude.toFixed(5);longitude.value=coords.longitude.toFixed(5);
  },()=>{if(usable())out.textContent=t('Enter the delivery coordinates manually.','أدخل إحداثيات التوصيل يدويًا.');},{enableHighAccuracy:true,timeout:10000});
  go.onclick=async()=>{
   if(!usable())return;
   reset();
   const lat=Number(latitude.value),lon=Number(longitude.value),id=run;
   if(!(lat>=22.6&&lat<=26.2&&lon>=51.4&&lon<=56.5)){out.textContent=t('Check the UAE coordinates.','تحقق من الإحداثيات.');return;}
   // A search alone must not switch the list to another price scope.
   go.disabled=true;out.textContent=t('Checking…','جارٍ التحقق…');
   try{
    const account=await fetch('/api/account',{cache:'no-store'}).then(r=>r.json());
    if(!usable()||run!==id)return;
    if(!account.user||!account.csrf){out.textContent=t('Sign in to check pin prices.','سجّل الدخول للتحقق من الأسعار.');return;}
    const response=await fetch('/api/supermarkets/pin-prices',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','X-CSRF-Token':account.csrf},
     body:JSON.stringify({lat,lon,item:item.key,shop:p.shop,consent:true})});
    const result=await response.json();
    if(!usable()||run!==id)return;
    if(!response.ok||result.item!==item.key||result.shop!==p.shop)throw Error();
    out.textContent=result.choices.length?t('Select your exact pack','اختر العبوة المطابقة'):t('No matching pack. Check at the store.','لا توجد عبوة مطابقة.');
    for(const c of result.choices){
     const b=document.createElement('button');b.type='button';b.textContent=c.name+' · '+c.pack+' '+item.unit+' · AED '+c.price.toFixed(2);
     b.onclick=()=>{
      if(!usable()||run!==id)return;
      if(!(Date.parse(result.validUntil)>Date.now())){reset();out.textContent=t('Price expired. Check again.','انتهت صلاحية السعر. تحقق مجددًا.');return;}
      if(previous?.lat!==lat||previous?.lon!==lon){
       // A new pin gets a separate subtotal. Coordinates stay in this tab.
       selections.set(key,{id:'pin/'+pinSession+'/'+(++nextPin),locationId:'',label:t('Selected pin','الموقع المحدد'),pin:{lat,lon}});
      }
      accept({item,pack:c.pack,price:c.price,offer:{session:pinSession,name:c.name,id:c.id,expires:Date.parse(result.validUntil)}});
     };
     list.append(b);
    }
   }catch{if(usable()&&run===id)out.textContent=t('Pin price unavailable. Try again later.','السعر غير متاح. حاول لاحقًا.');}
   finally{if(usable()&&run===id)go.disabled=false;}
  };
 }

function edit({item,local,p,current,onlineView,pin,link,dialog,openDialog,priceMoney,priceDate,esc,button,savePacks}){
 const destination=active(p);
 const price=local&&!local.offer?priceMoney(local.cents/100):'';
 const online=onlineView?window.MealdayLuluPrices?.choice(item.key):null;
 const selected=online?.quote||online?.choosePacks?online.products[0]:null;
 const pack=local?.pack??(online?.quote&&!online.choosePacks?selected.pack?.quantity:null)??item.pack;
 openDialog(item.name, p.shop+' · '+p.city+(destination?' · '+destination.label:''),
  '<form id="pack-editor">'+
  (destination&&p.shop!=='LuLu'?'<a class="lulu-check-link" target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">'+t('Open ','افتح ')+esc(p.shop)+' ↗</a>':'')+
  (p.shop==='LuLu'?'<a class="lulu-check-link" href="'+esc(selected?.url||'https://gcc.luluhypermarket.com/en-ae/list/?search_text='+encodeURIComponent(item.name.replace(/\([^)]*\)/g,'').trim()))+'" target="_blank" rel="noopener noreferrer">'+(selected?'View pack at LuLu':'Check price at LuLu')+' ↗</a>':'')+
  (selected?'<p>'+esc(selected.name)+' · AED '+priceMoney(selected.price)+'<br>'+esc(online.source||'ReefAPI')+' · '+esc(priceDate(online.checkedAt))+'<br>Online price. Confirm your delivery area at checkout.</p>':'')+
  '<label class="field">Pack size ('+esc(item.unit)+')<input class="control" type="number" name="pack" min="0.001" step="0.001" max="1000000" inputmode="decimal" value="'+esc(pack)+'" required></label>'+
  '<label class="field">Price per pack (AED)<input class="control" type="number" name="price" min="0.01" step="0.01" max="100000" inputmode="decimal" placeholder="0.00" value="'+price+'" required></label>'+
  '<p class="subtle">Saved on this device for 24 hours.'+(onlineView?' Personal prices are excluded from the LuLu online subtotal.':'')+'</p>'+
  '<button type="submit" class="button green wide">Save my price</button>'+
  (local?button('Remove my price','clear-pack','ghost wide'):'')+
  (onlineView&&window.MealdayLuluPrices?.canSearch()?button('Find LuLu product','lookup-pack','ghost wide'):'')+'</form>');
 const form=dialog.querySelector('#pack-editor');
 if(pin)pinTools(p,form,item,current,choice=>savePacks([choice]));
 form.onsubmit=e=>{e.preventDefault();if(current())savePacks([{item,price:form.elements.price.valueAsNumber,pack:form.elements.pack.valueAsNumber}]);else dialog.close();};
 const clear=form.querySelector('[data-action="clear-pack"]'),lookup=form.querySelector('[data-action="lookup-pack"]');
 if(clear)clear.onclick=()=>{if(current())savePacks([{item,price:null}]);};
 if(lookup)lookup.onclick=()=>{dialog.close();if(current())window.MealdayLuluPrices?.open(item);};
}

 const key=p=>'mealday.branch.v1.'+JSON.stringify([owner(),p?.shop,p?.city]);
 function branchId(p){
  if(active(p))return undefined;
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
 const signature=(s,location)=>JSON.stringify([s.profile.shop,s.profile.city,branchId(s.profile),identity(s.profile)||location,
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
  const destination=active(s.profile);
  if(r)return ['Your checkout · incl. fees',r.total/100,{actual:true}];
  if(destination){
   const [label,cents]=groceryTotal(null),ratio=label.match(/(\d+)\/(\d+) priced/);
   const partial=!ratio||ratio[1]!==ratio[2]||s.result?.items?.some(i=>i.packs>0&&s.checked.includes(i.key))||s.extraGroceries?.some(i=>i.checked);
   return [destination.label+' · '+(ratio?.[0]||'Check prices'),cents===null?null:cents/100,{partial,delivery:true}];
  }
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
 window.MealdayPricing={setOwner:get=>{currentOwner=get;},edit,zoneControl,active,identity,scope,chooseZone,deliveryTotal,copyForDelivery,pinSession,clearPrices,branchId,controls,summary,fields,matches,
  select:(p,id)=>save(key(p),id||null),
  remember:(s,location,total)=>save(receiptKey(),JSON.stringify({at:Date.now(),total,signature:signature(s,location)})),
  forget:()=>save(receiptKey(),null)};
})();
