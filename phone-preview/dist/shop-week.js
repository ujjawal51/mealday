import {autoPick, basket, related, suggestedPacks} from './shop-week-model.js';

const money = cents => new Intl.NumberFormat('en-AE',{style:'currency', currency:'AED'}).format(cents/100);
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = product => [product.name,product.variant].filter(Boolean).join(' · ');
const price = product => '<strong>'+money(product.cents)+'</strong>'+(product.was?' <del>'+money(product.was)+'</del>':'');
const picture = product => product?.image?'<img loading="lazy" alt="" src="'+escape(product.image)+'">':'';
const searchTerm = name => name.replace(/\s*\((?:besan|jeera|haldi|aloo|gajjar|capsicum|palak|pudina|tej patta|dalchini|sesame paste)\)/gi,'').trim() || name;
const alternateTerms = new Map([
  ['fresh boneless sardine fillets','whole cleaned sardines'], ['egg- and dairy-free whole-wheat bread','wholegrain wheat bread'],
  ['basmati rice','rice'], ['plain yogurt','plain yogurt'], ['paneer','cottage cheese'],
  ['tuna (drained weight)','tuna in spring water'], ['pitted dates','dates'],
  ['tortilla wraps','wraps'], ['fresh milk','milk'], ['ready-made khameer bread','flatbread'],
  ['canned kidney beans (drained weight)','kidney beans'], ['canned white beans (drained weight)','white beans']
]);

