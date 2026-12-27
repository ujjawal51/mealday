// Use the UAE calendar even when a shopper's device is abroad.
export function dashboard({state,budget,expiry,featured,status,esc,icon,button,photo,recipeLabel,mealSlot,homeCard,catalogueNotice}){
 const p=state.profile, now=new Date(), timeZone='Asia/Dubai';
 const date=now.toLocaleDateString(document.documentElement.lang==='ar'?'ar-AE':'en-GB',{timeZone,weekday:'long',day:'numeric',month:'short'});
 const hour=Number(now.toLocaleTimeString('en-GB',{timeZone,hour:'2-digit',hourCycle:'h23'}));
 const day=(new Date(now.getTime()+4*3600000).getUTCDay()+6)%7;
 const slot=hour<11?'breakfast':hour<16?'lunch':'dinner';
 const meals=(state.result?.meals||[]).filter(m=>m.day===day);
 const planned=meals.find(m=>m.meal===slot)||(slot==='breakfast'&&meals.find(m=>m.meal==='lunch'))||meals.find(m=>m.meal==='dinner')||meals.find(m=>m.meal==='lunch')||meals[0];
 const pick=planned||featured.find(m=>m.meals?.includes(slot))||featured[0];
 const name=p.name?.trim().split(/\s+/)[0];
 const greet=hour<12?'morning':hour<17?'afternoon':'evening';
 const week=!!state.result;
 const title=m=>esc(recipeLabel(m.id,m.componentNames?.[0]||m.name));
 const recipe=m=>'data-action="recipe" data-id="'+esc(m.id)+'"';
 const quick=[['My week','go-week','CalendarDays'],['Groceries','go-shopping','ShoppingBag'],['Pantry','go-pantry','Refrigerator'],['Saved','md-saved','Heart']];
 if(!week)quick[0]=['Plan week','uae-filters','CalendarDays'];
 const others=meals.filter(m=>m!==planned);
 const picks=featured.filter(m=>m.id!==pick?.id).slice(0,6);
 return `<div class="dayboard">
 <header><div><button class="db-city" data-action="go-plan">${icon('MapPin')}${esc(p.city||'Dubai')}${icon('ChevronDown')}</button>
 <h1>Good ${greet}${name?', '+esc(name):''}!</h1></div>
 <button data-action="md-search" aria-label="Search recipes">${icon('Search')}</button><button data-action="weekly-reminder" aria-label="Weekly reminder">${icon('Bell')}</button></header>
 <div class="db-heading"><h2>Today’s meal</h2><span>${date}</span></div>
 ${pick?`<button class="db-meal" ${recipe(pick)}>
 <img src="${esc(photo(pick))}" alt="" fetchpriority="high">
 <span>${icon('plate')}${planned?esc(mealSlot(planned.meal)):'Suggested for you'}</span>
 <strong>${title(pick)}</strong>
 <small>${icon('Clock')}${esc(pick.minutes)} min · ${planned?esc(p.people)+(p.people===1?' serving':' servings'):esc(pick.cuisine)}</small>
 <b>View recipe ${icon('right')}</b></button>`:`<div role="status" class="db-empty">${status||'Finding today’s meal…'}${status?button('Browse recipes','md-search','ghost'):''}</div>`}
 ${others.map(m=>`<button class="db-other" ${recipe(m)}><img src="${esc(photo(m))}" alt=""><span><small>${esc(mealSlot(m.meal))}</small>${title(m)}</span>${icon('right')}</button>`).join('')}
 ${budget||''}${expiry||''}
 <h2>Quick actions</h2><div class="db-quick">${quick.map(([text,action,symbol])=>`<button data-action="${action}"><span>${icon(symbol)}</span>${text}</button>`).join('')}</div>
 <div class="db-heading"><h2>For you</h2><button data-action="md-meal">See all ${icon('right')}</button></div>
 <div class="db-categories">${['Breakfast','Lunch','Dinner'].map(s=>`<button data-action="md-meal" data-id="${s.toLowerCase()}">${s}</button>`).join('')}</div>
 ${catalogueNotice()}${picks.length?'<div class="md-rail">'+picks.map(homeCard).join('')+'</div>':planned&&status?'<p role="status">'+status+'</p>':''}
 </div>`;
}
