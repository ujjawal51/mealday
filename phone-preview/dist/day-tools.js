// Interaction helpers for the phone UI. Plan order is an exchange of two
// compatible recipes. Days, meal types and grocery quantities stay unchanged.
(()=>{
 'use strict';
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const day=()=>new Date(Date.now()+14400000).toISOString().slice(0,10);
 const amount=n=>'AED '+n.toFixed(2);
 const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 function budget(state,quote){
  const limit=Number(state.profile.budget);
  if(!state.result||!(limit>0))return '';
  const [source,price,meta]=quote||['Weekly estimate',state.result.total,{}];
  if(!Number.isFinite(price))return '';
  const left=(Math.round(limit*100)-Math.round(price*100))/100;
  return '<button type="button" class="daily-budget" data-action="go-week"><span><strong>'+escape(meta?.actual?'Checkout total':meta?.partial?source:'Weekly estimate')+'</strong><b>'+escape(meta?.partial?'Partial basket':amount(Math.abs(left))+(left<0?' over':' left'))+'</b></span>'+
  '<progress aria-label="Weekly grocery budget" max="'+limit+'" value="'+Math.min(limit,price)+'"></progress><span><span>'+amount(price)+' / '+amount(limit)+'</span><strong>My week ›</strong></span></button>';
 }
 function moveHandle(i,m){
  return '<button class="move-grip" type="button" data-move="'+i+'" title="Drag or tap to move" aria-label="Move '+escape(days[m.day]+' '+m.meal)+'"><svg viewBox="0 0 20 24" width="18" height="23" fill="currentColor" aria-hidden="true">'+[5,12,19].flatMap(y=>[6,14].map(x=>'<circle cx="'+x+'" cy="'+y+'" r="2"/>')).join('')+'</svg></button>';
 }
 function bindMoves({get,locked,commit,open,dialog,notify}){
  const permitted=(a,b)=>a&&b&&a!==b&&(a.meal===b.meal||(a.meals?.includes(b.meal)&&b.meals?.includes(a.meal)));
  function exchange(r,i,j){
   if(!r||r!==get()||locked())return;
   const a=r.meals[i],b=r.meals[j];
   if(!permitted(a,b))return notify('Choose another day for this meal type.');
   const plan=r.plan.slice(),meals=r.meals.slice();
   const find=m=>plan.findIndex(p=>p.day===m.day&&p.meal===m.meal&&(p.recipeId||p.id)===m.id);
   const x=find(a),y=find(b);
   if(x<0||y<0)return notify('Reopen your week to move this meal.');
   const place=(src,dst)=>({...src,day:dst.day,meal:dst.meal});
   [plan[x],plan[y]]=[place(plan[y],a),place(plan[x],b)];
   [meals[i],meals[j]]=[place(b,a),place(a,b)];
   commit({...r,meals,plan});
   notify('Meals moved');
   document.querySelector('[data-move="'+j+'"]')?.focus({preventScroll:true});
  }
  let drag,frame;
  const grip=e=>e.target.closest?.('[data-move]');
  document.addEventListener('click',e=>{
   const el=grip(e);if(!el)return;
   const r=get(),i=Number(el.dataset.move);
   if(!r||locked())return notify('Unlock your plan to move meals.');
   const choices=r.meals.map((m,j)=>permitted(r.meals[i],m)?'<button class="move-target" type="button" data-place="'+j+'"><strong>'+escape(days[m.day]+' · '+m.meal)+'</strong><span>'+escape(m.name)+'</span></button>':'').join('');
   open('Move meal',r.meals[i].name,choices||'<p>No compatible meal slots this week.</p>');
   dialog.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{dialog.close();exchange(r,i,Number(b.dataset.place));});
  });
  function clear(){
   cancelAnimationFrame(frame);
   drag?.preview?.remove();
   drag?.row.classList.remove('moving');
   drag?.over?.classList.remove('move-over');
   drag=null;
  }
  function tick(){
   if(!drag?.row.isConnected)return clear();
   const {y,x,preview,row}=drag;
   const edge=82;
   if(y<edge||y>innerHeight-edge-45)window.scrollBy(0,y<edge?-11:11);
   preview.style.transform='translate('+Math.max(6,Math.min(innerWidth-preview.offsetWidth-6,x-66))+'px,'+(y-44)+'px)';
   const target=document.elementFromPoint(x,y)?.closest('.meal-row');
   if(drag.over!==target){
    drag.over?.classList.remove('move-over');drag.over=target;
    if(target&&target!==row)target.classList.add('move-over');
   }
   frame=requestAnimationFrame(tick);
  }
  document.addEventListener('pointerdown',e=>{
   const el=grip(e);if(!el||e.button!==0||drag||!get()||locked())return;
   el.setPointerCapture(e.pointerId);
   drag={row:el.closest('.meal-row'),r:get(),i:Number(el.dataset.move),el,x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  document.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.preview){
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<7)return;
    const preview=document.createElement('div');preview.className='move-preview';
    preview.textContent=drag.r.meals[drag.i].name;document.body.append(preview);
    drag.row.classList.add('moving');drag.preview=preview;frame=requestAnimationFrame(tick);
   }
   drag.x=e.clientX;drag.y=e.clientY;
  });
  document.addEventListener('pointerup',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const {r,i,preview,el}=drag;clear();
   if(!preview)return;
   const stop=event=>event.stopImmediatePropagation();
   el.addEventListener('click',stop,{once:true});
   setTimeout(()=>el.removeEventListener('click',stop),0);
   const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('.meal-row')?.querySelector('[data-move]');
   if(hit&&Number(hit.dataset.move)!==i)exchange(r,i,Number(hit.dataset.move));
  });
  document.addEventListener('pointercancel',clear);
  window.addEventListener('blur',clear);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear();});
 }
 function step(r,i,photo){
  const line=r.steps[i];
  // Only show the recipe-specific sequence while its instruction order still matches.
  const recipes=[
   ['arab-shakshuka',[/dice the tomato/i,/soften onion/i,/add tomato/i,/make wells/i]],
   ['egg-toast',[/crack the eggs/i,/cook the tomatoes/i,/add the eggs/i,/toast or warm/i]],
   ['chicken-rice',[/cook the rice/i,/cut the chicken/i,/cook chicken/i,/add lemon/i]],
   ['tomato-pasta',[/dice the tomatoes/i,/cook the pasta/i,/soften the onion/i,/drain the pasta/i]]
  ];
  const row=recipes.findIndex(([id,checks])=>r.id===id&&checks[i]?.test(line));
  if(row>=0)return '<span class="step-scene recipe-scene" role="img" aria-label="Step '+(i+1)+' illustration" style="--tech:'+(i*100/3)+'% '+(row*100/3)+'%"><small>Step '+(i+1)+'</small></span>';
  const actions=[[/\b(chop|cut|slic|dic|peel|grate|mince)/i,'Chop'],[/\b(rinse|wash|drain)/i,'Rinse'],[/\b(beat|whisk|mix|combine)/i,'Mix'],[/\b(fry|sear|brown|toast|saut)/i,'Pan cook'],[/\b(boil|simmer)/i,'Simmer'],[/\b(cover|steam|rest)/i,'Cover'],[/\b(oven|bake|roast)/i,'Roast'],[/\b(blitz|blend|purée|puree)/i,'Blend'],[/\b(stir|pan|cook|heat|toss)/i,'Stir']];
  const n=actions.findIndex(([re])=>re.test(line));
  const done=i===r.steps.length-1&&/serve|plate|garnish/i.test(line);
  if(done||n<0)return '<img class="step-dish" src="'+escape(photo(r))+'" loading="lazy" alt="Finished dish">';
  const label=actions[n][1];
  return '<span class="step-scene" role="img" aria-label="Technique example · '+label+'" style="--tech:'+(n%3)*50+'% '+Math.floor(n/3)*50+'%"><small>Technique · '+label+'</small></span>';
 }
 // Two source instructions mistranslated "beech beech mein". Normalize only those exact strings for display.
 const stepText=s=>s==='Bitch kept moving between bitches.'?'Stir occasionally.':
  s==='Bitch kept stirring in the bich so that the pod does not burn.'?'Stir occasionally to prevent the pods from burning.':s;
 window.MealdayUX={stepText,budget,bindMoves,moveHandle,step,escape,day};
})();