export function mount(host, {ingredients,profile={},direct=false,back}) {
  const hasAllergies=(profile.allergies||[]).some(x=>x!=='None');
  let openWhenComplete=direct;
  const controller = new AbortController();
  const rows = ingredients.map(row=>({...row, status:'loading', options:[], option:null, count:0}));
  const draftKey='mealday.qualityfood.cart';
  const signature=JSON.stringify([profile.diet,profile.allergies,rows.map(r=>[r.key||r.id,r.name,r.need,r.unit,r.requiredLabel])]);
  let edits={};
  try {
    const draft=JSON.parse(sessionStorage.getItem(draftKey));
    if(draft?.signature===signature)edits=draft.edits||{};
  }catch{}
  function saveChoice(i){
    const row=rows[i];
    edits[i]={id:row.option?.id,count:row.count,query:row.query};
    try{sessionStorage.setItem(draftKey,JSON.stringify({signature,edits}));}catch{}
  }
  host.innerHTML = '<header class="sw-header"><button type="button" class="sw-back" aria-label="Back to grocery list">←</button><div><p>QualityFood UAE</p><h1>Shop ingredients</h1></div></header>';
  host.querySelector('.sw-back').onclick = back;
  if (!rows.length) {
    host.insertAdjacentHTML('beforeend','<p class="sw-empty">Your list has no groceries left to buy.</p>');
    return ()=>controller.abort();
  }
  host.insertAdjacentHTML('beforeend','<p class="sw-progress" role="status"></p>' +
    (hasAllergies?'<p class="sw-notice">Check allergen labels before ordering.</p>':'')+
    '<section class="sw-summary" aria-label="Still needed" hidden></section>'+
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
    cards[i].classList.toggle('sw-missing',unavailable || row.status==='error');
    cards[i].innerHTML='<div class="sw-photo">'+(product?.image?picture(product):'')+
      (selected?'<button class="sw-check" data-op="remove" aria-label="Remove '+escape(row.name)+' from basket">✓</button>':'')+'</div>'+
      '<h2>'+escape(row.name)+'</h2>'+(quantity?'<p class="sw-need">Need '+escape(quantity)+'</p>':'')+
      '<p class="sw-product">'+escape(state)+'</p>'+
      (row.status==='ready'&&product?.available?'<p class="sw-price">'+price(product)+'</p>':'')+
      '<div class="sw-tools">'+(selected?'<div class="sw-step"><button data-op="minus" aria-label="One fewer pack of '+escape(row.name)+'">−</button><span>'+row.count+'</span><button data-op="plus" aria-label="One more pack of '+escape(row.name)+'" '+(row.count>=99?'disabled':'')+'>+</button></div>':'')+
      (row.status==='ready'?'<button class="sw-choice" data-op="choose">'+(selected?'Show alternatives':unavailable?'Search alternatives':'Choose product')+'</button>':row.status==='error'?'<button class="sw-choice" data-op="retry">Try again</button>':'')+'</div>';
    const {items,subtotal,url}=basket(rows);
    const loading=rows.filter(x=>x.status==='loading').length, review=rows.filter(x=>x.count===0).length;
    const selectedRows=rows.filter(x=>x.count>0).length;
    host.querySelector('.sw-progress').textContent=selectedRows+' of '+rows.length+' ingredients in cart'+(loading?' · Finding '+loading:'');
    const summary=host.querySelector('.sw-summary');
    summary.hidden=!!loading||!review;
    if(!summary.hidden){
      summary.innerHTML='<h2>Still needed · '+review+'</h2><p>Choose a product for each ingredient to complete your cart.</p>'+
        rows.map((r,j)=>r.count?'':'<button type="button" data-review="'+j+'">'+escape(r.name)+(r.status==='error'?' · Retry':'')+'</button>').join('');
    }
    host.querySelector('.sw-total').innerHTML='<small>Product subtotal</small><strong>'+money(subtotal)+'</strong>';
    bar.textContent=loading?'Finding products…':items?(review?'Continue with '+selectedRows+' of '+rows.length:'Open QualityFood cart · '+items):'Choose alternatives';
    if(url&&!loading){bar.href=url;bar.removeAttribute('aria-disabled');}
    else if(!loading){bar.href='#choose-products';bar.removeAttribute('aria-disabled');}
    else{bar.removeAttribute('href');bar.setAttribute('aria-disabled','true');}
    if(openWhenComplete&&!loading){
      openWhenComplete=false;
      if(url&&!review)location.assign(url);
    }
  }
  async function search(query,signal) {
    const response=await fetch('/api/shop-week/products?'+new URLSearchParams({q:query}),{signal});
    if(!response.ok)throw Error('Could not load products.');
    return (await response.json()).options;
  }
  async function fetchRow(i) {
    const row=rows[i];row.status='loading';update(i);
    try {
      const saved=edits[i];
      row.query=saved?.query||searchTerm(row.name);
      row.options=await search(row.query,controller.signal);
      if(saved){
        // Recheck the actual variant and stock before restoring an explicit choice.
        row.option=row.options.find(p=>p.available&&p.id===saved.id)||null;
        row.count=row.option && Number.isInteger(saved.count) && saved.count>=0 && saved.count<=99 ? saved.count : 0;
      }else{
        const match=autoPick(row,row.options,profile);
        if(match)Object.assign(row,match);
      }
      row.status='ready';
    }catch{row.status='error';}
    if(!controller.signal.aborted)update(i);
  }
  let editIndex=0, choices=[], choiceQuery='', searchId=0;
  function listOptions(options,query) {
    choices=options;
    choiceQuery=query;
    dialog.querySelector('.sw-options').innerHTML=options.length?options.map((p,j)=>
      '<div class="sw-option">'+picture(p)+'<div><strong>'+escape(label(p))+'</strong><p>'+price(p)+'</p>'+
      '<a href="'+escape(p.url)+'" target="_blank" rel="noopener noreferrer">Product details ↗</a></div>'+
      '<button type="button" data-pick="'+j+'" '+(!p.available?'disabled':'')+'>'+(p.available?'Select':'Sold out')+'</button></div>').join(''):'<p>No products found. Try another name.</p>';
  }
  function choose(i) {
    editIndex=i;searchId++;
    dialog.innerHTML='<header><h2>'+escape(rows[i].name)+'</h2><button type="button" data-close aria-label="Close product choices">×</button></header>'+
      '<form><label for="sw-query">Search QualityFood</label><div><input id="sw-query" required maxlength="80" value="'+escape(searchTerm(rows[i].name))+'"><button>Search</button></div></form>'+
      (hasAllergies?'<p class="sw-notice">Review the label in Product details before selecting.</p>':'')+
      '<div class="sw-options" aria-live="polite"></div>';
    const row=rows[i];
    dialog.querySelector('input').value=row.query||searchTerm(row.name);
    listOptions([...row.options].sort((a,b)=>Number(related(row,b))-Number(related(row,a))),row.query);dialog.showModal();
    const alt=alternateTerms.get(rows[i].name.toLowerCase());
    if(alt && alt!==row.query?.toLowerCase() && !row.options.some(p=>p.available&&related(row,p))){
      dialog.querySelector('input').value=alt;dialog.querySelector('form').requestSubmit();
    }
  }
  host.querySelector('.sw-summary').onclick=event=>{
    const button=event.target.closest('[data-review]');if(!button)return;
    openWhenComplete=false;
    const i=Number(button.dataset.review);
    if(rows[i].status==='error')void fetchRow(i);else choose(i);
  };
  bar.onclick=event=>{
    openWhenComplete=false;
    if(bar.getAttribute('href')!=='#choose-products')return;
    event.preventDefault();
    const first=rows.findIndex(row=>row.status==='ready');
    if(first>=0)choose(first);
    else grid.querySelector('[data-op="retry"]')?.click();
  };
  grid.onclick=event=>{
    const button=event.target.closest('[data-op]');if(!button)return;
    const i=Number(button.closest('article').dataset.row), row=rows[i], op=button.dataset.op;
    openWhenComplete=false;
    if(op==='choose'){choose(i);return;}
    if(op==='retry'){void fetchRow(i);return;}
    if(op==='minus')row.count=Math.max(0,row.count-1);
    if(op==='plus')row.count=Math.min(99,row.count+1);
    if(op==='remove')row.count=0;
    saveChoice(i);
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
    row.option=product;row.query=choiceQuery;row.options=choices;saveChoice(editIndex);dialog.close();update(editIndex);
    cards[editIndex].querySelector('[data-op="choose"]')?.focus({preventScroll:true});
  };
  dialog.onsubmit=async event=>{
    event.preventDefault();
    const query=dialog.querySelector('input').value.trim();if(!query)return;
    const id=++searchId, target=dialog.querySelector('.sw-options');
    target.textContent='Finding products…';
    try{const options=await search(query,controller.signal);if(id===searchId&&dialog.open)listOptions(options,query);}
    catch{if(id===searchId&&dialog.open)target.textContent='Store search could not load. Try again.';}
  };
  let cursor=0;
  async function worker(){while(!controller.signal.aborted && cursor<rows.length)await fetchRow(cursor++);}
  rows.forEach((_,i)=>update(i));
  for(let i=0;i<Math.min(3,rows.length);i++)void worker();
  return ()=>{controller.abort();if(dialog.open)dialog.close();};
}
