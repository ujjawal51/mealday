import {related, suggestedPacks, maySelectProduct} from './shop-week-model.js?v=cart2';
import {createStoreBasket, dirhams as money, searchProducts as search, searchTerm, quoteAmount, copyRemaining, lemonEstimate} from './qualityfood-basket.js?v=cart2';

const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = product => [product.name,product.variant].filter(Boolean).join(' · ');
const price = product => '<strong>'+money(product.cents)+'</strong>'+(product.was?' <del>'+money(product.was)+'</del>':'');
const picture = product => product?.image?'<img loading="lazy" alt="" src="'+escape(product.image)+'">':'';
const alternateTerms = new Map([
  ['basmati rice','rice'], ['plain yogurt','plain yogurt'], ['paneer','cottage cheese'],
  ['tuna (drained weight)','tuna in spring water'], ['pitted dates','dates'],
  ['fresh boneless sardine fillets','sardine'], ['egg- and dairy-free whole-wheat bread','whole wheat bread'],
  ['tortilla wraps','wraps'], ['fresh milk','milk'], ['ready-made khameer bread','flatbread'],
  ['canned kidney beans (drained weight)','kidney beans'], ['canned white beans (drained weight)','white beans']
]);

export function mount(host, {ingredients,profile={},cart=createStoreBasket(ingredients,profile),back,plan,replaceMeal}) {
  const hasAllergies=(profile.allergies||[]).some(x=>x!=='None');
  const controller = new AbortController();
  let rows=cart.rows;
  host.innerHTML = '<header class="sw-header"><button type="button" class="sw-back" aria-label="Back to grocery list">←</button><div><p>QualityFood UAE</p><h1>Shop ingredients</h1></div></header>';
  host.querySelector('.sw-back').onclick = back;
  if (!rows.length) {
    host.insertAdjacentHTML('beforeend','<p class="sw-empty">Your list has no groceries left to buy.</p>');
    return ()=>controller.abort();
  }
  host.insertAdjacentHTML('beforeend','<p class="sw-progress" role="status"></p>' +
    (hasAllergies?'<p class="sw-notice">Check allergen labels before ordering.</p>':'')+
    '<p class="sw-notice">QualityFood confirms prices, stock, delivery areas and fees at checkout. <a href="https://www.qualityfood.ae/pages/delivery-areas" target="_blank" rel="noopener noreferrer">Delivery details</a></p>'+
    '<section class="sw-summary" aria-label="Still needed" hidden></section>'+
    '<div class="sw-grid"></div><div class="sw-bar"><div class="sw-total"></div><a class="sw-cart" target="_blank" rel="noopener noreferrer"></a></div>'+
    '<dialog class="sw-dialog" aria-label="Choose a product"></dialog>');
  const grid=host.querySelector('.sw-grid'), dialog=host.querySelector('dialog'), bar=host.querySelector('.sw-cart');
  function affectedMeals(row) {
    if(!replaceMeal||!plan?.recipes)return [];
    const keys=new Set(row.indices.flatMap(i=>cart.ingredients[i].sourceKeys||[cart.ingredients[i].key]));
    return plan.plan.flatMap((slot,index)=>{
      const meal=plan.recipes[slot.recipeId];
      return (!slot.mode||slot.mode==='cook')&&meal?.items.some(item=>keys.has(item.id))?[{index,name:meal.name}]:[];
    });
  }
  const replacementButtons=row=>affectedMeals(row).map(({index,name})=>
    '<button type="button" class="sw-choice" data-op="replace" data-slot="'+index+'">Replace '+escape(name)+'</button>').join('');
  function renderCard(row,i) {
    const selected=row.count>0, product=row.mix?.[0].option||row.option||row.options.find(x=>x.available&&related(row,x)&&maySelectProduct(row,x,profile));
    const unavailable=row.status==='ready'&&!product;
    const specification=unavailable&&/boneless sardine fillets|egg- and dairy-free whole-wheat bread/i.test(row.name);
    const state=row.status==='loading'?'Finding products…':row.status==='error'?'Store unavailable':unavailable?'No available match':product?label(product):'';
    const quantity=row.requiredLabel||([row.need,row.unit].filter(Boolean).join(' '));
    const className=unavailable||row.status==='error'?'sw-card sw-missing':'sw-card';
    const description=row.mix?row.mix.map(({option,count})=>count+' × '+label(option)).join(' + '):state;
    return '<article class="'+className+'" data-row="'+i+'"><div class="sw-photo">'+(product?.image?picture(product):'')+
      (selected?'<button class="sw-check" data-op="remove" aria-label="Remove '+escape(row.name)+' from basket">✓</button>':'')+'</div>'+
      '<h2>'+escape(row.name)+'</h2>'+(quantity?'<p class="sw-need">Need '+escape(quantity)+'</p>':'')+
      '<p class="sw-product">'+escape(description)+'</p>'+
      (selected&&lemonEstimate(row)?'<p class="sw-need">Approx. 3 lemons per 500 g</p>':'')+
      (specification?'<p class="sw-notice">This recipe requires the exact product specification. You can replace the affected meal below.</p>':'')+
      (selected&&!row.covered?'<p class="sw-notice">Add enough packs to cover the recipe quantity.</p>':'')+
      (row.status==='ready'&&product?.available?'<p class="sw-price">'+(row.mix?money(row.mix.reduce((n,p)=>n+p.count*p.option.cents,0)):price(product))+'</p>':'')+
      '<div class="sw-tools">'+(selected&&!row.mix?'<div class="sw-step"><button data-op="minus" aria-label="One fewer pack of '+escape(row.name)+'">−</button><span>'+row.count+'</span><button data-op="plus" aria-label="One more pack of '+escape(row.name)+'" '+(row.count>=99?'disabled':'')+'>+</button></div>':'')+
      (row.status==='ready'?'<button class="sw-choice" data-op="choose">'+(selected?'Show alternatives':unavailable?'Search alternatives':'Choose product')+'</button>':row.status==='error'?'<button class="sw-choice" data-op="retry">Try again</button>':'')+
      (unavailable?replacementButtons(row):'')+'</div></article>';
  }
  let focusRow,focusOp;
  function update() {
    rows=cart.rows;
    grid.innerHTML=rows.map(renderCard).join('');
    grid.inert=cart.loading;
    if (!cart.loading && focusRow!=null && (document.activeElement===document.body || host.contains(document.activeElement))) {
      const card=grid.children[focusRow];
      (card?.querySelector('[data-op="'+focusOp+'"]') || card?.querySelector('button'))?.focus({preventScroll:true});
    }
    if (!cart.loading) focusRow=null;
    const {items,url,missing:review,selected:selectedRows,total,over}=cart.quote;
    const loading=cart.loading;
    host.querySelector('.sw-progress').textContent=loading?'Finding products…':selectedRows+' of '+total+' ingredients in cart';
    const summary=host.querySelector('.sw-summary');
    summary.hidden=!!loading||!review;
    if(!summary.hidden){
      summary.innerHTML='<h2>Still needed · '+review+'</h2><p>These items still need a product or more packs.</p><button type="button" data-copy-remaining>Copy remaining list</button>'+
        rows.map((r,j)=>r.covered?'':'<button type="button" data-review="'+j+'">'+escape(r.name)+(r.status==='error'?' · Retry':'')+'</button>').join('');
    }
    host.querySelector('.sw-total').innerHTML='<small>'+(review?'Selected packs subtotal':'QualityFood product subtotal')+'</small><strong>'+quoteAmount(cart)+'</strong>'+
      (over&&!loading?'<small>'+money(over)+' over grocery budget</small>':'');
    bar.textContent=loading?'Finding products…':items?(review?'Open partial QualityFood cart':'Open QualityFood cart · '+items):'Choose alternatives';
    if(url&&!loading){bar.href=url;bar.removeAttribute('aria-disabled');}
    else if(!loading){bar.href='#choose-products';bar.removeAttribute('aria-disabled');}
    else{bar.removeAttribute('href');bar.setAttribute('aria-disabled','true');}
  }
  let editIndex=0, choices=[], choiceQuery='', searchId=0;
  function listOptions(options,query) {
    options=options.filter(p=>maySelectProduct(rows[editIndex],p,profile)&&suggestedPacks(rows[editIndex],p));
    choices=options;
    choiceQuery=query;
    dialog.querySelector('.sw-options').innerHTML=options.length?options.map((p,j)=>
      '<div class="sw-option">'+picture(p)+'<div><strong>'+escape(label(p))+'</strong><p>'+price(p)+'</p>'+
      '<a href="'+escape(p.url)+'" target="_blank" rel="noopener noreferrer">Product details ↗</a></div>'+
      '<button type="button" data-pick="'+j+'" '+(!p.available?'disabled':'')+'>'+(p.available?'Select':'Sold out')+'</button></div>') .join(''):'<p>No product with a compatible pack size and dietary match was found.</p>'+replacementButtons(rows[editIndex]);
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
    const copy=event.target.closest('[data-copy-remaining]');
    if(copy){void copyRemaining(copy,cart);return;}
    const button=event.target.closest('[data-review]');if(!button)return;
    const i=Number(button.dataset.review);
    if(rows[i].status==='error')cart.retry(i);else choose(i);
  };
  bar.onclick=event=>{
    if(cart.refreshIfStale()){event.preventDefault();return;}
    if(bar.getAttribute('href')!=='#choose-products')return;
    event.preventDefault();
    const first=rows.findIndex(row=>row.status==='ready');
    if(first>=0)choose(first);
    else grid.querySelector('[data-op="retry"]')?.click();
  };
  grid.onclick=event=>{
    const button=event.target.closest('[data-op]');if(!button)return;
    const i=Number(button.closest('article').dataset.row), row=rows[i], op=button.dataset.op;
    if(op==='replace'){replaceMeal(Number(button.dataset.slot));return;}
    if(op==='choose'){choose(i);return;}
    if(op==='retry'){cart.retry(i);return;}
    const count=op==='plus'?Math.min(99,row.count+1):op==='minus'?Math.max(0,row.count-1):0;
    focusRow=i;focusOp=op;
    cart.saveChoice(row,row.option,count,row.query);
  };
  dialog.onclick=event=>{
    const button=event.target.closest('button');
    if(button?.dataset.op==='replace'){dialog.close();replaceMeal(Number(button.dataset.slot));return;}
    if(button?.hasAttribute('data-close'))dialog.close();
    if(!button?.hasAttribute('data-pick'))return;
    const product=choices[Number(button.dataset.pick)];
    if(!product?.available)return;
    const row=rows[editIndex];
    const count=Math.max(row.option?.id===product.id?row.count:0,suggestedPacks(row,product));
    if(!count)return;
    dialog.close();
    focusRow=editIndex;focusOp='choose';
    cart.saveChoice(row,product,count,choiceQuery);
  };
  dialog.onsubmit=async event=>{
    event.preventDefault();
    const query=dialog.querySelector('input').value.trim();if(!query)return;
    const id=++searchId, target=dialog.querySelector('.sw-options');
    target.textContent='Finding products…';
    try{const options=await search(query,controller.signal);if(id===searchId&&dialog.open)listOptions(options,query);}
    catch{if(id===searchId&&dialog.open)target.textContent='Store search could not load. Try again.';}
  };
  const unsubscribe = cart.subscribe(()=>{if(dialog.open)dialog.close();update();});
  update();
  return ()=>{unsubscribe();controller.abort();if(dialog.open)dialog.close();};
}
