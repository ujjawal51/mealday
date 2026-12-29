export const storeLogos = { LuLu:"lulu", Carrefour:"carrefour", "Union Coop":"union-coop", Nesto:"nesto", Spinneys:"spinneys", Waitrose:"waitrose", Choithrams:"choithrams", QualityFood:"qualityfood" };
const mealKeys = ['breakfast', 'lunch', 'dinner'];
const artKeys={
  5:['Shakshouka0','lunch','dinner'],
  7:['Kabsa1','Kabsa0','Hummus0','Biryani0','Kebab7'],
  8:['any','vegetarian','eggless','vegan','fish-diet','meat'],
  9:[null,'milk','egg','gluten','peanuts','nuts','fish','shrimp','sesame','soy','mustard']
};
const aliases=['','dairy lactose','eggs','wheat barley rye','groundnut','almond cashew walnut pistachio','salmon tuna','prawn shrimp crab lobster','tahini','soya tofu',''];
const cuisineKeys = ['UAE mix', 'Emirati', 'Arab', 'South Asian', 'Turkish'];
const dietKeys = [
  'Any',
  'Vegetarian',
  'Eggless vegetarian',
  'Vegan',
  'Pescatarian',
  'Non-vegetarian',
];
const times = [15,30,45,60,1440];
export function openUaeFilters({ loginOnly=false, profile: p, icon, save, onClose, onSaved, offerAccount, signIn, showTerms, showPrivacy }) {
  const host = document.createElement('div');
  host.id = 'uae-filters';
  host.setAttribute('aria-label', 'Weekly plan preferences');
  document.body.appendChild(host);
  document.body.classList.add('uae-filter-page');
  const root = host.attachShadow({ mode: 'open' });
  const styles = typeof MEALDAY_FILTER_CSS === "string"
    ? `<style>${MEALDAY_FILTER_CSS}</style>`
    : '<link rel="stylesheet" href="/uae-filters.css">';
  root.innerHTML = `${styles}<main>
    <nav><button id="back" aria-label="Back">${icon('ArrowLeft')}</button>
      <button id="steps" aria-label="All filters"><span id="rail"><b></b></span></button>
      <button id="close" aria-label="Close filters">${icon('close')}</button></nav>
    <section></section><footer></footer></main>`;
  const steps = [
    ['Your location', 'Which emirate do you live in?', 'Dubai|Abu Dhabi|Sharjah|Ajman|Ras Al Khaimah|Fujairah|Umm Al Quwain'],
    ['Home', 'How many people are you feeding?'],
    ['Your supermarket', 'Which supermarket’s prices should we use?', 'Any supermarket|LuLu|Carrefour|Union Coop|Nesto|Spinneys|Waitrose|Choithrams|QualityFood'],
    ['Weekly budget', 'How much would you like to spend on groceries?'],
    ['Cooking days', 'Which days do you cook each week?', 'Mon|Tue|Wed|Thu|Fri|Sat|Sun'],
    ['Your meals', 'Which meals do you need?', 'Breakfast|Lunch|Dinner'],
    ['Cooking time', 'How much time do you have per meal?', '15 min|30 min|45 min|60 min|No limit'],
    ['Your cuisines', 'Which cuisines do you enjoy?', 'UAE mix|Emirati|Arabic & Levantine|South Asian / Desi|Turkish'],
    ['Diet & Halal', 'Which diet suits you?', 'Any diet|Vegetarian + eggs|Eggless vegetarian|Vegan|Pescatarian|Meat & fish'],
    ['Allergies', 'Select all that apply. Always check product labels.', 'None|Milk|Egg|Gluten|Peanuts|Tree nuts|Fish|Shellfish|Sesame|Soy|Mustard'],
  ];
  const COUNT=steps.length, INDEX=COUNT, ACCOUNT=INDEX+1;
  const opts=n=>steps[n][2].split('|');
  const indexes=(keys,values)=>keys.flatMap((k,i)=>values?.includes(k)?[i]:[]);
  const single=(keys,value)=>[Math.max(0,keys.indexOf(value))];
  let s=loginOnly?ACCOUNT:0, returnTo=null, saving=false;
  const rules=new Set(p.foodRules||[]);
  const people=Number(p.people)||2;
  const prior=p.household;
  const children=Number.isInteger(prior?.Children)&&prior.Children>=0&&prior.Children<people&&
    prior.Adults+prior.Children===people ? prior.Children : 0;
  const household={Adults:people-children,Children:children};
  const cuisines=indexes(cuisineKeys,p.cuisines||[p.cuisine]);
  const allergies=indexes(opts(9),p.allergies);
  const legacy=[20,90,120,240].includes(p.minutes)?p.minutes:null;
  const a=[
    single(opts(0),p.city),[people],single(opts(2),p.shop),[Number(p.budget)||150],
    [...p.days],indexes(mealKeys,p.mealTypes),legacy?[-1]:single(times,p.minutes),
    cuisines.length?cuisines:[0],single(dietKeys,p.diet),
    allergies.length?allergies:p.filtersVersion?[0]:[],
  ];
  function profile(){
    const selected=(i,keys=opts(i))=>a[i].map(n=>keys[n]);
    const city=val(0), cuisines=selected(7,cuisineKeys);
    return {
      ...p,filtersVersion:1,city,neighbourhood:city===p.city?p.neighbourhood||'':'',
      people:a[1][0],household:{...household},shop:val(2),budget:a[3][0],
      days:[...a[4]].sort(),mealTypes:mealKeys.filter((_,i)=>a[5].includes(i)),ramadanMeals:[],
      minutes:times[a[6][0]]??legacy,cuisines,cuisine:cuisines[0],diet:dietKeys[a[8][0]],
      foodRules:[...rules],allergies:selected(9).filter(x=>x!=='None'),
    };
  }
  function val(n){
    if(n===1)return household.Adults+' adult'+(household.Adults===1?'':'s')+
      (household.Children?', '+household.Children+(household.Children===1?' child':' children'):'');
    if(n===6&&a[6][0]===-1)return legacy+' min';
    if(n===3)return 'AED '+fmt(a[3][0]);
    return a[n].map(i=>opts(n)[i]).join(', ')+(n===8&&rules.has('halal')?' · Halal':'');
  }
  const $ = (s) => root.querySelector(s),
    view = $("section");
  const fmt = (n) =>
    Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const schedules=[[0,1,2,3,4],[5,6],[0,1,2,3,4,5,6]];
  function budgetUI(){
    const amount=a[3][0];
    return `<div class="money">
      <label><span>AED</span><input id="budget" aria-label="Weekly budget (AED)" type="number" min="20" max="5000" step="0.01" inputmode="decimal" required value="${amount}">${icon('edit')}</label>
      <input type="range" aria-label="Weekly budget slider" min="20" max="5000" step="5" value="${amount}">
      <div><span>AED 20</span><span>AED 5,000</span></div>
    </div><div class="shortcuts">${[100,150,200,250,350,500].map(n=>`<button data-amount="${n}" aria-pressed="${n===amount}">AED ${n}</button>`).join('')}</div>`;
  }
  function animateAmount(from,to){
    const label=$('.money label');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||from===to)return;
    const display=document.createElement('b');
    display.setAttribute('aria-hidden','true');
    label.append(display);
    const start=performance.now();
    function frame(){
      if(!display.isConnected)return;
      const t=Math.min(1,(performance.now()-start)/320);
      if(t===1||root.activeElement?.id==='budget'){display.remove();return;}
      display.textContent=Math.round(to+(from-to)*(1-t)**3);
      requestAnimationFrame(frame);
    }
    frame();
  }
  function calendar(){
    const days=a[4],n=days.length;
    const now=new Date(Date.now()+4*3600000);
    const monday=now.getUTCDate()-(now.getUTCDay()+6)%7;
    const dateAt=i=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),monday+i));
    const month=i=>dateAt(i).toLocaleString('en-GB',{month:'short',timeZone:'UTC'});
    const period=month(0)===month(6)?now.toLocaleString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):month(0)+' – '+month(6)+' '+dateAt(6).getUTCFullYear();
    const dates=opts(4).map((day,i)=>{
      const date=dateAt(i);
      return `<button data-i="${i}" aria-pressed="${days.includes(i)}">${day}<b>${date.getUTCDate()}</b><i aria-hidden="true">${days.includes(i)?'✓':''}</i></button>`;
    });
    return `<div class="calendar"><header>${period}<span>${n} day${n===1?'':'s'} / week</span></header>
      <div>${dates.join('')}</div></div>
      <div class="shortcuts">${['Weekdays','Weekend','All week'].map((x,i)=>`<button data-preset="${i}" aria-pressed="${schedules[i].length===n&&schedules[i].every(d=>days.includes(d))}">${x}</button>`).join('')}</div>`;
  }
  const paths={
    child:'M8 6a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 7l4 6 2 1v7m6 0v-7l2-1 4-6',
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
    if(s===4)return calendar();
    const group=({2:'list stores',5:'photos meals',6:'list times',7:'photos cuisines',8:'diets',9:'allergens'})[s]||'list';
    const cards=opts(s).map((label,i)=>{
      const on=a[s].includes(i),key=artKeys[s]?.[i];
      const logo=s===2&&storeLogos[label];
      const file=s===0?'emirates/'+label.toLowerCase().replaceAll(' ','-'):logo?'stores/'+logo:key?'filters/'+key:null;
      const art=file?`<img class="${s===0?'landmark':''}" src="/${file}.webp" alt="">`:s===2?icon('ShoppingBag'):s===6?icon('Clock'):'';
      return `<button type="button" class="choice" data-i="${i}" aria-pressed="${on}">${art?'<span class="art">'+art+'</span>':''}<span>${label}</span><i aria-hidden="true">${on?'✓':''}</i></button>`;
    }).join('');
    const prefix=s===9?'<input type="search" id="allergy-search" placeholder="Search ingredients" aria-label="Search ingredients" autocomplete="off">':s===6&&a[6][0]===-1?'<p class="note">Current limit · '+legacy+' min</p>':'';
    const extra=s===8?`<button type="button" id="halal" role="switch" aria-checked="${rules.has('halal')}">Halal meat only<span></span></button>
      <p class="note">Check halal certification on the product before buying.</p>`:s===9?'<p id="empty" role="status" hidden>No matching allergy. Try another ingredient.</p>':'';
    const credit=[5,7,9].includes(s)?'<a class="credits" href="/filters/credits.html" target="_blank" rel="noopener">Photo credits</a>':'';
    return prefix+'<div class="'+group+'">'+cards+'</div>'+extra+credit;
  }
  function searchAllergies(value){
    const q=value.trim().toLowerCase();
    let matches=0;
    for(const b of root.querySelectorAll('.allergens button')){
      const i=+b.dataset.i;
      const hit=(opts(9)[i]+' '+aliases[i]).toLowerCase().includes(q);
      b.hidden=!hit&&!a[9].includes(i);
      if(hit)matches++;
    }
    $('#empty').hidden=matches>0;
  }
  function back(){
    if(loginOnly){onClose();return;}
    if(returnTo!==null){s=returnTo;returnTo=null;}
    else if(s===ACCOUNT)s=COUNT-1;
    else if(s===0){onClose();return;}
    else s--;
    draw(true,-1);
  }
  function openStep(i){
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
    if(b.hidden){$('#allergy-search').focus();return;}
    if(s!==5&&s!==7)b.classList.add('pop');
    b.focus({preventScroll:true});
  }
  function rows(){
    return steps.map(([title],i)=>`<button class="row" data-step="${i}"><small>${String(i+1).padStart(2,'0')}</small><b>${title}</b><span>${val(i)||'Choose'}</span>${icon('ChevronDown')}</button>`).join('');
  }
  function draw(reset=true,dir=1){
    const query=$('#allergy-search')?.value;
    const old=view.scrollTop,account=s===ACCOUNT,index=s===INDEX;
    let [title,hint]=steps[s]||[];
    let content;
    if(account){
      title='Sign in to Mealday';
      content=`<div class="login-banner" aria-hidden="true">
        <div class="wordmark">mealday.<svg viewBox="0 0 34 18"><path d="M15 17Q-1 18 1 3Q15 2 15 17M17 17Q18 0 33 1Q32 15 17 17" fill="currentColor"/></svg></div>
        <div class="dishes"><img src="/recipes/arab-hummus.webp" alt=""><img src="/recipes/arab-shakshuka.webp" alt=""><img src="/recipes/breakfast-toast.webp" alt=""></div>
      </div>
      <h1>${title}</h1>
      <p class="login-copy">Save your meal plan and grocery list across devices.</p>
      <div id="problem" role="alert"></div><div id="google"></div>
      <div class="divider">or</div>
      <p class="legal">By continuing, you agree to our<br><button id="terms">Terms of service</button> and <button id="privacy">Privacy policy</button>.</p>`;
    }else if(index){
      content='<h1>Your '+COUNT+' filters</h1><p>Choose a step to edit.</p>'+rows();
    }else{
      content='<h1>'+title+'</h1><p>'+hint+'</p>'+(s===1?peopleUI():s===3?budgetUI():options());
      if(s===COUNT-1)content+='<div id="problem" role="alert"></div>';
    }
    const number=Math.min(COUNT,(index?returnTo:s)+1);
    $('#rail b').style.width=number/COUNT*100+'%';
    $('#steps').setAttribute('aria-label','All filters, step '+number+' of '+COUNT);
    $('#steps').hidden=account;
    $('#steps').disabled=index;
    $('#close').hidden=s===0;
    const footer=$("footer");
    $("main").classList.toggle("login",account);
    view.innerHTML=`<article style="--dir:${dir*30}px" class="${reset?'enter':''} ${account?'account':''}">${content}</article>`;
    if(s===9&&query){
      $('#allergy-search').value=query;
      searchAllergies(query);
    }
    if(account) $(".legal").before(footer); else view.after(footer);
    const label=account?"Continue as guest":index?"Return":s===COUNT-1&&!offerAccount()?"Build my week":"Next";
    $('footer').innerHTML='<button '+(s<COUNT&&!a[s].length?'disabled':'')+'>'+label+'</button>';
    view.scrollTop=reset?0:old;
    if(account){
      const container=$('#google');
      container.addEventListener('google-busy',event=>{if(container.isConnected)$('footer button').disabled=event.detail;});
      signIn(container,()=>{
        if(!container.isConnected||saving)return;
        container.textContent='Signed in';
        const proceed=$('footer button');
        proceed.textContent='Build my week';
        proceed.disabled=false;
        proceed.click();
      });
    }
    if(reset){$('h1').tabIndex=-1;$('h1').focus({preventScroll:true});}
  }
  function escape(e) {
    if (e.key === 'Escape' && !saving && !document.querySelector('dialog[open]')) onClose();
  }
  window.addEventListener('keydown', escape);
  root.addEventListener('input',({target})=>{
    if(target.id==='allergy-search'){searchAllergies(target.value);return;}
    if(s!==3)return;
    const input=$('#budget'),slider=$('input[type=range]');
    $('.money b')?.remove();
    if(target===slider)input.value=slider.value;
    for(const b of root.querySelectorAll('[data-amount]'))b.setAttribute('aria-pressed',input.validity.valid&&+b.dataset.amount===input.valueAsNumber);
    $('footer button').disabled=!input.validity.valid;
    if(input.validity.valid){
      a[3]=[Number(input.value)];
      slider.value=input.value;
    }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || saving) return;
    if(b.dataset.amount){
      const input=$('#budget'),from=Number($('.money b')?.textContent||a[3][0]);
      input.value=b.dataset.amount;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      animateAmount(from,+input.value);
      return;
    }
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
      a[4]=[...schedules[+d.preset]];
      draw(false);
      $('[data-preset="'+d.preset+'"]').focus({preventScroll:true});
    } else if (d.change) change(+d.change,d.key);
    else if (d.step !== undefined) openStep(+d.step);
    else if (b.closest('footer')) {
      if(loginOnly){onClose();return;}
      if(s===INDEX){back();return;}
      if(s<COUNT-1){
        s++;draw();
        return;
      }
      const incomplete = a.findIndex((x) => !x.length);
      if (incomplete >= 0) {
        openStep(incomplete);
        return;
      }
      if(s===COUNT-1&&offerAccount()){s=ACCOUNT;draw();return;}
      saving = true;
      b.disabled = true;
      b.setAttribute('aria-busy','true');
      b.textContent = 'Building your week…';
      try {
        await save(profile(), d.estimate === 'true');
        if (host.isConnected) onSaved();
      } catch (err) {
        const msg = $('#problem');
        msg.textContent = err.message;
        msg.scrollIntoView({ block: 'center' });
        b.removeAttribute('aria-busy');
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
    host.remove();
    document.body.classList.remove('uae-filter-page');
  };
}
