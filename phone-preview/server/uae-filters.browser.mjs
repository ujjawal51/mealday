import { fixturePacks } from './retail-browser-fixture.mjs';
// Fresh guest on the production entrypoint, with the published catalogue and no external writes.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createApp } from './app.mjs';
import { catalogueDocuments } from './recipe-catalogue.mjs';
const rows = catalogueDocuments();
const server = createServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
server.on(
  'request',
  createApp({
    qualityFood: fixturePacks,
    origin,
    store: {
      publishedRecipes: async () => rows,
      storePriceRecords: async () => [],
    },
  }),
);
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const root = page.locator('#uae-filters');
  const next = () => root.locator('footer button').first().click();
  const pick = (i) => root.locator('[data-i="' + i + '"]').click();
  const snap = async (n) => {
    if (process.env.MEALDAY_SCREEN_DIR)
      await page.screenshot({
        path: process.env.MEALDAY_SCREEN_DIR + '/real' + n + '.png',
      });
  };
  await page.goto(origin);
  await page.locator('.entry-splash').waitFor();
  await snap('splash');
  await page.locator('.entry-welcome').waitFor();
  await page.selectOption('#entry-city','Sharjah');
  assert.equal(await page.locator('.home-previews, .preview-carousel').count(), 0);
  for (const [width, height] of [[320,568],[360,640],[390,844],[430,932]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await snap('home'+width);
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    assert.deepEqual(size, [width, height]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Get started' }).click();
  assert.equal(new URL(page.url()).hash, '#filters');
  assert.equal(await root.locator('select option:checked').innerText(),'Sharjah');
  assert.equal(await page.locator('#main').isVisible(), false);
  for (const width of [320, 360, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.deepEqual(await root.boundingBox(), { x: 0, y: 0, width, height: 844 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goBack();
  await root.waitFor({ state: 'detached' });
  await page.locator('#main').waitFor();
  await page.goForward();
  await root.locator('#close').click();
  await root.waitFor({ state: 'detached' });
  assert.equal(await page.locator('#entry-city').inputValue(),'Sharjah');
  await page.selectOption('#entry-city','Dubai');
  await page.getByRole('button', { name: 'Get started' }).click();
  const title = root.locator('h1');
  for (let n = 0; n < 14; n++) {
    console.log(n, await title.innerText());
    if (n === 0) await root.locator('[data-area]').first().click();
    if (n === 1) await pick(2);
    if (n === 3) await pick(0);
    if (n === 5) await pick(4);
    if (n === 9) await pick(2);
    if (n === 10) await pick(0);
    if (n === 13) {
      await root.locator('#usual').fill('320');
      await root
        .locator('#delta')
        .waitFor({ timeout: 30000 })
        .catch(async (e) => {
          console.log(await root.locator('#estimate').innerText());
          throw e;
        });
      assert.match(await root.locator('#what').innerText(), /SAVINGS/i);
      await root.locator('#usual').fill('1');
      assert.match(await root.locator('#what').innerText(), /EXTRA/i);
      await root.locator('#usual').fill('320');
    }
    await snap(n);
    assert(
      await root
        .locator('section')
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    );
    await next();
  }
  await root.locator('#delta').waitFor();
  await next();
  await page
    .waitForSelector('.uae-difference', { timeout: 35000 })
    .catch(async (e) => {
      console.log((await root.innerText()).slice(0, 220));
      throw e;
    });
  await snap('week');
  const state = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mealday.android.v1')),
  );
  assert.deepEqual(state.profile.foodRules, ['pork']);
  assert.deepEqual(state.profile.ramadanMeals, ['iftar']);
  assert.equal(state.profile.shop, 'Carrefour');
  assert.equal(state.profile.neighbourhood, 'Dubai Marina');
  assert.equal(state.profile.routine, 'office');
  assert.equal(state.profile.usualWeeklySpend, 320);
  assert.equal(state.result.meals.length, 5);
  await page.reload();
  await page.locator('.uae-difference').click();
  assert.equal(await root.locator('#area').inputValue(), 'Dubai Marina');
  assert.deepEqual(errors, []);
  console.log('UAE plan, estimate, savings and reload passed');
} finally {
  await browser.close();
  server.close();
}
