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
  let previewProfile;
  page.on('request', req => {
    const path = new URL(req.url()).pathname;
    if (req.method()==='POST' && path==='/api/filters/preview')
      previewProfile = req.postDataJSON().profile;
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
  await next();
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
  await root.locator('#back').click();
  await root.waitFor({ state: 'detached' });
  assert.equal(await page.locator('#entry-city').inputValue(),'Sharjah');
  await page.selectOption('#entry-city','Dubai');
  await page.getByRole('button', { name: 'Get started' }).click();
  const title = root.locator('h1');
  for (let n = 0; n < 14; n++) {
    console.log(n, await title.innerText());
    if(n===0){
      assert.equal(await root.locator('output').count(),1);
      await root.getByRole('button',{name:'One more'}).click();
      assert.equal(await root.locator('output').innerText(),'3');
    }
    if (n === 1) await root.locator('[data-area]').first().click();
    if (n === 2) await pick(2);
    if (n === 3) await pick(0);
    if (n === 5) await pick(4);
    if (n === 9){
      await pick(2);
      assert.equal(await root.locator('#ingredient').count(),0);
    }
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
    assert.equal(await root.locator('main').evaluate(e=>getComputedStyle(e).display),'flex');
    await page.setViewportSize({width:320,height:568});
    assert(await root.locator('section').evaluate(e=>e.scrollWidth<=e.clientWidth));
    await page.setViewportSize({width:390,height:844});
    assert(
      await root
        .locator('section')
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    );
    await next();
  }
  await root.locator('#delta').waitFor();
  await next();
  await root.locator('#google').waitFor();
  await root.locator('#back').click();
  await root.locator('[data-step="2"]').click();
  assert.equal(await root.locator('output').innerText(),'3');
  await next();
  await root.locator('#delta').waitFor();
  await snap('review');
  await next();
  await root.locator('#google').waitFor();
  await snap('account');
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
  // The plan engine runs in the browser. Verify the entire saved UAE profile.
  assert.deepEqual(state.profile,{
    name:'',city:'Dubai',neighbourhood:'Dubai Marina',shop:'Carrefour',people:3,
    routine:'office',days:[0,1,2,3,4],mealTypes:['dinner'],ramadanMeals:['iftar'],
    planGoals:['everyday'],priorities:['Everyday'],cuisines:['UAE mix'],cuisine:'UAE mix',
    diet:'Any',foodRules:['pork'],allergies:[],minutes:30,appliances:['Hob'],
    budget:150,usualWeeklySpend:320,filtersVersion:1,
  });
  // The estimate is cached before the usual spend is entered. Savings update locally.
  assert.deepEqual(previewProfile,{...state.profile,usualWeeklySpend:''});
  assert.equal(state.result.meals.length, 5);
  await page.evaluate(()=>{
    const key='mealday.android.v1';
    const saved=JSON.parse(localStorage.getItem(key));
    saved.profile.household={Adults:2,Children:1,Cats:1,Dogs:0};
    saved.profile.dislikedIngredients=['carrot'];
    localStorage.setItem(key,JSON.stringify(saved));
  });
  await page.reload();
  await page.locator('.uae-difference').click();
  await next();
  assert.equal(await root.locator('#area').inputValue(), 'Dubai Marina');
  await root.locator('#steps').click();
  await root.locator('[data-step="13"]').click();
  await root.locator('#delta').waitFor();
  assert.deepEqual(previewProfile.dislikedIngredients,['carrot']);
  assert.equal('household' in previewProfile,false);
  assert.equal(previewProfile.people,3);
  assert.deepEqual(errors, []);
  console.log('UAE plan, estimate, savings and reload passed');
} finally {
  await browser.close();
  server.close();
}
