// Mealday's editorial adaptations. Quantities are per serving and the times are estimates.
const sunflowerOil='kg-5c1aaaa8c917';
const cashews='reviewed-raw-cashews';

export const correctionIngredients={
  [sunflowerOil]:{kind:'plant',name:'Sunflower Oil',pack:100,unit:'ml',price:5,category:'Pantry',allergens:[]},
  [cashews]:{kind:'plant',name:'Unsalted raw cashews',pack:100,unit:'g',price:10,category:'Pantry',allergens:['Tree nuts']},
};
const dal='Cook the measured red lentils in water until tender. In a small pan warm the listed olive oil with the ground cumin and diced tomatoes, then stir them into the lentils.';
const roti='Warm the listed ready-to-eat roti according to the packet.';
const cucumber='Slice the measured cucumber and serve it on the side.';

const corrections=new Map([
  ['kaggle-299',{time:40,steps:[
    'Drain and crumble the tofu. Dice the onion, red pepper and tomato, and finely chop the green chilli and coriander.',
    'Warm the measured sunflower oil in a frying pan. Stir in the cumin seeds, then soften the onion, pepper and green chilli over medium heat.',
    'Add the tomato, turmeric, red chilli powder and black pepper. Cook until the tomato softens, then fold in the tofu and salt.',
    'Stir over medium heat until the tofu is hot throughout. Finish with the chopped coriander.',
  ]}],
  ['kaggle-457',{time:35,steps:[
    'Mix the wheat, rice and gram flours with chopped spinach and onion, both forms of cumin, turmeric, chilli powder and salt.',
    'Add warm water in small amounts to make a soft dough. Cover and rest for 10 minutes.',
    'Use a little of the measured sunflower oil on your hands and pat the dough into thin rounds on parchment. Peel the parchment off as you transfer each round to a warm skillet.',
    'Brush the skillet and the flatbreads with the remaining measured oil. Cook both sides over medium heat until browned and cooked through.',
  ]}],
  ['kaggle-1567',{time:65,wait:40,add:[[sunflowerOil,5]],steps:[
    'Soak the flattened rice in water for 30 minutes, then drain and mash it. Mix with the rice flour, chopped dill and green chilli, cumin seeds and salt.',
    'Gradually mix in warm water until the dough holds together. Cover and rest for 10 minutes.',
    'Pat portions into thin rounds on parchment with oiled hands. Use the listed sunflower oil for both shaping and cooking.',
    'Peel each round off the parchment into a warm skillet. Cook on both sides until browned and cooked through.',
  ]}],
  ['kaggle-3273',{time:160,wait:120,add:[[sunflowerOil,5]],steps:[
    'Soak the chana dal in water for two hours and drain it. Finely chop the curry leaves, onion and green chilli.',
    'Combine the drained dal, rice flour, chopped vegetables and leaves, sesame seeds, ginger-garlic paste, turmeric, chilli powder and salt. Add water gradually to form a soft dough.',
    'Pat the dough into thin rounds. Use the measured sunflower oil to grease your hands and the skillet.',
    'Cook the rounds over medium heat on both sides until the dough is cooked through and the dal is tender.',
  ]}],
  ['kaggle-1295-complete',{time:65,components:['Jowar and whole-wheat roti','Red lentil dal','Cucumber'],steps:[
    'Reserve a little of the measured wheat flour for rolling. Mix the rest with the jowar flour, salt and black pepper. Add warm water gradually and knead with the listed sunflower oil.',
    'Divide the dough into portions, dust with the reserved flour and roll thin. Cook the rotis on a warm skillet, flipping until both sides have brown spots and are cooked.',
    dal,cucumber,
  ]}],
  ['kaggle-3467-complete',{time:95,components:['Kongunadu potato kurma','Red lentil dal','Roti','Cucumber'],steps:[
    'Cube the potatoes, boil in water until tender, and drain.',
    'Dry-toast the chana dal, dried chillies, fennel, cumin seeds, peppercorns, cloves, cinnamon and bay leaf until fragrant. Let cool, then blend with the fresh coconut and a little water.',
    'Heat the measured sunflower oil and soften the chopped onion, ginger and garlic. Add the tomato puree, turmeric, salt, ground spice paste and potatoes.',
    'Simmer until the potatoes are hot and coated in the gravy. Sprinkle over the chopped coriander.',
    dal,roti,cucumber,
  ]}],
  ['kaggle-4811-complete',{time:75,components:['Bottle gourd and cashew curry','Red lentil dal','Roti','Cucumber'],add:[[sunflowerOil,5],[cashews,10]],steps:[
    'Gently toast the cinnamon, cloves, coriander seeds, mustard seeds, peppercorns and dried chilli. Cool and grind with a little water.',
    'Warm the measured sunflower oil, stir in the asafoetida, then soften the onion with the chopped cashews. Add diced bottle gourd, turmeric, salt and the spice paste.',
    'Cover and simmer until the gourd is tender. Mix the gram flour with cold water, stir it into the curry and simmer until thickened.',
    'Stir in the measured coconut milk and warm gently. Finish with the chopped coriander.',
    dal,roti,cucumber,
  ]}],
  ['kaggle-5553',{time:65,add:[[sunflowerOil,3.3333]],steps:[
    'Set aside a little of the measured wheat flour for rolling. Mix the rest with half the salt and water. Knead into a soft dough and cover it while you make the filling.',
    'Drain and crumble the tofu. Stir in finely diced green pepper, chopped green chilli and coriander, ground cumin and the remaining salt.',
    'Divide the dough and filling into equal portions. Enclose a portion of filling in each piece of dough and gently roll it out with the reserved flour.',
    'Use the measured sunflower oil to lightly brush the parathas as they cook. Flip them on a warm skillet until the dough is cooked through and both sides are browned.',
    cucumber,
  ]}],
]);

const affected = new Set([...corrections.keys()].map(id=>id.replace(/-complete$/,'')));
const affectedId=id=>typeof id==='string'&&affected.has(id.replace(/-complete$/,''));
export const recipeNeedsCorrection=(id,base)=>affectedId(id)||affectedId(base);
export const recipeOnHold=(id,base)=>recipeNeedsCorrection(id,base)&&!corrections.has(id);
export const currentRecipeRevision=1;

export function correctRecipe(recipe){
  const correction=corrections.get(recipe.id);
  if(!correction||(recipe.ingredientRevision===currentRecipeRevision&&
    recipe.steps?.length===correction.steps.length&&recipe.steps.every((step,index)=>step===correction.steps[index])))return recipe;
  const {time,wait=0,steps,components,add=[]}=correction;
  const items=new Map(recipe.items);
  for(const [id,amount] of add)items.set(id,(items.get(id)||0)+amount);
  return {...recipe,time,timing:{prepMinutes:0,cookMinutes:time-wait,waitMinutes:wait,estimated:true},
    items:[...items],steps,ingredientRevision:currentRecipeRevision,qualityReview:undefined,
    ...(components?{name:components.join(' + '),componentNames:components,mealAssemblyVersion:2}:{})};
}
export const correctedCatalogue = recipes => recipes.filter(r=>!recipeOnHold(r.id,r.baseRecipeId)).map(correctRecipe);
