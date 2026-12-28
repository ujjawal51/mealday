const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>'AED '+Number(value).toFixed(2);
const uaeTime=new Intl.DateTimeFormat('en-AE',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'});

export function mountComparison(host,rows,profile){
  const buttons=[...host.querySelectorAll('[data-compare-row]')];
  if(!buttons.length)return ()=>{};
  const controller=new AbortController();
  const signal=controller.signal;
  const dialog=document.createElement('dialog');
  dialog.className='sw-dialog sw-compare-dialog';
  dialog.setAttribute('aria-labelledby','comparison-title');
  host.append(dialog);
  let request=0,expiry;
  dialog.addEventListener('close',()=>{request++;clearTimeout(expiry);});
  let catalogueStores=[];
  const connection=fetch('/api/supermarkets/status',{signal}).then(result=>result.json()).then(status=>{
    if(status.configured&&Array.isArray(status.retailers))catalogueStores=status.retailers;
  }).catch(()=>{});
  function show(row,origin){
    const markets=['LuLu','Carrefour','Nesto','Spinneys','Waitrose','Union Coop','Choithrams'];
    const delivery=!!window.MealdayPricing?.active?.(profile);
    const targets=delivery?{delivery:true,locations:Object.fromEntries(markets.map(shop=>[shop,window.MealdayPricing.scope({...profile,shop}).locationId]))}:
      {branches:Object.fromEntries(markets.map(shop=>[shop,window.MealdayPricing?.branchId({...profile,shop})]))};
    const exact=/drained|cooked|edible|desalted|egg- and dairy-free|halal[- ]labelled|boneless sardine fillets/i.test(row.name);
    const restrictions=exact||(profile.allergies||[]).some(allergy=>allergy!=='None')||!['Any','Non-vegetarian'].includes(profile.diet||'Any');
    dialog.innerHTML='<header><h2 id="comparison-title">Compare '+escape(row.name)+'</h2><button type="button" aria-label="Close comparison">×</button></header>'+
      '<p class="sw-notice">UAE online catalogue prices. Check product labels, delivery-area stock and fees at the store. Search for an exact brand and pack to compare the same product.</p>'+
      (restrictions?'<p class="sw-notice">Check the exact product against your ingredient and dietary requirements before buying.</p>':'')+
      '<section aria-label="Reviewed supermarket prices"><h3>Reviewed prices · '+escape(profile.city)+'</h3><div class="sw-reviewed-results" role="status">Checking store price records…</div></section>'+
      '<form hidden><label for="compare-query">Product name</label><div><input id="compare-query" required minlength="2" maxlength="80" value="'+escape(row.name.slice(0,80))+'"><button>Compare</button></div></form>'+
      '<p class="sw-catalogue-status" role="status"></p><div class="sw-comparison-results"></div>';
    dialog.querySelector('header button').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>origin.focus(),{once:true});
    const form=dialog.querySelector('form'),output=dialog.querySelector('.sw-comparison-results'),status=dialog.querySelector('.sw-catalogue-status');
    const reviewed=dialog.querySelector('.sw-reviewed-results');
    const view=++request;
    connection.then(()=>{
      if(!dialog.open||view!==request)return;
      form.hidden=!catalogueStores.length;
      status.textContent=catalogueStores.length?'AZ Labs catalogue search · '+catalogueStores.join(', '):'Online catalogue lookup is unavailable.';
    });
    fetch('/api/supermarkets/records',{method:'POST',signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({city:profile.city,...targets,item:{key:row.key,need:row.need,unit:row.unit}})})
      .then(async response=>{if(!response.ok)throw Error();return response.json();})
      .then(result=>{
        if(!reviewed.isConnected||!dialog.open)return;
        reviewed.innerHTML=result.stores.map(({shop,locationName,item})=>{
          const recorded=item.status==='recorded-price',g=item.guide;
          if(g)return '<div class="sw-compare-offer"><strong>'+escape(shop)+'</strong><p><a href="'+escape(g.url)+'" target="_blank" rel="noopener noreferrer">'+escape(g.name)+'</a></p><p>'+g.packs+' × '+escape(g.packLabel)+' · Est. '+money(g.subtotal)+'</p><small>'+escape(g.source)+' · '+escape(g.date)+' · Local price unverified</small></div>';
          return '<div class="sw-compare-offer"><strong>'+escape(shop)+'</strong>'+
            (recorded?'<p><a href="'+escape(item.productUrl)+'" target="_blank" rel="noopener noreferrer">'+escape(item.productName)+'</a></p>'+
              '<p>'+item.packs+' × '+escape(item.packLabel)+' · '+money(item.subtotal)+'</p>'+
              '<small>'+escape(locationName)+' · '+escape(uaeTime.format(new Date(item.checkedAt)))+' UAE</small>':
              '<p>'+ (item.status==='choose-location'?'Choose a price location from the grocery list.':'No current reviewed price for this item.')+'</p>')+'</div>';
        }).join('');
        if(result.stores.every(({item})=>item.status!=='recorded-price')){
          const official=document.createElement('a');
          official.href='https://www.moet.gov.ae/en/essential-goods-prices-platform';
          official.target='_blank';
          official.rel='noopener noreferrer';
          official.textContent='Compare essentials on the UAE Ministry price platform';
          reviewed.append(official);
        }
      }).catch(()=>{if(reviewed.isConnected&&dialog.open)reviewed.textContent='Reviewed prices could not load.';});

    form.onsubmit=async event=>{
      event.preventDefault();
      const id=++request,submit=form.querySelector('button');
      clearTimeout(expiry);output.replaceChildren();
      submit.disabled=true;status.textContent='Checking supermarket catalogues…';
      try{
        const account=await fetch('/api/account',{signal}).then(res=>res.json());
        if(!account.user||!account.csrf)throw Error('Sign in to Mealday to compare supermarket catalogues.');
        const response=await fetch('/api/supermarkets/compare',{method:'POST',signal,headers:{'Content-Type':'application/json','X-CSRF-Token':account.csrf},body:JSON.stringify({query:form.querySelector('input').value,need:row.need,unit:row.unit,restricted:restrictions})});
        const result=await response.json();
        if(!response.ok)throw Error(result.error||'Prices are unavailable.');
        if(id!==request||!dialog.open)return;
        status.textContent=result.matches.length?'Prices for '+result.matches.length+' matching products.':'No recent prices found. Try an exact product name and pack size.';
        if(result.errors.length)status.textContent+=' Could not check '+result.errors.join(', ')+'.';
        output.innerHTML=result.matches.map(match=>'<section class="sw-compare-product"><h3>'+escape(match.name)+' · '+escape(match.size)+'</h3>'+
          match.offers.map(offer=>'<div class="sw-compare-offer"><strong>'+escape(offer.store)+'</strong><p>'+
            (offer.url?'<a href="'+escape(offer.url)+'" target="_blank" rel="noopener noreferrer">'+escape(offer.name)+'</a>':escape(offer.name))+
            '</p><p>'+money(offer.price)+' per pack'+(offer.quote?' · '+offer.quote.packs+' packs cost '+money(offer.quote.subtotal):'')+'</p>'+
            '<small>'+escape(offer.area||'UAE catalogue')+' · '+(offer.inStock===true?'In stock in catalogue':offer.inStock===false?'Out of stock in catalogue':'Stock unknown')+
            ' · '+escape(uaeTime.format(new Date(offer.checkedAt)))+' UAE</small></div>').join('')+'</section>').join('');
        const validUntil=Math.min(...result.matches.flatMap(match=>match.offers.map(offer=>Date.parse(offer.validUntil))));
        if(Number.isFinite(validUntil))expiry=setTimeout(()=>{
          output.replaceChildren();status.textContent='Prices have expired. Compare again for current prices.';
        },Math.max(0,validUntil-Date.now()));
      }catch(error){if(id===request&&dialog.open)status.textContent=error.message;}
      finally{if(id===request)submit.disabled=false;}
    };
    dialog.showModal();
  }
  buttons.forEach(button=>{button.onclick=()=>show(rows[Number(button.dataset.compareRow)],button);});
  return ()=>{controller.abort();clearTimeout(expiry);if(dialog.open)dialog.close();};
}
