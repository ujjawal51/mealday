const round = n => Math.round(n*1e6)/1e6;

export function missingGroceries(items,amounts){
  return items.map(item=>{
    const have=item.home===null?Number(amounts.get(item.id)):item.home;
    const need=round(Math.max(0,item.required-have));
    return {id:item.id,name:item.name,need,unit:item.unit};
  }).filter(item=>item.need>0);
}

// Replace only the lines this dinner contributed. Keep other groceries and checkmarks.
export function updateDinnerGroceries(extras,recipeId,missing){
  const previous=new Map(extras.filter(row=>row.pantryDinner===recipeId).map(row=>[row.ingredientId,row]));
  return [...extras.filter(row=>row.pantryDinner!==recipeId),...missing.map(item=>{
    const old=previous.get(item.id),quantity=item.need+' '+item.unit;
    return {id:old?.id||crypto.randomUUID(),ingredientId:item.id,pantryDinner:recipeId,name:item.name,quantity,checked:old?.quantity===quantity&&old.checked===true};
  })];
}

export function openPantryDinners({dialog,openDialog,esc,context,add}){
  openDialog('Dinner from your pantry','',
    '<form id="pantry-dinner-search"><label class="field">What do you have?<textarea class="control" name="query" rows="2" maxlength="600" placeholder="Ghar mein paneer, shimla mirch aur do roti hain."></textarea></label><button class="button green wide">Find dinners</button></form><div class="pantry-dinner-results" aria-live="polite"></div>');
  const form=dialog.querySelector('form'),output=dialog.querySelector('.pantry-dinner-results');
  let response,activeMeal,requestNumber=0,searchContext;
  const current=()=>dialog.open&&form.isConnected;
  const availableContext=()=>JSON.stringify(context());
  function cards(){
    activeMeal=null;
    const {results,unknown,servings}=response;
    const note=unknown.length?'<p>Unrecognized: '+unknown.map(esc).join(', ')+'</p>':'';
    output.innerHTML=note+(results.length?'<p>Dinner for '+servings+'</p>'+results.map((recipe,i)=>
      '<button type="button" class="pantry-dinner-choice" data-meal="'+i+'"><strong>'+esc(recipe.name)+'</strong><small>'+recipe.minutes+' min · '+recipe.matches+' pantry '+(recipe.matches===1?'match':'matches')+'</small></button>').join(''):
      '<p>No matching dinners. Try another ingredient or check your dinner preferences.</p>');
  }
  function amounts(){return new Map([...output.querySelectorAll('[data-home]')].map(el=>[el.dataset.home,el.value]));}
  function showMissing(){
    const missing=missingGroceries(activeMeal.items,amounts());
    output.querySelector('[data-missing]').innerHTML=missing.length?'<h4>To buy</h4><ul>'+missing.map(i=>'<li>'+esc(i.name)+' · '+i.need+' '+esc(i.unit)+'</li>').join('')+'</ul>':'<p>Everything is in your pantry.</p>';
    output.querySelector('[type="submit"]').textContent=missing.length?'Add missing groceries':'Done';
  }
  function review(meal){
    activeMeal=meal;
    const unknown=meal.items.filter(i=>i.home===null);
    output.innerHTML='<button class="button ghost small" type="button" data-back>← Dinners</button><h3>'+esc(meal.name)+'</h3><p>'+response.servings+' servings · '+meal.minutes+' min</p>'+
      '<details><summary>Cooking steps</summary><ol>'+meal.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol></details>'+
      '<form class="pantry-dinner-review">'+(unknown.length?'<h4>Confirm amounts at home</h4>'+unknown.map(i=>
        '<label class="field">'+esc(i.name)+' · need '+i.required+' '+esc(i.unit)+'<span class="pantry-dinner-amount"><input aria-label="'+esc(i.name+' at home in '+i.unit)+'" class="control" type="number" step="any" min="0" max="1000000" inputmode="decimal" placeholder="'+esc(i.unit)+'" data-home="'+esc(i.id)+'" required><button class="button ghost small" type="button" data-enough="'+esc(i.id)+'">Have enough</button></span></label>').join(''):'')+
      '<div data-missing></div><button class="button green wide" type="submit"></button></form>';
    showMissing();
    output.querySelector('h3').scrollIntoView({block:'nearest'});
  }
  form.elements.query.addEventListener('input',()=>{++requestNumber;response=null;activeMeal=null;output.replaceChildren();form.querySelector('button').disabled=false;});
  form.onsubmit=async event=>{
    event.preventDefault();
    const mine=++requestNumber,payload=context(),query=form.elements.query.value.trim();
    activeMeal=null;response=null;searchContext=JSON.stringify(payload);
    if(!query&&!Object.values(payload.pantry).some(n=>n>0)&&!payload.marked.length){
      output.textContent='Enter an ingredient or select one in Kitchen.';form.elements.query.focus();return;
    }
    const submit=form.querySelector('button');submit.disabled=true;output.textContent='Finding dinners…';
    try{
      const res=await fetch('/api/pantry-dinners',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,query})});
      if(!res.ok)throw Error();
      const data=await res.json();
      if(!current()||mine!==requestNumber)return;
      response=data;cards();
    }catch{if(current()&&mine===requestNumber)output.textContent='Dinners could not load. Try again.';}
    finally{if(current()&&mine===requestNumber)submit.disabled=false;}
  };
  output.onclick=event=>{
    const b=event.target.closest('button');if(!b||!response)return;
    if(b.hasAttribute('data-meal'))review(response.results[Number(b.dataset.meal)]);
    if(b.hasAttribute('data-back'))cards();
    if(b.hasAttribute('data-enough')){
      const field=b.closest('label').querySelector('input');
      field.value=activeMeal.items.find(i=>i.id===b.dataset.enough).required;
      showMissing();
    }
  };
  output.oninput=event=>{if(event.target.hasAttribute('data-home'))showMissing();};
  output.onsubmit=event=>{
    event.preventDefault();
    if(!current()||!activeMeal)return;
    if(searchContext!==availableContext()){output.textContent='Your kitchen changed. Find dinners again.';activeMeal=null;return;}
    const missing=missingGroceries(activeMeal.items,amounts());
    add(activeMeal.id,missing);
  };
  form.elements.query.focus();
}
