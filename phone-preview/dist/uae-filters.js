import { goals, routines, foodRules } from './uae-rules.js';
const photos = [
  'uae-machboos',
  'emirati-fish-machboos',
  'arab-shakshuka',
  'mealday-chicken-tikka',
  'arab-mujadara',
  'tomato-pasta',
  'mealday-whole-wheat-pancakes',
  'mealday-quick-turkish-bulgur',
  'chicken-rice',
].map((n) => '/recipes/' + n + '.webp');
const mealKeys = ['breakfast', 'lunch', 'dinner', 'suhoor', 'iftar'];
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
const styles = [
  '',
  'Quick',
  '',
  '',
  'Family',
  'Protein',
  'Everyday',
  'Fresh',
  'Comfort',
];
export function openUaeFilters({ profile: p, icon, preview, save, onClose, onSaved, ingredients, offerAccount, signIn, showTerms, showPrivacy }) {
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
  const order = [2,0,1,3,4,5,6,7,8,9,10,11,12,13];
  const headings = ['Your location','Your supermarket','Home','Your routine','Cooking days','Your meals','Your goals',
    'Your cuisines','Your tastes','Dislikes','Allergies','Cooking time','Your kitchen','Your budget'];
  const questions = ['Where do you live?', 'Where do you shop?', 'How many people are you feeding?',
    'What’s your workweek like?', 'Which days should we plan for?', 'Which meals do you need?',
    'What matters most? Pick up to three.', 'Which cuisines do you enjoy?', 'Which diet suits you?',
    'Which ingredients would you like to avoid?', 'Select all that apply. Always check product labels.',
    'How much time do you have per meal?', 'Which kitchen appliances do you have?', 'Compare your usual spend with the grocery estimate.'];
  const steps = [
    [
      'Location',
      'Where’s your kitchen?',
      'Choose your emirate and neighbourhood.',
      'Dubai|Abu Dhabi|Sharjah|Ajman|Ras Al Khaimah|Fujairah|Umm Al Quwain',
    ],
    [
      'Supermarket',
      'Where do you shop?',
      'Prices and delivery depend on your area.',
      'Any supermarket|LuLu|Carrefour|Union Coop|Nesto|Spinneys|Waitrose|Choithrams|QualityFood',
    ],
    [
      'Household',
      'How many servings?',
      'Set the number of people eating each meal.',
      '',
    ],
    [
      'Routine',
      'What’s your workweek like?',
      'Pick the routine your meals should fit.',
      'Office days|Working from home|Hybrid schedule|Rotating shifts|Flexible hours',
    ],
    [
      'Days',
      'Which days need a plan?',
      'Choose a shortcut or tap individual days.',
      'Mon|Tue|Wed|Thu|Fri|Sat|Sun',
      1,
    ],
    [
      'Meals',
      'Which meals do you need?',
      'Suhoor uses breakfast recipes. Iftar uses dinner recipes.',
      'Breakfast|Lunch|Dinner|Suhoor|Iftar',
      1,
    ],
    [
      'Priorities',
      'What matters most?',
      'Pick up to three. Office lunches favour quick recipes.',
      'Spend less|Cook quickly|Pack office lunches|Use up leftovers|Family favourites|High protein|Everyday|Fresh & light|Comfort food',
      3,
    ],
    [
      'Cuisines',
      'What do you love to eat?',
      'Choose your favourites.',
      'UAE mix|Emirati|Arabic & Levantine|South Asian / Desi|Turkish',
      1,
    ],
    [
      'Diet',
      'How do you eat?',
      'Choose one eating style.',
      'No preference|Vegetarian with eggs|Vegetarian without eggs|Vegan|Pescatarian|Meat & seafood',
    ],
    [
      'Food preferences',
      'Anything to leave out?',
      'Based on ingredient labels only. Check substitutions and halal certification before buying.',
      'No food rules|Halal meat only|No pork|No alcohol|No beef|No onion or garlic',
      1,
    ],
    [
      'Allergens',
      'Any food allergies?',
      'Select each allergen. Always check product labels.',
      'None|Milk|Egg|Gluten|Peanuts|Tree nuts|Fish|Shellfish|Sesame|Soy|Mustard',
      1,
    ],
    [
      'Cooking time',
      'How long can you cook?',
      'Set a time limit per meal.',
      '15 min|20 min|30 min|45 min|60 min|90 min|120 min|240 min|No limit',
    ],
    [
      'Appliances',
      'What can you cook with?',
      'Choose everything you have at home.',
      'Hob|Microwave|Air fryer|Oven',
      1,
    ],
    [
      'Budget',
      'What’s your weekly budget?',
      'Set a grocery target for the meals you picked.',
      '',
    ],
  ];
  const opts = (n) => steps[n][3].split('|'),
    safe = (t) =>
      String(t)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('"', '&quot;');
  const indexes = (keys, values) =>
    keys.flatMap((k, i) => (values?.includes(k) ? [i] : []));
  const or = (arr, d) => (arr.length ? arr : d);
  let s = order[0],
    area = String(p.neighbourhood || '').slice(0, 48),
    usual = p.usualWeeklySpend ?? '',
    previous = 0,
    frame,
    returnTo = null,
    edit = false,
    version = 0,
    saving = false;
  const chosenMeals = (p.mealTypes || []).map((m) =>
    m === 'breakfast' && p.ramadanMeals?.includes('suhoor')
      ? 'suhoor'
      : m === 'dinner' && p.ramadanMeals?.includes('iftar')
        ? 'iftar'
        : m,
  );
  const a = [
    or(indexes(opts(0), [p.city]), [0]),
    or(indexes(opts(1), [p.shop]), [0]),
    [Number(p.people) || 2],
    or(indexes(routines, [p.routine]), [4]),
    [...p.days],
    indexes(mealKeys, chosenMeals),
    or(
      p.planGoals ? indexes(goals, p.planGoals) : indexes(styles, p.priorities),
      [6],
    ),
    or(indexes(cuisineKeys, p.cuisines || [p.cuisine]), [0]),
    or(indexes(dietKeys, [p.diet]), [0]),
    or(
      indexes(foodRules, p.foodRules).map((i) => i + 1),
      p.foodRules ? [0] : [],
    ),
    or(indexes(opts(10), p.allergies), p.filtersVersion ? [0] : []),
    or(indexes(times, [p.minutes]), [2]),
    indexes(opts(12), p.appliances),
    [Number(p.budget) || 150],
  ];
  const portions = () => a[2][0] * a[4].length * a[5].length;
  function profile() {
    const selected = (i, list = opts(i)) => a[i].map((n) => list[n]);
    const meals = selected(5, mealKeys),
      cuisines = selected(7, cuisineKeys);
    return {
      ...p,
      filtersVersion: 1,
      city: opts(0)[a[0][0]],
      neighbourhood: area.trim(),
      shop: val(1),
      people: a[2][0],
      household: {...household},
      dislikedIngredients: [...dislikes],
      routine: routines[a[3][0]],
      days: [...a[4]].sort(),
      mealTypes: meals.map((m) =>
        m === 'suhoor' ? 'breakfast' : m === 'iftar' ? 'dinner' : m,
      ),
      ramadanMeals: meals.filter((m) => ['suhoor', 'iftar'].includes(m)),
      planGoals: selected(6, goals),
      priorities: selected(6, styles).filter(Boolean),
      cuisines,
      cuisine: cuisines[0],
      diet: dietKeys[a[8][0]],
      foodRules: selected(9, ['', ...foodRules]).filter(Boolean),
      allergies: selected(10).filter((x) => x !== 'None'),
      minutes: times[a[11][0]],
      appliances: selected(12),
      budget: a[13][0],
      usualWeeklySpend: usual === '' ? '' : Number(usual),
    };
  }
  function val(n) {
    return n === 2
      ? a[2][0] + ' servings'
      : n === 13
        ? 'AED ' + a[13][0]
        : a[n].map((j) => opts(n)[j]).join(', ') +
          (n === 9 && dislikes.size ? ' · '+dislikes.size+' ingredients' : '') +
          (n === 0 && area ? ', ' + safe(area) : '');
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
  function money() {
    const field = $('#usual');
    usual = field.value;
    $('footer button').disabled = !field.validity.valid;
    if (!field.validity.valid) {
      cancelAnimationFrame(frame);
      $('#estimate').textContent = 'Enter a weekly amount up to AED 50,000.';
      return;
    }
    if (quote) showQuote(quote);
  }
  function budgetUI() {
    return (
      '<label>Usual weekly spend for these meals · AED<input type=number id=usual min=0 max=50000 step=.01 placeholder="Optional" value="' +
      safe(usual) +
      '"></label><div class=between><b>Budget target</b><strong id=target></strong></div><input type=range min=20 max=5000 step=5 aria-label="Weekly budget" value="' +
      a[13][0] +
      '"><div id=estimate role=status></div>'
    );
  }
  function showQuote(data) {
    const el = $('#estimate');
    if (!el || ($('#usual') && !$('#usual').validity.valid)) return;
    cancelAnimationFrame(frame);
    const basket = data.total;
    if (usual === '') {
      el.innerHTML =
        '<div class=ticket><small>Estimated groceries</small><strong>AED ' +
        fmt(basket) +
        '</strong><em>Enter your usual spend to compare.</em></div>';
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
        (basket === a[13][0]
          ? 'On budget'
          : 'AED ' +
            fmt(Math.abs(a[13][0] - basket)) +
            (basket > a[13][0] ? ' over budget' : ' under budget')) +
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
  const groups = {
    3: ['ShoppingBag', 'House', 'RotateCcw', 'Clock', 'CalendarDays'],
    6: [
      'Wallet',
      'Clock',
      'ShoppingBag',
      'Refrigerator',
      'Heart',
      'Flame',
      'ShoppingBasket',
      'Leaf',
      'CookingPot',
    ],
    8: ['Utensils', 'Leaf', 'Leaf', 'Leaf', 'CookingPot', 'ChefHat'],
    9: ['Heart', 'Star', 'CookingPot', 'Globe', 'ShoppingBasket', 'Leaf'],
    12: ['hob', 'microwave', 'fryer', 'oven'],
  };
  const household = {Adults:a[2][0], Children:0, Dogs:0, Cats:0};
  const prior = p.household;
  if (prior && Object.keys(household).every(k=>Number.isInteger(prior[k])&&prior[k]>=0&&prior[k]<=12)
    && prior.Adults>=1 && prior.Adults+prior.Children===a[2][0]) Object.assign(household,prior);
  const dislikes = new Set(p.dislikedIngredients || []);
  let pantry=[], query='', loading=false, failed=false;
  const paths={
    child:'M8 6a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 7l4 6 2 1v7m6 0v-7l2-1 4-6',
    dog:'M6 5Q12 2 18 5L22 13Q22 16 18 15Q17 21 12 21Q7 21 6 15Q2 16 2 13ZM7 6L6 15M17 6L18 15M10 11v1m4-1v1m-3 3h2l-1 1z',
    cat:'M4 10V3l5 4h6l5-4v7q4 10-8 11Q0 20 4 10ZM9 12v1m6-1v1m-4 3h2m-7 0-5-1m17 1 5-1',
    fish:'M6 12Q14 1 22 12Q14 23 6 12L2 8v8zM16 7q-4 5 0 10m2-6v1',
    carrot:'M3 21l6-13q4-4 7 0t0 7zM15 7l1-5m2 6 4-2m-3 5 3 1m-14 0 2 2',
    egg:'M5 14C5 8 9 2 12 2s7 6 7 12a7 7 0 0 1-14 0ZM8 15q0 2 2 3',
    meat:'M4 12q-4-6 3-9q7-3 11 6q2 6-5 7l-6 5q-5 1-4-4ZM9 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
  };
  function line(name){
    return paths[name]?'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>':icon(name);
  }
  function people(){
    return Object.entries(household).map(([key,n],i)=>`<div class="member">${line(['UserRound','child','dog','cat'][i])}${key}
      <div class="counter"><button aria-label="Decrease ${key}" data-key="${key}" data-change="-1" ${n<=(i?0:1)?'disabled':''}>−</button>
      <output>${n}</output><button aria-label="Increase ${key}" data-key="${key}" data-change="1" ${(i<2?a[2][0]:n)>=12?'disabled':''}>+</button></div></div>`).join('')+
      '<p class="note">'+a[2][0]+(a[2][0]===1?' serving':' servings')+' per meal. Pets aren’t included.</p>';
  }
  function change(d,key){
    household[key]+=d;
    a[2][0]=household.Adults+household.Children;
    draw(false);
    $('[data-key="'+key+'"][data-change="'+d+'"]').focus({preventScroll:true});
  }
  function matches(){
    const target=$('#matches');
    if(!target)return;
    if(failed){target.innerHTML='<button id="retry-list">Reload ingredients</button>';return;}
    const q=query.trim().toLowerCase();
    const list=pantry.filter(x=>q?(x.name+' '+x.id).toLowerCase().includes(q):dislikes.has(x.id)||/^(egg|eggs|onion|garlic|beef|chicken|broccoli|tomato|carrots?|coriander|cilantro|milk|fish|rice|cheese|potatoes|tomatoes|onions|mushrooms)$/i.test(x.name))
      .sort((a,b)=>Number(dislikes.has(b.id))-Number(dislikes.has(a.id)));
    target.innerHTML=list.slice(0,q?30:Math.max(7,dislikes.size)).map(({name,id})=>
      `<button class="chip" data-food="${safe(id)}" aria-pressed="${dislikes.has(id)}">${safe(name)} ${dislikes.has(id)?'✓':'+'}</button>`).join('')||
      (loading?'Loading ingredients…':q?'No matching ingredients':'');
  }
  async function loadFoods(){
    if(!pantry.length&&!loading){
      loading=true;failed=false;
      try{pantry=await ingredients();}catch{failed=true;}
      loading=false;
    }
    matches();
  }
  function options(){
    const preset=s===4?'<div class="chips">'+['Mon–Fri','Sat–Sun','All week'].map((x,i)=>`<button class="preset" data-preset="${i}">${x}</button>`).join('')+'</div>':'';
    const tiles=[5,7,8,11,12].includes(s);
    const group=s===6?'goals':tiles?'tiles':[4,9,10].includes(s)?'pills':'list';
    const glyphs={5:['Clock','ShoppingBasket','CookingPot','Star','Utensils'],8:['Utensils','egg','carrot','Leaf','fish','meat'],11:Array(9).fill('Clock')};
    const cards=opts(s).map((x,i)=>{
      const on=a[s].includes(i);
      const glyph=(glyphs[s]||groups[s])?.[i];
      const art=s===6?['💸','⏱️','🍱','♻️','🏡','💪','🍽️','🥗','🍲'][i]:
        s===7?'<img src="'+photos[[0,1,4,3,7][i]]+'" alt="">':s===1?icon('ShoppingBag'):glyph?line(glyph):'';
      const label=s===8?['Any diet','Vegetarian + eggs','Eggless vegetarian','Vegan','Pescatarian','Meat & fish'][i]:
        s===12&&i===0?'Stovetop':x;
      return `<button class="choice" data-i="${i}" aria-pressed="${on}" ${s===6&&a[s].length>=3&&!on?'disabled':''}>${art?'<span class="art">'+art+'</span>':''}${label}${tiles?'':'<i aria-hidden="true">'+(on?'✓':group==='pills'?'+':'')+'</i>'}</button>`;
    }).join('');
    const search=s===9?`<div class="search"><input type="search" id="ingredient" aria-label="Search an ingredient" placeholder="Search an ingredient" value="${safe(query)}"><div id="matches" class="pills"></div></div><p class="note">Check ingredient labels and halal certification before buying.</p>`:'';
    return preset+'<div class="'+group+'">'+cards+'</div>'+search+(s===4?'<p class="note">'+portions()+' portions this week</p>':'');
  }
  function locationUI() {
    let v = a[0],
      body = '';
    body =
      '<label>Emirate<select>' +
      opts(0)
        .map(
          (o, i) =>
            '<option value="' +
            i +
            '" ' +
            (v[0] === i ? 'selected' : '') +
            '>' +
            o +
            '</option>',
        )
        .join('') +
      '</select></label><label>Neighbourhood<input maxlength=48 value="' +
      safe(area) +
      '" placeholder="Enter your area (optional)" id=area></label><div class="chips">' +
      [
        'Dubai Marina|JLT|Al Barsha|Business Bay',
        'Al Reem Island|Khalifa City|Yas Island|Al Raha',
        'Al Majaz|Al Nahda|Muwaileh|Al Khan',
        'Al Nuaimiya|Al Rashidiya',
        'Al Hamra|Al Nakheel',
        'Al Faseel|Dibba',
        'Al Salamah|Al Raas',
      ][v[0]]
        .split('|')
        .map(
          (x) =>
            '<button class=pick aria-pressed="' +
            (area === x) +
            '" data-area>' +
            x +
            '</button>',
        )
        .join('') +
      '</div>';
    return body;
  }
  function jump() {
    if (!edit && returnTo === null) {
      returnTo = s;
      s = 15;
      draw();
    }
  }
  function back() {
    if (returnTo !== null) {
      s = returnTo;
      returnTo = null;
    } else if (edit) {
      edit = false;
      s = 14;
    } else if(s===16) s=14;
    else if(s===14) s=13;
    else if(s===order[0]){onClose();return;}
    else s=order[order.indexOf(s)-1];
    draw(true, -1);
  }
  function next() {
    if (returnTo !== null || edit) {
      back();
      return;
    }
    if (s === 13 && a.some((x) => !x.length)) {
      s = a.findIndex((x) => !x.length);
      draw();
      return;
    }

    s=order[order.indexOf(s)+1]??14;
    draw();
  }
  function openStep(i) {
    edit = s === 14 || returnTo === 14;
    returnTo = null;
    s = i;
    draw();
  }
  function pick(i) {
    if (s === 5) a[s] = a[s].filter((k) => k !== { 0: 3, 3: 0, 2: 4, 4: 2 }[i]);
    let v = a[s],
      exclusive = [7, 9, 10].includes(s);
    a[s] =
      !steps[s][4] || (exclusive && i === 0)
        ? [i]
        : v.includes(i)
          ? v.filter((j) => j !== i)
          : [...v.filter((j) => !exclusive || j !== 0), i];
    draw(false);
    let b = $('[data-i="' + i + '"]');
    b.classList.add('pop');
    b.focus({ preventScroll: true });
  }
  function draw(reset = true, dir = 1) {
    cancelAnimationFrame(frame);
    let old = view.scrollTop,
      index = s === 15,
      summary = s === 14,
      [name, title, hint] = steps[s] || [
        index ? 'Jump to' : 'Your plan',
        index ? 'Your 14 filters' : 'Your week at a glance',
        index ? 'Choose a step to preview.' : 'Tap a row to edit your choices.',
      ];
    const account=s===16;
    if(s<14){title=headings[s];hint=questions[s];}
    if(s===13)previous=0;
    if(account){title='Create your account';hint='';}
    if(summary){title='Your week, served up.';hint='';}
    let content = account ? '<div id="problem" role="alert"></div><div id="google"></div><p class="legal">By continuing, you agree to our <button id="terms">Terms of service</button> and <button id="privacy">Privacy policy</button>.</p>' :
      s === 0
        ? locationUI()
        : s === 2
          ? people()
          : s === 13
            ? budgetUI()
            : s >= 14
              ? (summary
                  ? '<div class="coach"><img src="/chef.png" alt=""><span>Tap any of your choices below to adjust your plan.</span></div><div id=problem role=alert></div><div id=estimate role=status></div>'
                  : '') +
                order
                  .map(
                    (i,position) =>
                      '<button class=row data-step="' +
                      i +
                      '"><small>' +
                      String(position + 1).padStart(2, '0') +
                      '</small><b>' +
                      steps[i][0] +
                      '</b><span>' +
                      (val(i) || 'Choose') +
                      '</span>' +
                      icon('ChevronDown') +
                      '</button>',
                  )
                  .join('')
              : options();
    const position=index?returnTo:s;
    const number=position>=14?14:order.indexOf(position)+1;
    $('#rail b').style.width=number/14*100+'%';
    $('#steps').setAttribute('aria-label','All filters, step '+number+' of 14');
    $('#steps').hidden=account;
    $('#close').hidden=s===order[0]&&!edit&&returnTo===null;
    const portrait=summary?'<div class="wordmark">mealday.</div>':s===9?'<img class="portrait" alt="" src="/recipes/chickpea-salad.webp">':account?'<div class="cake" aria-hidden="true">🍰</div>':'';
    view.innerHTML=`<article style="--dir:${dir*30}px" class="${reset?'enter':''} ${account?'account':''}">
      ${portrait}<h1>${title}</h1>${hint?'<p>'+hint+'</p>':''}${content}</article>`;
    if(s===9)void loadFoods();
    $('footer').innerHTML =
      '<button ' +
      (s < 14 && !a[s].length ? 'disabled' : '') +
      '>' +
      (account ? 'Continue as guest' : index
        ? 'Return'
        : returnTo !== null
          ? 'Back to filters'
          : edit
            ? 'Save changes'
            : summary
              ? (offerAccount()?'Let’s go!':'Build my week')
              : s === 13
                ? 'Review my week'
                : 'Next') +
      '</button>';
    view.scrollTop = reset ? 0 : old;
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
    $('#steps').disabled = edit || returnTo !== null;

    if ($('#target')) $('#target').textContent = 'AED ' + fmt(a[13][0]);
    if (reset) {
      const title = $('h1');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    version++;
    if (s === 13 || s === 14) estimate();
  }
  function escape(e) {
    if (e.key === 'Escape' && !saving && !document.querySelector('dialog[open]')) onClose();
  }
  window.addEventListener('keydown', escape);
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'usual') money();
    if(t.id==='ingredient'){query=t.value;matches();}
    if (t.id === 'area') area = t.value;
    if (t.type === 'range') {
      cancelAnimationFrame(frame);
      a[13] = [+t.value];
      $('#target').textContent = 'AED ' + fmt(+t.value);
      version++;
      quote = null;
      $('#estimate').textContent = 'Release to update the estimate.';
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.tagName === 'SELECT') {
      a[0] = [+e.target.value];
      area = '';
      draw();
    }
    if (e.target.type === 'range') estimate();
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || saving) return;
    if (b.id !== 'close' && $('#usual') && !$('#usual').reportValidity())
      return;
    const d = b.dataset;
    if (b.id === 'close') onClose();
    else if (b.id === 'back') back();
    else if (b.id === 'terms') showTerms();
    else if (b.id === 'privacy') showPrivacy();
    else if (b.id === 'retry-list') void loadFoods();
    else if (d.food) {
      if(dislikes.has(d.food))dislikes.delete(d.food);else dislikes.add(d.food);
      if(!a[9].length){
        a[9]=[0];
        $('[data-i="0"]').setAttribute('aria-pressed','true');
        $('[data-i="0"] i').textContent='✓';
        $('footer button').disabled=false;
      }
      matches();
    }
    else if (b.id === 'steps' || b.classList.contains('over')) jump();
    else if (d.area !== undefined) {
      area = b.textContent.trim();
      draw(false);
    } else if (d.i !== undefined) pick(+d.i);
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
      if (s !== 14 && s !== 16) {
        next();
        return;
      }
      const incomplete = a.findIndex((x) => !x.length);
      if (incomplete >= 0) {
        openStep(incomplete);
        return;
      }
      if(s===14&&offerAccount()){s=16;draw();return;}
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
