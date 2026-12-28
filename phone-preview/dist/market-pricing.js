// Shop-specific preferences and optional checkout totals stay on this device.
(()=>{
 'use strict';
 const memory=new Map();
 const read=k=>{try{return memory.has(k)?memory.get(k):localStorage.getItem(k);}catch{return null;}};
 const save=(k,v)=>{memory.set(k,v);try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true;}catch{return false;}};
 let currentOwner;
 function owner(){if(currentOwner)return currentOwner();try{return JSON.parse(localStorage.getItem('mealday.cloud.v1'))?.owner||'guest';}catch{return 'guest';}}
 // Device-only address labels are never sent to the pricing API. The retailer's
 // zone ID, if chosen, is specific to an address, supermarket and emirate.
 const deliveryKey=(p,who=owner())=>'mealday.delivery.v1.'+JSON.stringify([who,p.city]);
 const supported=p=>['LuLu','Carrefour','Nesto','Spinneys','Union Coop','Waitrose','Choithrams'].includes(p?.shop);
 const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ar=()=>document.documentElement.lang==='ar';
 const t=(en,arabic)=>ar()?arabic:en;
 const pinCache=new Map();
 const pinSession=Math.random().toString(36).slice(2);
 function addressBook(p){
  try{
   const data=JSON.parse(read(deliveryKey(p)));
   if(Array.isArray(data?.rows)&&data.rows.every(row=>typeof row?.label==='string'&&typeof row.id==='string'&&row.zones))return data;
  }catch{}
  return {rows:[],active:''};
 }
 function active(p){
  if(!supported(p))return;
  const book=addressBook(p);
  return book.rows.find(a=>a.id===book.active);
 }
 function scope(p){
  const a=active(p);
  if(a)return {delivery:true,locationId:a.zones[p.shop]||''};
  return {branchId:branchId(p)};
 }
 function identity(p){
  const a=active(p);
  return a?'delivery/'+a.id+'/'+(a.zones[p.shop]||''):'';
 }
 function chooseZone(p,id){
  const book=addressBook(p),a=book.rows.find(v=>v.id===book.active);
  if(!a)return;
  a.zones[p.shop]=id;
  save(deliveryKey(p),JSON.stringify(book));
 }
 function addressButton(p,data,loading){
  if(!supported(p))return '';
  const a=active(p),label=a?a.label:t('Set delivery address','حدّد عنوان التوصيل');
  const extra=a?'<small>'+html(p.city)+' · '+(loading?t('Checking prices…','جارٍ التحقق…'):
   data?.matched?data.matched+' '+t('zone prices','أسعار للمنطقة'):data?.locations?.length?t('Choose delivery zone','اختر منطقة التوصيل'):
   data?.pinLookup?t('Tap a price to check your pin','اضغط على السعر للتحقق من موقعك'):t('Tap a price to enter a store quote','اضغط على السعر لإدخال سعر المتجر'))+'</small>':'';
  const zones=a&&data?.locations?.length?'<label class="market-branch">'+t('Delivery zone','منطقة التوصيل')+
   '<select id="delivery-zone"><option value="">'+t('Select checkout zone','اختر منطقة الدفع')+'</option>'+
   data.locations.map(l=>'<option value="'+html(l.id)+'" '+(l.id===a.zones[p.shop]?'selected':'')+'>'+html(l.name)+'</option>').join('')+'</select></label>':'';
  return '<button type="button" class="delivery-link" data-action="delivery-address"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg><span><b data-no-translate>'+html(label)+'</b>'+extra+'</span><span aria-hidden="true">›</span></button>'+zones;
 }
 function editAddress(p,open,dialog,changed){
  const book=addressBook(p),k=deliveryKey(p);
  function draw(){
   open(t('Delivery address','عنوان التوصيل'),p.city+' · '+p.shop,
    '<form class="delivery-form" data-no-translate><div class="address-options">'+
    [['',t('Use catalogue or branch prices','استخدام أسعار المتجر أو الفرع')],...book.rows.map(a=>[a.id,a.label])].map(([id,label])=>
     '<label><input type="radio" name="active" value="'+html(id)+'" '+(id===book.active?'checked':'')+'><span>'+html(label)+'</span></label>').join('')+
    '</div><label class="field">'+t('New address label','اسم عنوان جديد')+
    '<input name="label" class="control" autocomplete="off" maxlength="48" placeholder="'+t('e.g. Home · Dubai Marina','مثال، المنزل · دبي مارينا')+'"></label>'+
    '<p class="subtle">'+t('Labels stay on this device. Use a different label for each address. Only prices for your chosen delivery zone or packs you confirm count.','تُحفظ الأسماء هنا فقط. اختر اسمًا مختلفًا لكل عنوان. يشمل المجموع أسعار المنطقة المختارة والعبوات التي تؤكدها فقط.')+'</p>'+
    '<output role="alert"></output><button type="submit" class="button green wide">'+t('Apply','تطبيق')+'</button>'+
    (book.active?'<button type="button" class="button ghost wide" data-remove>'+t('Forget current address','حذف العنوان الحالي')+'</button>':'')+'</form>');
   const form=dialog.querySelector('.delivery-form');
   const field=form.elements.namedItem('label');
   function apply(){
    if(k!==deliveryKey(p))return dialog.close();
    save(k,JSON.stringify(book));
    dialog.close();changed();
   }
   form.onchange=e=>{if(e.target.name==='active')field.value='';};
   form.onsubmit=e=>{
    e.preventDefault();
    const label=field.value.trim().replace(/\s+/g,' ');
    if(label){
     const row=book.rows.find(a=>a.label.toLowerCase()===label.toLowerCase());
     if(!row&&book.rows.length>=10){form.querySelector('output').textContent=t('Remove an address first.','احذف عنوانًا أولاً.');return;}
     if(!row){
      const bits=crypto.getRandomValues(new Uint32Array(4));
      book.active=Array.from(bits,n=>n.toString(16).padStart(8,'0')).join('');
     }else book.active=row.id;
     if(!row)book.rows.push({id:book.active,label,zones:{}});
    }else book.active=form.elements.active.value;
    apply();
   };
   const remove=form.querySelector('[data-remove]');
   if(remove)remove.onclick=()=>{
    if(!confirm(t('Forget this address and its saved prices?', 'هل تريد حذف هذا العنوان وأسعاره؟')))return;
    const id=book.active;
    book.rows=book.rows.filter(a=>a.id!==id);book.active='';
    pinCache.delete(id);
    try{
     const pk='mealday.local-packs.v1.'+owner();
     const entries=JSON.parse(localStorage.getItem(pk)||'{}');
     for(const item of Object.keys(entries))if(item.includes('delivery/'+id+'/'))delete entries[item];
     localStorage.setItem(pk,JSON.stringify(entries));
     if(read(receiptKey())?.includes(id))save(receiptKey(),null);
    }catch{}
    apply();
   };
  }
  draw();
 }
 function clearAddresses(who){
  for(const city of ['Dubai','Abu Dhabi','Sharjah','Ajman','Ras Al Khaimah','Fujairah','Umm Al Quwain'])save(deliveryKey({city},who),null);
  pinCache.clear();save('mealday.receipt.v1.'+who,null);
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
  const a=active(p);
  if(!a)return;
  const previous=pinCache.get(a.id);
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
   // Prevent mixing two delivery pins on the same shopping list.
   const pin=pinCache.get(a.id);
   if(pin&&(pin.lat!==lat||pin.lon!==lon)){out.textContent=t('Add another address for a different pin.','أضف عنوانًا آخر للموقع الجديد.');return;}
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
      pinCache.set(a.id,{lat,lon});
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
  (destination?'<p class="subtle">'+t('Set this address at the supermarket, then enter its checkout pack price.','اختر هذا العنوان لدى المتجر، ثم أدخل سعر العبوة عند الدفع.')+'</p>'+
   (p.shop!=='LuLu'?'<a class="lulu-check-link" target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">'+t('Open ','افتح ')+esc(p.shop)+' ↗</a>':''):'')+
  (p.shop==='LuLu'?'<a class="lulu-check-link" href="'+esc(selected?.url||'https://gcc.luluhypermarket.com/en-ae/list/?search_text='+encodeURIComponent(item.name.replace(/\([^)]*\)/g,'').trim()))+'" target="_blank" rel="noopener noreferrer">'+(selected?'View pack at LuLu':'Check price at LuLu')+' ↗</a>':'')+
  (selected?'<p>'+esc(selected.name)+' · AED '+priceMoney(selected.price)+'<br>'+esc(online.source||'ReefAPI')+' · '+esc(priceDate(online.checkedAt))+'<br>Online price. Confirm your delivery area at checkout.</p>':'')+
  '<label class="field">Pack size ('+esc(item.unit)+')<input class="control" type="number" name="pack" min="0.001" step="0.001" max="1000000" inputmode="decimal" value="'+esc(pack)+'" required></label>'+
  '<label class="field">Price per pack (AED)<input class="control" type="number" name="price" min="0.01" step="0.01" max="100000" inputmode="decimal" placeholder="0.00" value="'+price+'" required></label>'+
  '<p class="subtle">Saved on this device for 24 hours.'+(onlineView?' Personal prices are excluded from the LuLu online subtotal.':'')+'</p>'+
  '<button type="submit" class="button green wide">Save my price</button>'+
  (local?button('Remove my price','clear-pack','ghost wide'):'')+
  (onlineView&&window.MealdayLuluPrices?.canSearch()?button('Find LuLu product','lookup-pack','ghost wide'):'')+'</form>');
 const form=dialog.querySelector('#pack-editor');
 if(destination&&pin)pinTools(p,form,item,current,choice=>savePacks([choice]));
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
 window.MealdayPricing={setOwner:get=>{currentOwner=get;},edit,editAddress,addressButton,active,identity,scope,chooseZone,deliveryTotal,copyForDelivery,pinSession,clearAddresses,branchId,controls,summary,fields,matches,
  select:(p,id)=>save(key(p),id||null),
  remember:(s,location,total)=>save(receiptKey(),JSON.stringify({at:Date.now(),total,signature:signature(s,location)})),
  forget:()=>save(receiptKey(),null)};
})();
