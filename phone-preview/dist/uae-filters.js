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
export function openUaeFilters({ profile: p, icon, preview, save, onClose, onSaved }) {
  const host = document.createElement('div');
  host.id = 'uae-filters';
  host.setAttribute('aria-label', 'Weekly plan preferences');
  document.body.appendChild(host);
  document.body.classList.add('uae-filter-page');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<link rel="stylesheet" href="/uae-filters.css"><main><nav><button id=close aria-label="Close filters">×</button><button id=back aria-label="Back" >' +
    icon('ArrowLeft') +
    '</button><button id=steps aria-label="All filters">Mealday<span style="color:var(--o)">.</span></button><button id=wallet aria-label="Savings">' +
    icon('Wallet') +
    ' AED</button></nav><div id=rail></div><section></section><footer></footer></main>';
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
      'No restrictions|Halal meat only|No pork|No alcohol|No beef|No onion or garlic',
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
  let s = 0,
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
          (n === 0 && area ? ', ' + safe(area) : '');
  }
  const $ = (s) => root.querySelector(s),
    view = $('section'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skyline =
    () => `<div class="scene"><svg viewBox="0 0 350 186" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#ffd1a7"/><stop offset="1" stop-color="#fff0d1"/></linearGradient></defs><path fill="url(#sky)" d="M0 0H350V186H0Z"/><circle cx="224" cy="87" r="57" fill="#ff9657"/><path fill="#eda375" d="M0 118V77H13V95H25V58H39V83H50V70H61V116H89V96H111V66H121V108H139V90H160V113H175V89H204V112H247V91H261V68H278V100H295V80L304 71L313 80V111H333V55H350V156H0Z"/>
<g fill="#be562d"><path d="M163 133V95H168V77H172V60H175V41H178L180 9L182 44H184V57H187V71H190V91H195V110H199V137Z"/><path d="M107 135Q132 111 112 63Q150 98 138 133ZM145 128V81H155V128ZM245 140V79L257 71V140ZM271 138V53L282 42L293 54V137Z"/></g>
<path d="M0 124Q59 103 140 129T350 102V186H0" fill="#f67b40"/><path d="M0 150Q75 113 172 145T350 133V186H0" fill="#c04c28"/><path d="M0 132Q70 165 195 149T350 163V186H0" fill="#773624"/><g class="pin"><path fill="white" d="M76 94Q34 56 56 35A28 28 0 0 1 96 35Q118 56 76 94"/><circle fill="#fa5c20" cx="76" cy="52" r="15"/><circle fill="white" cx="76" cy="52" r="6"/></g><path d="M301 25q6 -3 10 3q5 -8 11 -5M22 31q5 -2 9 3q4 -7 10 -5" fill="none" stroke="#803d2c" stroke-width="2" stroke-linecap="round"/></svg><strong>${val(0).split(',')[0]} · UAE</strong></div>`;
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
    12: ['Flame', 'LayoutGrid', 'ChefHat', 'CookingPot', 'Clock', 'Utensils'],
  };
  function options() {
    const pics =
      s === 7 ? [0, 1, 4, 3, 7, 5] : s === 5 ? [6, 8, 1, 2, 4] : null;
    const kind = pics
      ? 'photo'
      : s === 4
        ? 'week'
        : [1, 6, 12].includes(s)
          ? 'tile'
          : [9, 10, 11].includes(s)
            ? 'two'
            : '';
    let before = '';
    if (s === 4)
      before =
        '<div class=chips>' +
        ['Mon–Fri', 'Sat–Sun', 'All week']
          .map(
            (x, i) =>
              '<button class=preset data-preset="' +
              i +
              '" >' +
              x +
              '</button>',
          )
          .join('') +
        '</div>';
    if (s === 11)
      before =
        '<div class=clock style="--t:' +
        [25, 33, 50, 75, 100, 100, 100, 100, 100][a[s][0]] +
        '%"><div class=number>' +
        [15, 20, 30, 45, 60, 90, 120, 240, '∞'][a[s][0]] +
        '</div><small>minutes</small></div>';
    return (
      before +
      '<div class="grid ' +
      kind +
      (steps[s][4] ? ' multi' : '') +
      '">' +
      opts(s)
        .map((x, i) => {
          let on = a[s].includes(i),
            badge = pics
              ? '<img src="' + photos[pics[i]] + '" alt="">'
              : s === 1
                ? '<span class=symbol>' +
                  ['ALL', 'LuLu', 'CR', 'UC', 'N', 'S', 'W', 'CH', 'QF'][i] +
                  '</span>'
                : groups[s]
                  ? '<span class=symbol>' + icon(groups[s][i]) + '</span>'
                  : '';
          return (
            '<button data-i="' +
            i +
            '" class="pick ' +
            ((s === 5 && i === 2) || (s === 1 && i === 0) ? 'wide' : '') +
            '" aria-pressed="' +
            on +
            '" ' +
            (s === 6 && a[s].length >= 3 && !on ? 'disabled' : '') +
            '>' +
            badge +
            x +
            '<i>' +
            (on ? '✓' : '') +
            '</i></button>'
          );
        })
        .join('') +
      '</div>' +
      (s === 4
        ? '<div class=center>' +
          a[4].length +
          ' days · ' +
          portions() +
          ' portions</div>'
        : '')
    );
  }
  function people() {
    let n = a[2][0];
    return (
      '<div class=plates style="--size:' +
      (n < 3 ? 43 : n < 7 ? 29 : n < 13 ? 21 : 13) +
      '%">' +
      Array.from(
        { length: n },
        (_, j) =>
          '<img alt="" style="animation-delay:' +
          j * 20 +
          'ms" src="' +
          photos[j % 7] +
          '">',
      ).join('') +
      '</div><div class=stepper><button aria-label="One fewer" data-change="-1" ' +
      (n === 1 ? 'disabled' : '') +
      '>−</button><span class=number>' +
      n +
      '</span><button aria-label="One more" data-change="1" ' +
      (n === 12 ? 'disabled' : '') +
      '>+</button></div><div class=center>' +
      n +
      ' per meal · ' +
      portions() +
      ' portions this week</div>'
    );
  }
  function change(d) {
    a[2][0] += d;
    draw(false);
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
    return skyline() + body;
  }
  function jump() {
    if (!edit && returnTo === null) {
      returnTo = s;
      s = 15;
      draw();
    }
  }
  function wallet() {
    if (s === 13) {
      $('#usual').focus();
      return;
    }
    if (s === 15 || returnTo !== null) return;
    returnTo = s;
    s = 13;
    draw();
  }
  function back() {
    if (returnTo !== null) {
      s = returnTo;
      returnTo = null;
    } else if (edit) {
      edit = false;
      s = 14;
    } else if (s > 0) s--;
    else {
      jump();
      return;
    }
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

    s++;
    draw();
  }
  function openStep(i) {
    edit = s === 14;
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
    if (s === 13) {
      title = 'What could you save?';
      hint = 'Compare your usual spend with an estimated grocery basket.';
      previous = 0;
    }
    if (s === 0) {
      title = 'Where’s home?';
      hint = '';
    }
    let content =
      s === 0
        ? locationUI()
        : s === 2
          ? people()
          : s === 13
            ? budgetUI()
            : s >= 14
              ? (summary
                  ? '<div id=problem role=alert></div><div id=estimate role=status></div>'
                  : '') +
                steps
                  .map(
                    ([k], i) =>
                      '<button class=row data-step="' +
                      i +
                      '"><small>' +
                      String(i + 1).padStart(2, '0') +
                      '</small><b>' +
                      k +
                      '</b><span>' +
                      (val(i) || 'Choose') +
                      '</span>' +
                      icon('ChevronDown') +
                      '</button>',
                  )
                  .join('')
              : options();
    $('#rail').innerHTML = steps
      .map(
        (_, i) =>
          '<b class="' + (i <= (index ? returnTo : s) ? 'on' : '') + '"></b>',
      )
      .join('');
    $('#back').innerHTML = icon(s ? 'ArrowLeft' : 'LayoutGrid');
    view.innerHTML =
      '<article style="--dir:' +
      dir * 30 +
      'px" class="' +
      (reset ? 'enter' : '') +
      '"><div class=between><small>' +
      name +
      '</small><button class=over>' +
      (s >= 14 ? '14 filters' : String(s + 1).padStart(2, '0') + ' / 14') +
      '</button></div><h1>' +
      title +
      '</h1>' +
      (hint ? '<p>' + hint + '</p>' : '') +
      content +
      '</article>';
    $('footer').innerHTML =
      '<button ' +
      (s < 14 && !a[s].length ? 'disabled' : '') +
      '>' +
      (index
        ? 'Return'
        : returnTo !== null
          ? 'Back to filters'
          : edit
            ? 'Save changes'
            : summary
              ? 'Build my week'
              : s === 13
                ? 'Review my week'
                : 'Continue') +
      ' →</button>';
    view.scrollTop = reset ? 0 : old;
    $('#back').hidden = s === 0;
    $('#steps').disabled = edit || returnTo !== null;
    $('#wallet').disabled = edit || returnTo !== null;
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
    if (e.key === 'Escape' && !saving) onClose();
  }
  window.addEventListener('keydown', escape);
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'usual') money();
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
    else if (b.id === 'wallet') wallet();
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
    } else if (d.change) change(+d.change);
    else if (d.step !== undefined) openStep(+d.step);
    else if (b.closest('footer')) {
      if (s !== 14) {
        next();
        return;
      }
      const incomplete = a.findIndex((x) => !x.length);
      if (incomplete >= 0) {
        openStep(incomplete);
        return;
      }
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