(()=>{
 const ux=window.MealdayUX;
 let foods,loading;
 const normalize=q=>q.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\b(tomato|potato)es\b/g,'$1').replace(/([a-z]{3,})s\b/g,'$1').replace(/[^\p{L}\d]+/gu,' ').trim();
 const aliases={aloo:'potato',pyaaz:'onion',pyaz:'onion',anda:'egg',chawal:'rice',tamatar:'tomato',palak:'spinach',aubergine:'eggplant',brinjal:'eggplant',cilantro:'coriander','بيض':'egg','طماطم':'tomato','بندورة':'tomato','بصل':'onion','بطاطس':'potato','أرز':'rice','ارز':'rice','عدس':'lentil','دجاج':'chicken','زبادي':'yogurt','ثوم':'garlic','جبن':'cheese','حليب':'milk','سبانخ':'spinach'};
 const terms=q=>normalize(q).split(' ').filter(w=>w&&!['and','with','و'].includes(w)).map(w=>aliases[w]||w);
 function init({ids,names}){
  const ingredients=Object.entries(names).filter(([key])=>key!=='water').map(([key,name])=>({key,name,words:terms(name)}));
  const byId=new Map(ingredients.map(x=>[x.key,x]));
  const list=Object.entries(ids).map(([id,items])=>({id,items,words:items.flatMap(k=>byId.get(k)?.words||[])}));
  foods={ingredients,list};
 }
 ux.index=()=>loading||(loading=(async()=>{
  try{
   const cached=JSON.parse(localStorage.getItem('mealday.public-catalogue.v1')||'null');
   if(cached?.snapshot&&Date.now()-cached.savedAt<604800000){
    const {ingredients,recipes}=cached.snapshot;
    init({names:Object.fromEntries(Object.entries(ingredients).map(([k,v])=>[k,v.name])),ids:Object.fromEntries(recipes.map(r=>[r.id,r.items.map(([key])=>key)]))});
    return;
   }
  }catch{}
  try{init((await import('/food-index.js?v=1')).default);}catch{loading=null;}
 })());
 // Arabic search works on translated names and pantry terms, without touching saved IDs.
 const arabic=q=>/[\u0600-\u06ff]/.test(q);
 const arabicTerms=text=>text.normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[ى]/g,'ي').replace(/ة/g,'ه')
  .split(/[^\p{L}\d]+/u).map(w=>w.replace(/^وال|^ال|^بال/,'')).filter(w=>w&&!['مع','و','في'].includes(w));
 let arabicIndex;
 function arabicData(){
  const data=window.MealdayLanguages?.food();
  if(!data||!foods)return null;
  if(!arabicIndex){
   const tags=new Map(foods.ingredients.map(r=>[r.key,arabicTerms(data.ingredients[r.name]||'')]));
   arabicIndex={tags,list:foods.list.map(r=>{
    const title=arabicTerms(data.titles[data.byId[r.id]]||'');
    return {...r,title,ar:title.concat(r.items.flatMap(k=>tags.get(k)||[]))};
   })};
  }
  return arabicIndex;
 }
 const hasArabic=(words,terms)=>terms.length&&terms.every(term=>words.some(w=>w===term||term.length>=2&&(w.startsWith(term)||w==='ب'+term||w==='و'+term)));
 const matches=(row,query)=>query.every(q=>row.words.some(w=>w===q||q.length>=3&&w.startsWith(q)));
 function matching(q){
  const words=terms(q);
  if(arabic(q)&&arabicData()){
   const search=arabicTerms(q);
   const found=arabicIndex.list.filter(r=>hasArabic(r.ar,search)||matches(r,words)&&words.length);
   return found.sort((a,b)=>Number(hasArabic(b.title,search))-Number(hasArabic(a.title,search))).map(r=>r.id);
  }
  return words.length&&normalize(q).length>=2&&foods?foods.list.filter(r=>matches(r,words)).map(r=>r.id):[];
 }
 ux.suggest=(q,state)=>{
  if(!foods)return '';
  const words=terms(q);
  const have=new Set([...(state.pantryMarked||[]),...Object.keys(state.pantry||{}).filter(k=>state.pantry[k]>0)]);
  const last=words.at(-1),ar=arabic(q)&&arabicData(),term=ar&&arabicTerms(q).at(-1);
  const rows=foods.ingredients.filter(r=>last?matches(r,[last])||term&&hasArabic(ar.tags.get(r.key),[term]):have.has(r.key))
    .sort((a,b)=>Number(have.has(b.key))-Number(have.has(a.key))||a.name.length-b.name.length);
  const names=[...new Map(rows.map(r=>[normalize(r.name),window.MealdayLanguages?.ingredient(r.name)||r.name])).values()].slice(0,4);
  return names.length?'<div class="food-suggest"><strong>'+(q?'Ingredients':'In your kitchen')+'</strong><div>'+names.map(name=>{
   const text=ux.escape(name),parts=q.split(/[,،]/);parts[parts.length-1]=name;
   return '<button type="button" data-action="recent-query" data-id="'+ux.escape(parts.join(', ').slice(0,100))+'">'+text+'</button>';
  }).join('')+'</div></div>':'';
 };
 ux.matches=matching;
 ux.expand=async(params,request,restriction)=>{
  const input=new URLSearchParams(params),q=input.get('q')||'';
  if(!q.trim())return request('/api/recipes?'+input);
  await Promise.all([ux.index(),arabic(q)&&window.MealdayLanguages?.loadFood()]);
  const ids=matching(q);
  if(!ids.length)return request('/api/recipes?'+input);
  const offset=Number(input.get('offset')),diet={Vegan:'vegan',Vegetarian:'vegetarian',Pescatarian:'fish','Non-vegetarian':'meat'}[input.get('diet')];
  const cuisine=input.get('cuisine'),slot=input.get('meal');
  const lookup=new URLSearchParams({ids:ids.join(','),...restriction});
  // The same eligibility rules apply whether the match comes from the name or ingredients.
  const [titles,batch]=await Promise.all([request('/api/recipes?'+input),request('/api/saved-recipes?'+lookup)]);
  const extras=batch.recipes.filter(r=>!r.name.toLowerCase().includes(q.trim().toLowerCase())&&(!diet||r.diet===diet)&&(!cuisine||cuisine===r.cuisine)&&(!slot||r.meals?.includes(slot)));
  const count=titles.count??titles.recipes.length;
  const start=Math.max(0,offset-count);
  const recipes=titles.recipes.concat(extras.slice(start,start+18-titles.recipes.length));
  return {recipes,next:offset+18<count+extras.length?offset+18:null};
 };
})();
