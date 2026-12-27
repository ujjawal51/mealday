import {mountComparison} from './supermarket-comparison.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => 'AED '+Number(value).toFixed(2);
const checkedTime = new Intl.DateTimeFormat('en-AE',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'});
const retailerLink = (url,label,css='') => '<a class="'+css+'" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+escape(label)+'</a>';
const luluSearch = name => 'https://gcc.luluhypermarket.com/en-ae/list/?search_text='+encodeURIComponent(name.replace(/\([^)]*\)/g,'').trim());
const quantity = row => row.need==null ? row.quantity : Number(row.need.toFixed(2))+' '+row.unit;

export function mount(host,{retailer,url,rows,extras,profile,back}){
  const isLulu=retailer==='LuLu';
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
    ((profile.allergies||[]).some(name=>name!=='None')?'<p class="sw-notice">Review the product’s allergen label before buying.</p>':'')+
    (isLulu?'<p class="sw-progress" role="status"></p>':'')+
    '<div class="sw-retailer-list">'+[...rows,...extras].map((row,index)=>{
      const required=quantity(row);
      return '<article class="sw-retailer-row"><h2>'+escape(row.name)+'</h2>'+
        (required?'<p class="sw-need">Need '+escape(required)+'</p>':'')+
        (isLulu&&index<rows.length?'<div class="sw-lulu-selection"></div><button type="button" class="sw-choice" data-lulu-row="'+index+'">Find LuLu products</button>':'')+
        (index<rows.length?'<button type="button" class="sw-choice" data-compare-row="'+index+'">Compare supermarket prices</button>':'')+
        (isLulu?retailerLink(luluSearch(row.name),'Search on LuLu website'):'')+'</article>';
    }).join('')+'</div>'+
    '<div class="sw-bar"><div class="sw-total" aria-live="polite">'+(isLulu?'<small>LuLu catalogue subtotal</small><strong></strong>':'<small>'+(rows.length+extras.length)+' items left to buy</small>')+
    '</div>'+retailerLink(url,'Open '+retailer,'sw-cart')+'</div>');
  const closeComparison=mountComparison(host,rows,profile);
  if(!isLulu)return closeComparison;
  const progress=host.querySelector('.sw-progress'), total=host.querySelector('.sw-total strong');
  const selections=[...host.querySelectorAll('.sw-lulu-selection')], buttons=[...host.querySelectorAll('[data-lulu-row]')];
  buttons.forEach((button,index)=>{button.onclick=()=>lulu?.open(rows[index],{manual:true});});
  function update(){
    const configured=lulu?.configured();
    const status=configured?'Search for the product and pack you want.':configured===undefined&&lulu?'Checking LuLu price lookup…':'Price lookup unavailable. Use the LuLu website links below.';
    if(progress.textContent!==status)progress.textContent=status;
    let matched=0,cents=0,personal=false;
    rows.forEach((row,index)=>{
      const choice=lulu?.choice(row.key),local=choice?.quote?null:lulu?.personal?.(row.key),product=choice?.products[0],quote=local||choice?.quote;
      if(local)personal=true;
      if(quote){matched++;cents+=Math.round(quote.subtotal*100);}
      const html=local?'<p class="sw-price">'+local.packs+' × '+escape(local.packLabel)+' · '+money(local.subtotal)+'</p><small>Your price · Edit in Grocery list</small>':product
        ? retailerLink(product.url,product.name)+'<p class="sw-price">'+(quote
          ? quote.packs+' × '+escape(product.packLabel)+' · '+money(quote.subtotal)
          : money(product.price)+' per '+escape(product.packLabel)+' · pack total unavailable')+'</p>'+
          '<small>'+escape(product.inStock===true?'Catalogue reports in stock':product.inStock===false?'Catalogue reports out of stock':'Catalogue stock unknown')+
          ' · '+escape(checkedTime.format(new Date(choice.checkedAt)))+' UAE</small>'
        : '<p class="sw-product">Choose a product</p>';
      if(selections[index].dataset.rendered!==html){
        selections[index].innerHTML=html;
        selections[index].dataset.rendered=html;
      }
      const button=buttons[index], label=product?'Show alternatives':'Find LuLu products';
      if(button.textContent!==label)button.textContent=label;
      button.disabled=!configured;button.hidden=!!local;
    });
    const label=host.querySelector('.sw-total small'),caption=personal?'LuLu subtotal · includes your prices':'LuLu catalogue subtotal';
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
