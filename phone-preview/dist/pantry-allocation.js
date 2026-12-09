// Allocate confirmed household stock once, in the order dinners were added.
const round = value => Math.round(value * 1e6) / 1e6;
const savedAmount = (pantry, sources) => round(sources.reduce((sum,[id,factor]) => sum + (pantry[id] || 0) * factor, 0));

export function reviseDinners(state, meal, amounts) {
  const previous = state.pantryDinners || {meals:[], stock:{}};
  const meals = previous.meals.slice(), stock = {...previous.stock};
  const index = meals.findIndex(row => row.id === meal.id);
  const items = meal.items.map(({id,name,unit,required,home,sources=[[id,1]],reported}) => {
    const saved = savedAmount(state.pantry,sources);
    if (!stock[id] || reported || home === null) {
      stock[id] = {sources,saved,amount:home === null ? Number(amounts.get(id) || 0) : home};
    }
    return {id,name,unit,required};
  });
  const dinner = {id:meal.id,name:meal.name,items};
  if (index < 0) meals.push(dinner);
  else meals[index] = dinner;
  return {meals,stock};
}

export function recountStock(ledger, id, pantry) {
  const stock = {...ledger.stock};
  for (const [key,record] of Object.entries(stock)) {
    if (!record.sources.some(([source]) => source === id)) continue;
    const amount = savedAmount(pantry,record.sources);
    stock[key] = {...record,amount,saved:amount};
  }
  return {...ledger,stock};
}

export function removeDinner(ledger,id) {
  const meals = ledger.meals.filter(meal => meal.id !== id);
  const needed = new Set(meals.flatMap(meal => meal.items.map(item => item.id)));
  return {meals,stock:Object.fromEntries(Object.entries(ledger.stock).filter(([key]) => needed.has(key)))};
}

export function dinnerBasket(state, raw=state.pantry, ledger=state.pantryDinners) {
  if (!ledger) return {pantry:raw,extras:state.extraGroceries || []};
  const pantry = {...raw}, remaining = new Map(), missing = [];
  const owned = new Set([...(state.pantryDinners?.meals || []),...ledger.meals].map(meal => meal.id));
  const extras = (state.extraGroceries || []).filter(row => !owned.has(row.pantryDinner));
  const previous = new Map((state.extraGroceries || []).map(row => [row.pantryDinner+'/'+row.ingredientId,row]));
  for (const meal of ledger.meals) for (const item of meal.items) {
    const record = ledger.stock[item.id];
    if (!remaining.has(item.id)) {
      const saved = savedAmount(raw,record.sources);
      remaining.set(item.id,saved === record.saved ? record.amount : saved);
    }
    const available = remaining.get(item.id);
    const used = Math.min(available,item.required);
    remaining.set(item.id,round(available-used));
    const need = round(item.required-used);
    if (!need) continue;
    const key = meal.id+'/'+item.id, quantity = need+' '+item.unit, old = previous.get(key);
    const row = {id:old?.id || 'dinner/'+key,pantryDinner:meal.id,ingredientId:item.id,name:item.name,quantity,
      need,unit:item.unit,checked:old?.quantity===quantity && old.checked===true};
    missing.push(row);
  }
  for (const [id,amount] of remaining) {
    for (const [source] of ledger.stock[id].sources) delete pantry[source];
    if (amount>0) pantry[id]=amount;
  }
  return {pantry,extras:extras.concat(missing)};
}
