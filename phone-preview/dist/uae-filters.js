const storeLogos = { LuLu:"lulu", Carrefour:"carrefour", "Union Coop":"union-coop", Nesto:"nesto", Spinneys:"spinneys", Waitrose:"waitrose", Choithrams:"choithrams", QualityFood:"qualityfood" };
const mealKeys = ['breakfast', 'lunch', 'dinner'];
const photos = ['uae-machboos','emirati-fish-machboos','arab-mujadara','mealday-chicken-tikka','mealday-quick-turkish-bulgur'];
const cuisineKeys = ['UAE mix', 'Emirati', 'Arab', 'South Asian', 'Turkish'];
const dietKeys = [
  'Any',
  'Vegetarian',
  'Eggless vegetarian',
  'Vegan',
  'Pescatarian',
  'Non-vegetarian',
];
const times = [15, 20, 30, 45, 60, 90, 120, 240, 1440];
export function openUaeFilters({ profile: p, icon, preview, save, onClose, onSaved, offerAccount, signIn, showTerms, showPrivacy }) {
  const host = document.createElement('div');
  host.id = 'uae-filters';
  host.setAttribute('aria-label', 'Weekly plan preferences');
  document.body.appendChild(host);
  document.body.classList.add('uae-filter-page');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<link rel="stylesheet" href="/uae-filters.css"><main>
    <nav><button id="back" aria-label="Back">${icon('ArrowLeft')}</button>
      <button id="steps" aria-label="All filters"><span id="rail"><b></b></span></button>
      <button id="close" aria-label="Close filters">${icon('close')}</button></nav>
    <section></section><footer></footer></main>`;
  const steps = [
    ['Your location', 'Which emirate do you live in?', 'Dubai|Abu Dhabi|Sharjah|Ajman|Ras Al Khaimah|Fujairah|Umm Al Quwain'],
    ['Home', 'How many people are you feeding?'],
    ['Your supermarket', 'Where do you prefer to shop?', 'Any supermarket|LuLu|Carrefour|Union Coop|Nesto|Spinneys|Waitrose|Choithrams|QualityFood'],
    ['Weekly budget', 'How much would you like to spend on groceries?'],
    ['Cooking days', 'Which days should we plan for?', 'Mon|Tue|Wed|Thu|Fri|Sat|Sun'],
    ['Your meals', 'Which meals do you need?', 'Breakfast|Lunch|Dinner'],
    ['Cooking time', 'How much time do you have per meal?', '15 min|20 min|30 min|45 min|60 min|90 min|120 min|240 min|No limit'],
    ['Your cuisines', 'Which cuisines do you enjoy?', 'UAE mix|Emirati|Arabic & Levantine|South Asian / Desi|Turkish'],
    ['Diet & Halal', 'Which diet suits you?', 'Any diet|Vegetarian + eggs|Eggless vegetarian|Vegan|Pescatarian|Meat & fish'],
    ['Allergies', 'Select all that apply. Always check product labels.', 'None|Milk|Egg|Gluten|Peanuts|Tree nuts|Fish|Shellfish|Sesame|Soy|Mustard'],
  ];
  const REVIEW=steps.length, INDEX=REVIEW+1, ACCOUNT=INDEX+1;
  const opts=n=>steps[n][2].split('|');
  const indexes=(keys,values)=>keys.flatMap((k,i)=>values?.includes(k)?[i]:[]);
  const single=(keys,value)=>[Math.max(0,keys.indexOf(value))];
  let s=0, previous=0, frame, returnTo=null, edit=false, version=0, saving=false;
  const usual=p.usualWeeklySpend??'';
  const rules=new Set(p.foodRules||[]);
  const people=Number(p.people)||2;
  const prior=p.household;
  const children=Number.isInteger(prior?.Children)&&prior.Children>=0&&prior.Children<people&&
    prior.Adults+prior.Children===people ? prior.Children : 0;
  const household={Adults:people-children,Children:children};
  const cuisines=indexes(cuisineKeys,p.cuisines||[p.cuisine]);
  const allergies=indexes(opts(9),p.allergies);
  const a=[
    single(opts(0),p.city),[people],single(opts(2),p.shop),[Number(p.budget)||150],
    [...p.days],indexes(mealKeys,p.mealTypes),single(times,p.minutes),
    cuisines.length?cuisines:[0],single(dietKeys,p.diet),
    allergies.length?allergies:p.filtersVersion?[0]:[],
  ];
  const portions=()=>a[1][0]*a[4].length*a[5].length;
  function profile(){
    const selected=(i,keys=opts(i))=>a[i].map(n=>keys[n]);
    const city=val(0), cuisines=selected(7,cuisineKeys);
    return {
      ...p,filtersVersion:1,city,neighbourhood:city===p.city?p.neighbourhood||'':'',
      people:a[1][0],household:{...household},shop:val(2),budget:a[3][0],
      days:[...a[4]].sort(),mealTypes:mealKeys.filter((_,i)=>a[5].includes(i)),ramadanMeals:[],
      minutes:times[a[6][0]],cuisines,cuisine:cuisines[0],diet:dietKeys[a[8][0]],
      foodRules:[...rules],allergies:selected(9).filter(x=>x!=='None'),
    };
  }
  function val(n){
    if(n===1)return household.Adults+' adult'+(household.Adults===1?'':'s')+
      (household.Children?', '+household.Children+(household.Children===1?' child':' children'):'');
    if(n===3)return 'AED '+fmt(a[3][0]);
    return a[n].map(i=>opts(n)[i]).join(', ')+(n===8&&rules.has('halal')?' · Halal':'');
  }
  const $ = (s) => root.querySelector(s),
    view = $('section'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) =>
    Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  function ticket() {
    return (
      '<div class=ticket><div class=between><small id=what></small>' +
      icon('Wallet') +
      '</div><strong id=delta></strong><div class=cost>Usual spend <b id=u></b></div><div class=bar><b id=bu></b></div><div class=cost>Planned groceries <b id=b></b></div><div class=bar><b id=bb></b></div><em id=portion></em></div>'
    );
  }
  let cacheKey = '',
    quote = null;
  function budgetUI(){
    return `<label>Weekly budget (AED)<input id="budget" type="number" min="20" max="5000" step="0.01" inputmode="decimal" required value="${a[3][0]}"></label>
      <input type="range" aria-label="Weekly budget slider" min="20" max="5000" step="5" value="${a[3][0]}">`;
  }
  function showQuote(data) {
    const el = $('#estimate');
    if (!el) return;
    cancelAnimationFrame(frame);
    const basket = data.total;
    if (usual === '') {
      el.innerHTML =
        '<div class=ticket><small>Estimated groceries</small><strong>AED ' +
        fmt(basket) +
        '</strong><em>' + portions() + ' portions this week</em></div>';
    } else {
      el.innerHTML = ticket();
      const d =
          (Math.round(Number(usual) * 100) - Math.round(basket * 100)) / 100,
        max = Math.max(Number(usual), basket, 1);

      $('#what').textContent =
        d > 0
          ? 'Est. weekly savings'
          : d < 0
            ? 'Est. extra per week'
            : 'No change this week';
      $('#u').textContent = 'AED ' + fmt(usual);
      $('#b').textContent = 'AED ' + fmt(basket);
      $('#bu').style.width = (usual / max) * 100 + '%';
      $('#bb').style.width = (basket / max) * 100 + '%';
      $('#portion').textContent = !portions()
        ? 'Choose days and meals to see cost per portion'
        : portions() +
          ' portions · AED ' +
          (basket / portions()).toFixed(2) +
          ' each';
      let start = performance.now(),
        begin = previous;
      function count(t) {
        let k = reduce ? 1 : Math.min(1, Math.max(0, (t - start) / 450));
        previous = begin + (Math.abs(d) - begin) * (1 - (1 - k) ** 3);
        $('#delta').textContent =
          'AED ' + fmt(k === 1 ? Math.abs(d) : Math.round(previous));
        if (k < 1) frame = requestAnimationFrame(count);
      }
      count(start);
    }
    el.insertAdjacentHTML(
      'beforeend',
      '<div class=center>' +
        (basket === a[3][0]
          ? 'On budget'
          : 'AED ' +
            fmt(Math.abs(a[3][0] - basket)) +
            (basket > a[3][0] ? ' over budget' : ' under budget')) +
        '</div><p class=note>' +
        (data.reviewed
          ? data.reviewed + ' items with store prices. Other prices estimated.'
          : 'Catalogue estimate.') +
        ' Final meals and store prices may differ. Extras and delivery excluded.</p>',
    );
  }
  async function estimate() {
    const id = ++version;
    const el = $('#estimate');
    if (!el) return;
    if (a.some((x) => !x.length)) {
      quote = null;
      el.textContent = 'Complete the remaining filters for a grocery estimate.';
      return;
    }
    const draft = profile(),
      key = JSON.stringify({ ...draft, usualWeeklySpend: null });
    if (key === cacheKey && quote) {
      showQuote(quote);
      return;
    }
    quote = null;
    el.textContent = 'Estimating groceries…';
    try {
      const data = await preview(draft);
      if (id !== version || !host.isConnected) return;
      cacheKey = key;
      quote = data;
      showQuote(data);
    } catch (e) {
      if (id === version)
        el.textContent =
          e.message ||
          'Estimate unavailable. You can still try building the plan.';
    }
  }
  const paths={
    child:'M8 6a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 7l4 6 2 1v7m6 0v-7l2-1 4-6',
    fish:'M6 12Q14 1 22 12Q14 23 6 12L2 8v8zM16 7q-4 5 0 10m2-6v1',
    carrot:'M3 21l6-13q4-4 7 0t0 7zM15 7l1-5m2 6 4-2m-3 5 3 1m-14 0 2 2',
    egg:'M5 14C5 8 9 2 12 2s7 6 7 12a7 7 0 0 1-14 0ZM8 15q0 2 2 3',
    meat:'M4 12q-4-6 3-9q7-3 11 6q2 6-5 7l-6 5q-5 1-4-4ZM9 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
  };
  function line(name){
    return paths[name]?'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>':icon(name);
  }
  function peopleUI(){
    return Object.entries(household).map(([key,n],i)=>`<div class="member">${line(['UserRound','child'][i])}${key}
      <div class="counter"><button aria-label="Decrease ${key}" data-key="${key}" data-change="-1" ${n<=(i?0:1)?'disabled':''}>−</button>
      <output>${n}</output><button aria-label="Increase ${key}" data-key="${key}" data-change="1" ${a[1][0]>=12?'disabled':''}>+</button></div></div>`).join('')+
      '<p class="note">'+a[1][0]+(a[1][0]===1?' serving':' servings')+' per meal.</p>';
  }
  function change(d,key){
    household[key]+=d;
    a[1][0]=household.Adults+household.Children;
    draw(false);
    $('[data-key="'+key+'"][data-change="'+d+'"]').focus({preventScroll:true});
  }
  function options(){
    const preset=s===4?'<div class="chips">'+['Mon–Fri','Sat–Sun','All week'].map((x,i)=>`<button class="preset" data-preset="${i}">${x}</button>`).join('')+'</div>':'';
    const tiles=[5,6,7,8].includes(s);
    const group=tiles?'tiles':[4,9].includes(s)?'pills':'list';
    const glyphs={0:'MapPin',2:'ShoppingBag',5:['Clock','ShoppingBasket','CookingPot'],6:'Clock',8:['Utensils','egg','carrot','Leaf','fish','meat']};
    const cards=opts(s).map((label,i)=>{
      const on=a[s].includes(i);
      const glyph=Array.isArray(glyphs[s])?glyphs[s][i]:glyphs[s];
      const logo=s===2 && storeLogos[label];
      const art=logo?'<img src="/stores/'+logo+'.webp" alt="">':s===7?'<img src="/recipes/'+photos[i]+'.webp" alt="">':glyph?line(glyph):'';
      return `<button class="choice" data-i="${i}" aria-pressed="${on}">${art?'<span class="art">'+art+'</span>':''}${label}${tiles?'':'<i aria-hidden="true">'+(on?'✓':group==='pills'?'+':'')+'</i>'}</button>`;
    }).join('');
    const halal=s===8?`<div class="goals"><button id="halal" class="choice" aria-pressed="${rules.has('halal')}">${icon('check')} Halal meat only<i aria-hidden="true">${rules.has('halal')?'✓':''}</i></button></div>
      <p class="note">Check halal certification on the product before buying.</p>`:'';
    return preset+'<div class="'+group+'">'+cards+'</div>'+halal;
  }
  function back(){
    if(returnTo!==null){s=returnTo;returnTo=null;}
    else if(edit){edit=false;s=REVIEW;}
    else if(s===ACCOUNT)s=REVIEW;
    else if(s===0){onClose();return;}
    else s--;
    draw(true,-1);
  }
  function openStep(i){
    edit=s===REVIEW||returnTo===REVIEW;
    returnTo=null;
    s=i;
    draw();
  }
  function pick(i){
    const v=a[s],exclusive=s===7||s===9;
    if(![4,5,7,9].includes(s)||(exclusive&&i===0))a[s]=[i];
    else if(v.includes(i))a[s]=v.filter(j=>j!==i);
    else a[s]=[...v.filter(j=>!exclusive||j!==0),i];
    draw(false);
    const b=$('[data-i="'+i+'"]');
    b.classList.add('pop');
    b.focus({preventScroll:true});
  }
  function rows(){
    return steps.map(([title],i)=>`<button class="row" data-step="${i}"><small>${String(i+1).padStart(2,'0')}</small><b>${title}</b><span>${val(i)||'Choose'}</span>${icon('ChevronDown')}</button>`).join('');
  }
  function draw(reset=true,dir=1){
    cancelAnimationFrame(frame);
    const old=view.scrollTop,account=s===ACCOUNT,summary=s===REVIEW,index=s===INDEX;
    let [title,hint]=steps[s]||[];
    let content;
    if(account){
      title='Create your account';
      content='<div class="cake" aria-hidden="true">🍰</div><h1>'+title+'</h1><div id="problem" role="alert"></div><div id="google"></div><p class="legal">By continuing, you agree to our <button id="terms">Terms of service</button> and <button id="privacy">Privacy policy</button>.</p>';
    }else if(summary){
      previous=0;
      content='<div class="wordmark">mealday.</div><h1>Your week, served up.</h1><div class="coach"><img src="/chef.png" alt=""><span>Tap any choice to adjust your plan.</span></div><div id="problem" role="alert"></div><div id="estimate" role="status"></div>'+rows();
    }else if(index){
      content='<h1>Your '+REVIEW+' filters</h1><p>Choose a step to edit.</p>'+rows();
    }else{
      content='<h1>'+title+'</h1><p>'+hint+'</p>'+(s===1?peopleUI():s===3?budgetUI():options());
    }
    const number=Math.min(REVIEW,(index?returnTo:s)+1);
    $('#rail b').style.width=number/REVIEW*100+'%';
    $('#steps').setAttribute('aria-label','All filters, step '+number+' of '+REVIEW);
    $('#steps').hidden=account;
    $('#steps').disabled=edit||index;
    $('#close').hidden=s===0&&!edit;
    view.innerHTML=`<article style="--dir:${dir*30}px" class="${reset?'enter':''} ${account?'account':''}">${content}</article>`;
    const label=account?'Continue as guest':index?'Return':edit?'Save changes':
      summary?(offerAccount()?'Let’s go!':'Build my week'):s===REVIEW-1?'Review my week':'Next';
    $('footer').innerHTML='<button '+(s<REVIEW&&!a[s].length?'disabled':'')+'>'+label+'</button>';
    view.scrollTop=reset?0:old;
    if(account){
      const container=$('#google');
      signIn(container,()=>{
        if(!container.isConnected||saving)return;
        container.textContent='Signed in';
        const proceed=$('footer button');
        proceed.textContent='Build my week';
        proceed.click();
      });
    }
    if(reset){$('h1').tabIndex=-1;$('h1').focus({preventScroll:true});}
    version++;
    if(summary)estimate();
  }
  function escape(e) {
    if (e.key === 'Escape' && !saving && !document.querySelector('dialog[open]')) onClose();
  }
  window.addEventListener('keydown', escape);
  root.addEventListener('input',({target})=>{
    if(s!==3)return;
    const input=$('#budget'),slider=$('input[type=range]');
    if(target===slider)input.value=slider.value;
    $('footer button').disabled=!input.validity.valid;
    if(input.validity.valid){
      a[3]=[Number(input.value)];
      slider.value=input.value;
    }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || saving) return;
    if (b.id !== 'close' && b.id !== 'back' && $('#budget') && !$('#budget').reportValidity())
      return;
    const d = b.dataset;
    if (b.id === 'close') onClose();
    else if (b.id === 'back') back();
    else if (b.id === 'terms') showTerms();
    else if (b.id === 'privacy') showPrivacy();
    else if(b.id==='steps'){returnTo=s;s=INDEX;draw();}
    else if(b.id==='halal'){
      if(rules.has('halal'))rules.delete('halal');else rules.add('halal');
      draw(false);
      $('#halal').focus({preventScroll:true});
    }
    else if(d.i!==undefined)pick(+d.i);
    else if (d.preset !== undefined) {
      a[4] = [
        [0, 1, 2, 3, 4],
        [5, 6],
        [0, 1, 2, 3, 4, 5, 6],
      ][+d.preset];
      draw(false);
    } else if (d.change) change(+d.change,d.key);
    else if (d.step !== undefined) openStep(+d.step);
    else if (b.closest('footer')) {
      if (s < REVIEW || s === INDEX) {
        if(edit || s===INDEX)back();else{s++;draw();}
        return;
      }
      const incomplete = a.findIndex((x) => !x.length);
      if (incomplete >= 0) {
        openStep(incomplete);
        return;
      }
      if(s===REVIEW&&offerAccount()){s=ACCOUNT;draw();return;}
      saving = true;
      b.disabled = true;
      b.textContent = 'Building your week…';
      try {
        await save(profile(), d.estimate === 'true');
        if (host.isConnected) onSaved();
      } catch (err) {
        const msg = $('#problem');
        msg.textContent = err.message;
        msg.scrollIntoView({ block: 'center' });
        b.disabled = false;
        b.textContent = d.estimate ? 'Use catalogue estimate' : 'Build my week';
        if (err.retryEstimate && !$('[data-estimate]'))
          $('footer').insertAdjacentHTML(
            'beforeend',
            '<button data-estimate="true">Use catalogue estimate</button>',
          );
      } finally {
        saving = false;
      }
    }
  });
  draw();
  return () => {
    window.removeEventListener('keydown', escape);
    cancelAnimationFrame(frame);
    host.remove();
    document.body.classList.remove('uae-filter-page');
  };
}
