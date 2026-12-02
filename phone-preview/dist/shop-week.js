import {autoPick, basket, related, suggestedPacks} from './shop-week-model.js';

const money = cents => new Intl.NumberFormat('en-AE',{style:'currency', currency:'AED'}).format(cents/100);
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = product => [product.name,product.variant].filter(Boolean).join(' · ');
const price = product => '<strong>'+money(product.cents)+'</strong>'+(product.was?' <del>'+money(product.was)+'</del>':'');
const picture = (product, fallback) => '<img loading="lazy" alt="" src="'+escape(product?.image||fallback)+'">';
const searchTerm = name => name.replace(/\([^)]*\)/g,' ').replace(/^\s*fresh\s+/i,'').trim()||name;

export function mount(host, {ingredients,restricted,back}) {
  const controller = new AbortController();
  const rows = ingredients.map(row=>({...row, status:'loading', options:[], option:null, count:0}));
  host.innerHTML = '<header class="sw-header"><button type="button" class="sw-back" aria-label="Back to grocery list">←</button><div><p>QualityFood UAE</p><h1>Shop ingredients</h1></div></header>';
  host.querySelector('.sw-back').onclick = back;
  if (!rows.length) {
    host.insertAdjacentHTML('beforeend','<p class="sw-empty">Your list has no groceries left to buy.</p>');
    return ()=>controller.abort();
  }
  host.insertAdjacentHTML('beforeend','<p class="sw-progress" role="status"></p>' +
    (restricted?'<p class="sw-notice">Check the product label against your food preferences before selecting.</p>':'')+
    '<div class="sw-grid"></div><div class="sw-bar"><div class="sw-total"></div><a class="sw-cart" target="_blank" rel="noopener noreferrer"></a></div>'+
    '<dialog class="sw-dialog" aria-label="Choose a product"></dialog>');
  const grid=host.querySelector('.sw-grid'), dialog=host.querySelector('dialog'), bar=host.querySelector('.sw-cart');
  const cards=rows.map((_,i)=>{
    const card=document.createElement('article');
    card.className='sw-card';card.dataset.row=i;grid.append(card);return card;
  });
  function update(i) {
    const row=rows[i], selected=row.count>0, product=row.option||row.options.find(x=>x.available&&related(row,x));
    const unavailable=row.status==='ready'&&!product;
    const state=row.status==='loading'?'Finding products…':row.status==='error'?'Store unavailable':unavailable?'No available match':product?label(product):'';
    const quantity=row.requiredLabel||([row.need,row.unit].filter(Boolean).join(' '));
    cards[i].innerHTML='<div class="sw-photo">'+picture(product,row.picture)+
      (selected?'<button class="sw-check" data-op="remove" aria-label="Remove '+escape(row.name)+' from basket">✓</button>':'')+'</div>'+
      '<h2>'+escape(row.name)+'</h2>'+(quantity?'<p class="sw-need">Need '+escape(quantity)+'</p>':'')+
      '<p class="sw-product">'+escape(state)+'</p>'+
      (row.status==='ready'&&product?.available?'<p class="sw-price">'+price(product)+'</p>':'')+
      '<div class="sw-tools">'+(selected?'<div class="sw-step"><button data-op="minus" aria-label="One fewer pack of '+escape(row.name)+'">−</button><span>'+row.count+'</span><button data-op="plus" aria-label="One more pack of '+escape(row.name)+'" '+(row.count>=99?'disabled':'')+'>+</button></div>':'')+
      (row.status==='ready'?'<button class="sw-choice" data-op="choose">'+(selected?'Show alternatives':unavailable?'Search alternatives':'Choose product')+'</button>':row.status==='error'?'<button class="sw-choice" data-op="retry">Try again</button>':'')+'</div>';
    const {items,subtotal,url}=basket(rows);
    const loading=rows.filter(x=>x.status==='loading').length, review=rows.filter(x=>x.count===0&&x.status!=='loading').length;
    host.querySelector('.sw-progress').textContent=rows.length+' ingredients'+(loading?' · Finding '+loading:'')+(review?' · '+review+' unselected':'');
    host.querySelector('.sw-total').innerHTML='<small>Product subtotal</small><strong>'+money(subtotal)+'</strong>';
    bar.textContent=loading?'Finding products…':items?'Open cart · '+items+(items===1?' product':' products'):'Select products';
    if(url&&!loading){bar.href=url;bar.removeAttribute('aria-disabled');}else{bar.removeAttribute('href');bar.setAttribute('aria-disabled','true');}
  }
  async function search(query,signal) {
    const response=await fetch('/api/shop-week/products?'+new URLSearchParams({q:query}),{signal});
    if(!response.ok)throw Error('Could not load products.');
    return (await response.json()).options;
  }
  async function fetchRow(i) {
    const row=rows[i];row.status='loading';update(i);
    try {
      row.options=await search(searchTerm(row.name),controller.signal);
      const match=autoPick(row,row.options,restricted);
      if(match)Object.assign(row,match);
      row.status='ready';
    }catch{row.status='error';}
    if(!controller.signal.aborted)update(i);
  }
  let editIndex=0, choices=[], searchId=0;
  function listOptions(options) {
    choices=options;
    dialog.querySelector('.sw-options').innerHTML=options.length?options.map((p,j)=>
      '<div class="sw-option">'+picture(p,rows[editIndex].picture)+'<div><strong>'+escape(label(p))+'</strong><p>'+price(p)+'</p>'+
      '<a href="'+escape(p.url)+'" target="_blank" rel="noopener noreferrer">Product details ↗</a></div>'+
      '<button type="button" data-pick="'+j+'" '+(!p.available?'disabled':'')+'>'+(p.available?'Select':'Sold out')+'</button></div>').join(''):'<p>No products found. Try another name.</p>';
  }
  function choose(i) {
    editIndex=i;searchId++;
    dialog.innerHTML='<header><h2>'+escape(rows[i].name)+'</h2><button type="button" data-close aria-label="Close product choices">×</button></header>'+
      '<form><label for="sw-query">Search QualityFood</label><div><input id="sw-query" required maxlength="80" value="'+escape(searchTerm(rows[i].name))+'"><button>Search</button></div></form>'+
      (restricted?'<p class="sw-notice">Review the label in Product details before selecting.</p>':'')+
      '<div class="sw-options" aria-live="polite"></div>';
    listOptions([...rows[i].options].sort((a,b)=>Number(related(rows[i],b))-Number(related(rows[i],a))));dialog.showModal();
  }
  grid.onclick=event=>{
    const button=event.target.closest('[data-op]');if(!button)return;
    const i=Number(button.closest('article').dataset.row), row=rows[i], op=button.dataset.op;
    if(op==='choose'){choose(i);return;}
    if(op==='retry'){void fetchRow(i);return;}
    if(op==='minus')row.count=Math.max(0,row.count-1);
    if(op==='plus')row.count=Math.min(99,row.count+1);
    if(op==='remove')row.count=0;
    update(i);
    (cards[i].querySelector('[data-op="'+op+'"]')||cards[i].querySelector('[data-op="choose"]'))?.focus({preventScroll:true});
  };
  dialog.onclick=event=>{
    const button=event.target.closest('button');
    if(button?.hasAttribute('data-close'))dialog.close();
    if(!button?.hasAttribute('data-pick'))return;
    const product=choices[Number(button.dataset.pick)];
    if(!product?.available)return;
    const row=rows[editIndex];
    row.count=(row.option?.id===product.id&&row.count)||suggestedPacks(row,product)||1;
    row.option=product;dialog.close();update(editIndex);
    cards[editIndex].querySelector('[data-op="choose"]')?.focus({preventScroll:true});
  };
  dialog.onsubmit=async event=>{
    event.preventDefault();
    const query=dialog.querySelector('input').value.trim();if(!query)return;
    const id=++searchId, target=dialog.querySelector('.sw-options');
    target.textContent='Finding products…';
    try{const options=await search(query,controller.signal);if(id===searchId&&dialog.open)listOptions(options);}
    catch{if(id===searchId&&dialog.open)target.textContent='Store search could not load. Try again.';}
  };
  let cursor=0;
  async function worker(){while(!controller.signal.aborted && cursor<rows.length)await fetchRow(cursor++);}
  rows.forEach((_,i)=>update(i));
  for(let i=0;i<Math.min(3,rows.length);i++)void worker();
  return ()=>{controller.abort();if(dialog.open)dialog.close();};
}
