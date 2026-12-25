// Apply the same declared-ingredient checks to planning, swaps and pantry suggestions.
// A catalogue name is not retailer certification.
export const foodRules = ['halal', 'pork', 'alcohol', 'beef', 'alliums'];
export const routines = ['office', 'home', 'hybrid', 'shifts', 'flexible'];
export const goals = [
  'economy',
  'quick',
  'packed',
  'pantry',
  'family',
  'protein',
  'everyday',
  'fresh',
  'comfort',
];
export function allowedIngredient(item, rules = []) {
  if (!rules.length) return true;
  if (!item?.name) return false;
  const name = item.name.toLowerCase();
  if (
    (rules.includes('pork') || rules.includes('halal')) &&
    /\b(pork|lard|prosciutto|ham|bacon|pancetta)\b/.test(name)
  )
    return false;
  if (
    rules.includes('halal') &&
    item.kind === 'meat' &&
    (!/\bhalal\b/.test(name) || /non[- ]?halal/.test(name))
  )
    return false;
  if (
    rules.includes('alcohol') &&
    /\b(alcohol|wine|beer|rum|vodka|brandy|sake|mirin|whisk[ey]+)\b/.test(
      name.replace(/alcohol[- ]free/g, ''),
    )
  )
    return false;
  if (rules.includes('beef') && /\b(beef|veal|bovine)\b/.test(name))
    return false;
  if (
    rules.includes('alliums') &&
    /\b(onions?|garlic|scallions?|shallots?)\b/.test(name)
  )
    return false;
  return true;
}
