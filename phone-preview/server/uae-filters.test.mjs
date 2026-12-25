import test from 'node:test';
import assert from 'node:assert/strict';
import { previewFilters, retailWeekInputs, api } from '../dist/api.js';
import { allowedIngredient } from '../dist/uae-rules.js';
const profile = {
  shop: 'Carrefour',
  city: 'Dubai',
  neighbourhood: 'Dubai Marina',
  people: 2,
  days: [0, 2],
  mealTypes: ['dinner'],
  ramadanMeals: ['iftar'],
  budget: 600,
  minutes: 60,
  appliances: ['Hob', 'Oven'],
  allergies: [],
  cuisine: 'UAE mix',
  diet: 'Any',
  routine: 'office',
  planGoals: ['economy', 'pantry'],
  foodRules: ['beef'],
  usualWeeklySpend: 220,
};
test('Backend computes signed savings from planned packs and ignores a submitted total', () => {
  const first = previewFilters({ profile, total: 1, seed: 1 });
  assert.equal(first.portions, 4);
  assert.ok(first.total > 0);
  for (const change of [10, 0, -0.25]) {
    const result = previewFilters({
      profile: { ...profile, usualWeeklySpend: first.total + change },
      seed: 1,
    });
    assert.equal(result.difference, change);
  }
  assert.equal(
    previewFilters({ profile: { ...profile, usualWeeklySpend: '' } })
      .difference,
    null,
  );
});
test('Unsupported filters and inconsistent Ramadan slots fail closed', () => {
  for (const edit of [
    { routine: 'invalid' },
    { foodRules: ['x'] },
    { planGoals: ['packed', 'packed'] },
    { ramadanMeals: ['suhoor'] },
    { usualWeeklySpend: -1 },
    { neighbourhood: 'a'.repeat(49) },
  ])
    assert.throws(() => previewFilters({ profile: { ...profile, ...edit } }));
});
test('Food exclusions are enforced in retail meal pools and recipe search', async () => {
  const pools = retailWeekInputs({ profile });
  assert.ok(pools.candidates.length);
  assert.ok(
    pools.candidates.every((r) => r.lines.every((l) => !/beef/i.test(l.name))),
  );
  const url = new URL('https://local.test/api/recipes?foodRules=beef&q=beef');
  const res = await api(new Request(url), url);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).count, 0);
});
test('Declared meat, alcohol and onion exclusions distinguish labelled ingredients', () => {
  const ok = (name, rule, kind = 'plant') =>
    allowedIngredient({ name, kind }, [rule]);
  assert.equal(ok('Chicken breast', 'halal', 'meat'), false);
  assert.equal(ok('Halal-labelled lean beef strips', 'halal', 'meat'), true);
  assert.equal(ok('Non-halal meat', 'halal', 'meat'), false);
  assert.equal(ok('Pork', 'pork'), false);
  assert.equal(ok('Red wine', 'alcohol'), false);
  assert.equal(ok('Alcohol-free distilled vinegar', 'alcohol'), true);
  assert.equal(ok('Spring onions', 'alliums'), false);
});
