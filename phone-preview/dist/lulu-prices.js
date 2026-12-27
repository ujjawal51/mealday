// LuLu product lookup is separate from Mealday's generic grocery estimates.
(()=>{
 'use strict';
 // Retailer CDN photos indexed by the numeric product ID, never by a generic ingredient name.
 const productImages={
  "18558": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151282/21ca3441-41d4-4094-9e88-de02b6a8f39a_size256_cropCenter.jpg",
  "18574": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151300/96e9809f-7585-43b9-a901-b4b9c5fe154e_size256_cropCenter.jpg",
  "18584": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151287/fdfe3c83-8101-4a59-a9b2-e4ca10108121_size256x256.jpg",
  "18587": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151277/1a845ebb-cc3d-4cde-b775-fc40b4fd4335_size256_cropCenter.jpg",
  "18652": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151188/40731652-6590-4443-a875-7278a56188b0_size256x256.jpg",
  "18796": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/151145/cdd37573-8241-4d03-b530-5c21548b3ce2_size256_cropCenter.jpg",
  "19001": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/146192/2e555051-03d2-47e9-bd9a-f026da57b680_size256x256.jpg",
  "303991": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/150734/9394491b-e83e-46a1-814b-6efad55dfb48_size256x256.jpg",
  "372444": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/150875/f2be79fb-1e85-46bc-a896-513ddc294e26_size256x256.jpg",
  "376689": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/150864/21e13b22-b2d2-4c1d-a586-8ab5e0c1a412_size256x256.jpg",
  "520922": "https://bf1af2.akinoncloudcdn.com/products/2024/10/01/145504/08b3efe7-86a7-4ef2-ba4e-52d053a85f99_size256x256.jpg"
};
 const thumbnails=new WeakMap();
 function updateImage(row,p){
  const original=row.querySelector('.ingredient-image:not(.lulu-photo)');
  if(!original)return;
  let thumb=thumbnails.get(row);
  const sku=p?.url?.match(/^https:\/\/gcc\.luluhypermarket\.com\/en-ae\/(?:[^?#]+\/)?p\/(\d+)(?:-ea)?\/?(?:[?#]|$)/i)?.[1];
  const url=productImages[sku];
  if(thumb&&thumb.dataset.sku!==sku){thumb.remove();thumbnails.delete(row);thumb=null;}
  if(!url){original.hidden=false;original.classList.remove('replaced-thumb');return;}
  if(thumb){if(thumb.dataset.done==='ok')original.classList.add('replaced-thumb');return;}
  thumb=new Image(96,96);thumb.className='ingredient-image lulu-photo';thumb.alt=p.name;thumb.dataset.sku=sku;thumb.hidden=true;
  thumb.referrerPolicy='no-referrer';thumb.decoding='async';thumb.loading='eager';
  thumb.onload=()=>{if(thumb.dataset.done==='failed'||!thumb.isConnected)return;thumb.dataset.done='ok';original.classList.add('replaced-thumb');thumb.hidden=false;};
  thumb.onerror=()=>{thumb.dataset.done='failed';thumb.hidden=true;original.classList.remove('replaced-thumb');};
  thumbnails.set(row,thumb);original.after(thumb);thumb.src=url;
 }
 const subscribers=new Set();
 let pricing;
 const lookups=new Map();
 function active(id){
  const choice=choices.get(id);
  return !stale(choice)?choice:null;
 }
 async function check(rows){
  const key=currentKey();
  if(kitchen().profile?.shop!=='LuLu'||!pricing?.eligible())return;
  syncContext(key);
  const requested=rows.filter(r=>!active(r.key)&&!(lookups.get(r.key)?.until>Date.now())).map(({key,unit,need,pack})=>({key,unit,need,pack}));
  if(!requested.length)return;
  // Paint cached hits as they arrive while limiting concurrent public requests.
  const queue=requested.slice();
  async function worker(){
   while(queue.length&&key===currentKey()&&pricing?.eligible())await fetchPacks(queue.splice(0,2),key);
  }
  await Promise.all([worker(),worker()]);
 }
 async function fetchPacks(requested,key){
  const request={pending:true,until:Infinity};
  for(const row of requested)lookups.set(row.key,request);
  schedule();
  try{
   const response=await fetch('/api/supermarkets/lulu-catalogue',{method:'POST',headers:{'Content-Type':'application/json'},
    credentials:'same-origin',body:JSON.stringify({shop:'LuLu',items:requested}),signal:AbortSignal.timeout(30000)});
   if(!response.ok)return;
   const data=await response.json();
   if(currentKey()!==key||!pricing.eligible()){
    for(const row of requested)if(lookups.get(row.key)===request)lookups.delete(row.key);
    return;
   }
   for(const choice of data.items){
    if(lookups.get(choice.key)===request&&!stale(choice)&&!active(choice.key)&&(choice.quote||choice.choosePacks)&&choice.products?.[0]?.currency==='AED'){
     choices.set(choice.key,choice);
     lookups.delete(choice.key);
    }
   }
  }catch{/* Retain the labelled fallback when the supplier or network is unavailable. */}
  finally{request.pending=false;request.until=Date.now()+60000;schedule();}
 }
 function syncContext(key){
  if(context===key)return;
  context=key;choices.clear();lookups.clear();close();
 }
 const choices=new Map();let context='',sequence=0,provider=null,expiryTimer,scheduled=false;
 const node=(tag,copy,cls)=>{const e=document.createElement(tag);if(copy!==undefined)e.textContent=copy;if(cls)e.className=cls;return e;};
 const setText=(element,value)=>{if(element&&element.textContent!==value)element.textContent=value;};
 const money=value=>'AED '+Number(value).toFixed(2);
 const date=value=>new Date(value).toLocaleString('en-AE',{timeZone:'Asia/Dubai'});
 function kitchen(){try{return JSON.parse(localStorage.getItem('mealday.android.v1'))||{};}catch{return {};}}
 function owner(){try{return JSON.parse(localStorage.getItem('mealday.cloud.v1'))?.owner||'';}catch{return '';}}
 function items(){return (kitchen().result?.items||[]).filter(i=>i.packs>0);}
 function currentKey(){const k=kitchen();return JSON.stringify([owner(),k.profile?.shop,k.profile?.city,window.MealdayPricing?.branchId(k.profile),items().map(i=>[i.key,i.name,i.need,i.have||0,i.unit])]);}
 function close(){sequence++;const d=document.getElementById('lulu-product-dialog');if(d){d.close();d.remove();}}
 function stale(choice){return !choice||!(Date.parse(choice.validUntil)>Date.now());}
 function selectPacks(choice,info){
  const product=choice.products[0],limit=Math.min(99,product.stock??99,product.maxOrderQuantity??99);
  const select=node('select',undefined,'lulu-pack-count');
  select.setAttribute('aria-label','Choose packs of '+product.name);
  select.append(new Option('Choose packs',''));
  for(let qty=1;qty<=limit;qty++)select.append(new Option(qty+' × '+product.packLabel,String(qty)));
  select.value=choice.quote?String(choice.quote.packs):'';
  select.onchange=()=>{
   if(context!==currentKey()||active(choice.key)!==choice)return;
   const n=Number(select.value);
   if(!Number.isInteger(n)||n<0||n>limit)return;
   choice.quote=n?{packs:n,subtotal:n*Math.round(product.price*100)/100}:null;
   schedule();
  };
  info.append(select);
 }
 function render(){
  syncContext(currentKey());
  let expired=false;
  for(const [id,value] of choices)if(stale(value)){
   choices.delete(id);
   if(value.source)expired=true;
  }
  if(expired&&document.visibilityState!=='hidden')pricing?.refresh?.();
  clearTimeout(expiryTimer);if(choices.size)expiryTimer=setTimeout(()=>schedule(),Math.max(1,Math.min(...[...choices.values()].map(c=>Date.parse(c.validUntil)))-Date.now()+20));
  if(document.body.dataset.view!=='shopping'||kitchen().profile?.shop!=='LuLu'||!pricing?.eligible()){document.getElementById('lulu-price-panel')?.remove();return;}
  const base=document.querySelector('.store-prices');if(!base)return;
  let panel=document.getElementById('lulu-price-panel');
  if(!panel){
   panel=node('section',undefined,'surface-card store-prices');panel.id='lulu-price-panel';panel.setAttribute('aria-label','LuLu UAE online prices');
   panel.append(node('h2','LuLu UAE online prices'),node('p','Prices for your delivery area and final checkout are not verified.'));
   panel.append(node('p',undefined,'lulu-connection'));panel.append(node('p',undefined,'lulu-selected-total'));base.after(panel);
  }
  const connection=!owner()?'Sign in to search for other LuLu products.':provider===null?'Checking price connection…':provider.configured?'Product lookup configured. Choose a product below.':'LuLu price lookup is not configured.';
  if(panel.querySelector('.lulu-connection').textContent!==connection)panel.querySelector('.lulu-connection').textContent=connection;
  const remaining=items().filter(i=>!kitchen().checked?.includes(i.key));
  const selected=remaining.map(i=>active(i.key)).filter(c=>c?.quote);
  const count=remaining.length+(kitchen().extraGroceries||[]).filter(i=>!i.checked).length;
  const total=selected.reduce((sum,c)=>sum+Math.round(c.quote.subtotal*100),0)/100;
  setText(panel.querySelector('.lulu-selected-total'),selected.length?money(total)+' · '+selected.length+' of '+count+' items priced.':'No LuLu products priced yet.');
  const head=document.querySelector('.shopping-head'),caption=head?.querySelector('.section-caption'),headline=head?.querySelector('strong');
  if(caption&&headline&&pricing?.catalogue()){
   setText(caption,'LuLu UAE online subtotal');
   setText(headline,selected.length?money(total):'—');
   let note=head.querySelector('.lulu-total-note');
   if(!note){note=node('p',undefined,'subtle lulu-total-note');head.append(note);}
   setText(note,selected.length+' of '+count+' items priced. Only matched online packs are included.');
  }
  for(const input of document.querySelectorAll('input[data-grocery]')){
   const id=input.dataset.grocery,item=items().find(i=>i.key===id),host=input.closest('.priced-grocery-item');if(!item||!host)continue;
   const choice=active(id),primary=host.querySelector('.basket-row .price'),originalRecord=host.querySelector('.store-product-record:not(.lulu-ingredient)');
   const packChoice=choice?.choosePacks,product=(choice?.quote||packChoice)&&choice.products[0];
   updateImage(host,product);
   if(primary){
    if(!primary.dataset.luluOriginal){primary.dataset.luluOriginal=primary.textContent;primary.dataset.originalSource=primary.dataset.source;}
    primary.classList.toggle('lulu-primary-price',!!product);
    if(product){
     primary.dataset.source='LuLu UAE';
     const amount=money(choice.quote?.subtotal??product.price);
     const source=choice.quote?'LuLu UAE':'Per '+product.packLabel;
     const expected=source+amount;
     if(primary.textContent!==expected)primary.replaceChildren(node('small',source,'lulu-price-source'),node('span',amount));
     if(!primary.dataset.originalLabel)primary.dataset.originalLabel=primary.getAttribute('aria-label')||'';
     primary.setAttribute('aria-label','Edit '+item.name+' price, '+source+' '+amount);
    }else{primary.dataset.source=primary.dataset.originalSource;setText(primary,primary.dataset.luluOriginal);if(primary.dataset.originalLabel)primary.setAttribute('aria-label',primary.dataset.originalLabel);}
   }
   const state=lookups.get(id);
   let info=host.querySelector('.lulu-pack-info');
   if(product||state){
    if(!info){info=node('div',undefined,'lulu-pack-info');host.querySelector('.basket-row').append(info);}
    if(product){
     const time=new Date(choice.checkedAt).toLocaleString('en-GB',{timeZone:'Asia/Dubai',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
     const stamp=(choice.source||'ReefAPI')+' · '+time+' UAE';
     if(info.dataset.url!==product.url||info.dataset.stamp!==stamp){
      const link=node('a',product.name);link.href=product.url;link.target='_blank';link.rel='noopener noreferrer';
      info.replaceChildren(link,node('span',stamp));
      if(!packChoice&&choice.products.length>1)info.append(node('span','Lowest total of '+choice.products.length+' matching packs'));
      if(packChoice)selectPacks(choice,info);
      info.dataset.url=product.url;info.dataset.stamp=stamp;
     }
    }else{
     delete info.dataset.url;setText(info,state.pending?'Checking LuLu…':'LuLu price unavailable');
    }
   }else info?.remove();
   if(originalRecord)originalRecord.hidden=!!product;
   const pack=host.querySelector('.basket-pack'),kind=host.querySelector('.basket-price-kind');
   if(pack){if(!pack.dataset.original)pack.dataset.original=pack.textContent;setText(pack,choice?.quote?choice.quote.packs+' × '+choice.products[0].packLabel:pack.dataset.original);}
   const buy=host.querySelector('.basket-buy-quantity');
   if(buy){
    if(!buy.dataset.original)buy.dataset.original=buy.textContent;
    const packs=choice?.quote?.packs;
    const unitPrice=packs>1&&host.closest('.show-prices')?' · '+money(product.price)+' each':'';
    const detail=packs?(packs>1?packs+' × ':'')+product.packLabel+unitPrice:
     packChoice?'Per '+product.packLabel:buy.dataset.original;
    setText(buy,detail);
   }
   if(kind){if(!kind.dataset.original)kind.dataset.original=kind.textContent;setText(kind,choice?.quote?'LuLu UAE online reference':kind.dataset.original);}
   const version=JSON.stringify([choice?.products[0]?.id,choice?.checkedAt,choice?.quote,!!provider?.configured]);
   let box=host.querySelector('.lulu-ingredient');
   if(box&&box.dataset.version===version)continue;
   box?.remove();box=node('div',undefined,'store-product-record lulu-ingredient');box.dataset.version=version;
   if(choice){
    if(choice.quote&&!item.storeReference)box.append(node('small','Original estimate · '+money(item.cost)+' for '+item.packs+' × '+item.pack+' '+item.unit,'lulu-old-estimate'));
    const p=choice.products[0];
    if(!product){
     const link=node('a',p.name);link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link);
     box.append(node('small',(choice.source||'ReefAPI')+' · '+date(choice.checkedAt)+' UAE'));
    }
    box.append(node('p',choice.quote?choice.quote.packs+' × '+p.packLabel+' = '+money(choice.quote.subtotal)+' · LuLu UAE online':money(p.price)+' per '+p.packLabel+' · pack total unavailable'));
    box.append(node('small',(p.inStock===true?'Reported in stock':p.inStock===false?'Reported out of stock':'Availability unknown')+' · delivery-area availability unverified.'));
    if(!choice.quote&&!packChoice)box.append(node('small','Usable quantity, stock or required product details could not be confirmed. This product is excluded from the selected subtotal.'));
   }
   const button=node('button',choice?'Change / recheck LuLu product':'Find LuLu price','button ghost small');button.type='button';button.disabled=!provider?.configured;button.hidden=!owner();
   button.onclick=()=>open(item);box.append(button);host.append(box);
  }
 }
 function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;render();for(const listener of subscribers)listener();});}
 async function api(path,body){
  const accountResponse=await fetch('/api/account',{credentials:'same-origin',signal:AbortSignal.timeout(10000)}),account=await accountResponse.json();
  if(!accountResponse.ok||!account.user||!account.csrf)throw Error('Sign in to Mealday to check LuLu prices.');
  const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':account.csrf},body:JSON.stringify(body),signal:AbortSignal.timeout(path==='/api/lulu/produce'?30000:20000)});
  const value=await response.json();if(!response.ok)throw Error(value.error||'LuLu price lookup failed.');
  return value;
 }
 function open(item,{manual=false}={}){
  close();const d=node('dialog');d.id='lulu-product-dialog';d.style.cssText='width:min(94vw,520px);max-height:85vh;border:0;border-radius:22px;padding:22px;color:#234336;background:#fff;overflow:auto';
  const title=node('h2','Choose a LuLu product for '+item.name),hint=node('p','Match the ingredient, product and pack. UAE online catalogue prices may differ at your delivery address.');
  const form=node('form'),label=node('label','Search LuLu products'),input=node('input');input.className='control';input.required=true;input.minLength=2;input.maxLength=80;input.value=item.name.replace(/\([^)]*\)/g,'').trim();label.append(input);
  const search=node('button','Search','button green');search.type='submit';const cancel=node('button','Close','button ghost');cancel.type='button';cancel.onclick=close;
  const status=node('p');status.setAttribute('role','status');const results=node('div');results.className='lulu-results';form.append(label,search);d.append(title,hint,form,status,results,cancel);document.body.append(d);d.showModal();
  d.addEventListener('cancel',event=>{event.preventDefault();close();});
  d.addEventListener('click',event=>event.stopPropagation());
  async function lookup(){
   const seq=++sequence,key=context;search.disabled=true;results.replaceChildren();status.textContent='Checking LuLu products…';
   // Never retain a previous selected price when a recheck is unsuccessful.
   choices.delete(item.key);schedule();
   try{
    const response=await api('/api/lulu/search',{query:input.value.trim()});
    if(seq!==sequence||key!==currentKey()||!d.open)return;
    status.textContent=response.products.length?'Choose the exact product. Prices retrieved '+date(response.checkedAt)+' UAE.':'No suitable products returned. Try a simpler product name.';
    for(const product of response.products){
     const card=node('article');card.className='surface-card';card.style.marginBottom='12px';
     const link=node('a',product.name);link.href=product.url;link.target='_blank';link.rel='noopener noreferrer';
     card.append(link,node('p',money(product.price)+' · '+product.packLabel),node('small',product.inStock===true?'Reported in stock':product.inStock===false?'Reported out of stock':'Availability unknown'));
     if(product.badges.length)card.append(node('p',product.badges.join(' · ')));
     const select=node('button','Use this product','button ghost small');select.type='button';
     select.onclick=async()=>{
      if(search.disabled)return;search.disabled=true;for(const b of results.querySelectorAll('button'))b.disabled=true;status.textContent='Rechecking this product…';
      try{
       const remaining=item.need;
       const value=await api('/api/lulu/product',{productId:product.id,need:remaining,unit:item.unit});
       if(seq!==sequence||key!==currentKey()||!d.open)return;
       if(/drained|cooked|edible|desalted|egg- and dairy-free|halal[- ]labelled|boneless sardine fillets/i.test(item.name)){value.quote=null;}
       choices.set(item.key,value);close();schedule();
      }catch(error){if(seq===sequence&&key===currentKey()&&d.open){status.textContent=error.message;for(const b of results.querySelectorAll('button'))b.disabled=false;}}
      finally{search.disabled=false;}
     };
     card.append(select);results.append(card);
    }
   }catch(error){if(seq===sequence&&key===currentKey()&&d.open)status.textContent=error.message;}
   finally{if(seq===sequence)search.disabled=false;}
  }
  form.onsubmit=event=>{event.preventDefault();if(!search.disabled)lookup();};
  if(!manual)lookup();
 }
 window.MealdayLuluPrices={
  choice:key=>context===currentKey()?active(key):null,
  refresh:()=>{
   for(const [id,choice] of choices)if(choice.source&&!choice.choosePacks)choices.delete(id);
   for(const [id,row] of lookups)if(!row.pending)lookups.delete(id);
   schedule();
  },
  canSearch:()=>!!owner()&&!!provider?.configured,
  setPricing:callbacks=>{pricing=callbacks;},
  check,
  personal:key=>kitchen().profile?.shop==='LuLu'?pricing?.personal(key):null,
  configured:()=>provider?.configured,
  open,close,
  subscribe(listener){subscribers.add(listener);return ()=>subscribers.delete(listener);},
 };
 function init(){
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-view']});
  const resume=()=>{if(!document.hidden){schedule();pricing?.refresh?.();}};
  document.addEventListener('visibilitychange',resume);window.addEventListener('focus',resume);
  fetch('/api/lulu/status',{credentials:'same-origin',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():{configured:false}).then(value=>{provider=value;schedule();}).catch(()=>{provider={configured:false};schedule();});schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
