import {mountComparison} from './supermarket-comparison.js?v=delivery1';
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => 'AED '+Number(value).toFixed(2);
const checkedTime = new Intl.DateTimeFormat('en-AE',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'});
const retailerLink = (url,label,css='') => '<a class="'+css+'" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+escape(label)+'</a>';
const luluSearch = name => 'https://gcc.luluhypermarket.com/en-ae/list/?search_text='+encodeURIComponent(name.replace(/\([^)]*\)/g,'').trim());
const quantity = row => row.need==null ? row.quantity : Number(row.need.toFixed(2))+' '+row.unit;

export function mount(host,{retailer,url,rows,extras,profile,back,pricing,online=true,delivery,deliveryLine}){
  const isLulu=retailer==='LuLu'&&online&&!delivery;
  const deliveryText=row=>{
   const item=delivery&&row.key&&deliveryLine?.(row);
   if(!item)return '';
   return (item.offer?.name||item.productName||row.name)+' · '+item.packs+' × '+item.packLabel+' · '+money(item.subtotal)+' · '+
    (item.offer?'At pin':item.productId?'Zone price':'Your price');
  };
  const branch=pricing?.branch?.id?pricing.branch:null;
  const guide=row=>pricing?.items?.find(item=>item.key===row.key)?.guide;
  const matched=rows.map(guide).filter(g=>g?.branchId&&Date.parse(g.validUntil)>Date.now());
  const subtotal=matched.reduce((sum,g)=>sum+Math.round(g.subtotal*100),0)/100;
  const lulu=isLulu?window.MealdayLuluPrices:null;
  host.innerHTML='<header class="sw-header"><button type="button" class="sw-back" aria-label="Back to grocery list">←</button>'+
    '<div><p>'+escape(retailer)+'</p><h1>Shop ingredients</h1></div></header>';
  host.querySelector('.sw-back').onclick=back;
  if(!rows.length&&!extras.length){
    host.insertAdjacentHTML('beforeend','<p class="sw-empty">Your list has no groceries left to buy.</p>');
    return ()=>{};
  }
  host.insertAdjacentHTML('beforeend',
    '<p class="sw-notice">'+(isLulu
      ? 'LuLu UAE catalogue prices are for reference. Set your delivery address and add your items on LuLu to confirm local stock, prices, fees and checkout.'
      : 'Use your list to add the quantities below on '+escape(retailer)+'. Check prices and delivery with the store.')+'</p>'+
    (delivery?'<p class="sw-notice" data-no-translate>'+escape(delivery.label)+' · '+escape(profile.city)+'</p>':'')+
    (branch?'<p class="sw-notice">'+escape(branch.name)+' · '+escape(branch.city)+' · Branch estimates only</p>':'')+
    '<button type="button" class="copy-market">Copy shopping list</button>'+
    ((profile.allergies||[]).some(name=>name!=='None')?'<p class="sw-notice">Review the product’s allergen label before buying.</p>':'')+
    (isLulu?'<p class="sw-progress" role="status"></p>':'')+
    '<div class="sw-retailer-list">'+[...rows,...extras].map((row,index)=>{
      const required=quantity(row),g=guide(row);
      return '<article class="sw-retailer-row"><h2>'+escape(row.name)+'</h2>'+
        (required?'<p class="sw-need">Need '+escape(required)+'</p>':'')+
        (delivery?'<p class="sw-price" data-delivery-row="'+index+'">'+escape(deliveryText(row)||'Check price')+'</p>':'')+
        (branch&&g?.branchId&&Date.parse(g.validUntil)>Date.now()?'<p class="sw-price">'+escape(g.name)+' · '+g.packs+' × '+escape(g.packLabel)+' · Est. '+money(g.subtotal)+'</p><small>'+escape(g.date)+' · '+retailerLink(g.url,'Source')+'</small>':'')+
        (isLulu&&index<rows.length?'<div class="sw-lulu-selection"></div><button type="button" class="sw-choice" data-lulu-row="'+index+'">Find LuLu products</button>':'')+
        (index<rows.length?'<button type="button" class="sw-choice" data-compare-row="'+index+'">Compare supermarket prices</button>':'')+
        (retailer==='LuLu'?retailerLink(luluSearch(row.name),'Search on LuLu website'):'')+'</article>';
    }).join('')+'</div>'+
    '<div class="sw-bar"><div class="sw-total" aria-live="polite">'+(isLulu?'<small>LuLu catalogue subtotal</small><strong></strong>':matched.length?'<small>Branch est. · '+matched.length+'/'+(rows.length+extras.length)+'</small><strong>'+money(subtotal)+'</strong>':'<small>'+(rows.length+extras.length)+' items left to buy</small>')+
    '</div>'+retailerLink(url,'Open '+retailer,'sw-cart')+'</div>');
  const copy=host.querySelector('.copy-market');
  copy.onclick=async()=>{
    const text=[retailer+' · '+profile.city+(branch?' · '+branch.name:''),...[...rows,...extras].map(row=>{
      if(deliveryText(row))return deliveryText(row);
      const choice=lulu?.choice(row.key),product=choice?.products?.[0],g=guide(row);
      if(product&&choice.quote)return choice.quote.packs+' × '+product.packLabel+' · '+product.name+' · '+money(choice.quote.subtotal)+'\n'+product.url;
      if(branch&&g?.branchId&&Date.parse(g.validUntil)>Date.now())return g.packs+' × '+g.packLabel+' · '+g.name+' · Est. '+money(g.subtotal);
      return row.name+' · '+(quantity(row)||'Check quantity')+' · Check price'+(retailer==='LuLu'?'\n'+luluSearch(row.name):'');
    })].join('\n');
    try{await navigator.clipboard.writeText(text);copy.textContent='List copied';}
    catch{
      const field=host.querySelector('textarea.market-text')||document.createElement('textarea');
      field.className='control market-text';field.readOnly=true;field.value=text;field.rows=6;
      field.setAttribute('aria-label','Copy shopping list text');copy.after(field);field.select();
    }
  };
  const closeComparison=mountComparison(host,rows,profile);
  if(delivery){
   const redraw=()=>{
    const prices=rows.map(deliveryLine).filter(Boolean);
    host.querySelectorAll('[data-delivery-row]').forEach((el,i)=>{el.textContent=deliveryText(rows[i]||{})||'Check price';});
    host.querySelector('.sw-total').innerHTML='<small>Subtotal · '+prices.length+'/'+(rows.length+extras.length)+'</small><strong>'+
      (prices.length?money(prices.reduce((n,line)=>n+Math.round(line.subtotal*100),0)/100):'—')+'</strong>';
   };
   redraw();
   const timer=setInterval(redraw,15000);
   return ()=>{clearInterval(timer);closeComparison();};
  }
  if(!isLulu)return closeComparison;
  const progress=host.querySelector('.sw-progress'), total=host.querySelector('.sw-total strong');
  const selections=[...host.querySelectorAll('.sw-lulu-selection')], buttons=[...host.querySelectorAll('[data-lulu-row]')];
  buttons.forEach((button,index)=>{button.onclick=()=>lulu?.open(rows[index],{manual:true});});
  function update(){
    const configured=lulu?.configured();
    const status=configured&&!lulu?.canSearch()?'Check remaining products on the LuLu website.':configured?'Search for the product and pack you want.':configured===undefined&&lulu?'Checking LuLu price lookup…':'Price lookup unavailable. Use the LuLu website links below.';
    if(progress.textContent!==status)progress.textContent=status;
    let matched=0,cents=0;
    rows.forEach((row,index)=>{
      const choice=lulu?.choice(row.key),local=choice?.quote||choice?.choosePacks?null:lulu?.personal?.(row.key),product=choice?.products[0],quote=choice?.quote;
      if(quote){matched++;cents+=Math.round(quote.subtotal*100);}
      const html=local?'<p class="sw-price">'+local.packs+' × '+escape(local.packLabel)+' · '+money(local.subtotal)+'</p><small>Your price · Excluded from LuLu subtotal</small>':product
        ? retailerLink(product.url,product.name)+'<p class="sw-price">'+(quote
          ? quote.packs+' × '+escape(product.packLabel)+' · '+money(quote.subtotal)
          : money(product.price)+' per '+escape(product.packLabel)+(choice.choosePacks?' · Choose packs in Grocery list':' · pack total unavailable'))+'</p>'+
          '<small>'+escape(product.inStock===true?'Catalogue reports in stock':product.inStock===false?'Catalogue reports out of stock':'Catalogue stock unknown')+
          ' · '+escape(checkedTime.format(new Date(choice.checkedAt)))+' UAE</small>'
        : '<p class="sw-product">Choose a product</p>';
      if(selections[index].dataset.rendered!==html){
        selections[index].innerHTML=html;
        selections[index].dataset.rendered=html;
      }
      const button=buttons[index], label=product?'Show alternatives':'Find LuLu products';
      if(button.textContent!==label)button.textContent=label;
      button.disabled=!configured;button.hidden=!lulu?.canSearch();
    });
    const label=host.querySelector('.sw-total small'),caption='LuLu catalogue subtotal';
    if(label.textContent!==caption)label.textContent=caption;
    const text=matched
      ? money(cents/100)+' · '+matched+'/'+(rows.length+extras.length)+' items priced'
      : 'No packs priced yet';
    if(total.textContent!==text)total.textContent=text;
  }
  const unsubscribe=lulu?.subscribe(update);
  update();
  return ()=>{closeComparison();unsubscribe?.();lulu?.close();};
}
