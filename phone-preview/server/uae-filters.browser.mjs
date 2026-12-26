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
  // Simulate an unavailable or stale standalone stylesheet in a mobile tab.
  await page.route("**/uae-filters.css*",route=>route.abort());
  // A legacy bookmark must show the same login as the end of onboarding.
  for(const path of ['/login.html','/signup.html']){
    await page.goto(origin+path);
    await root.locator('.login-banner').waitFor();
    assert.equal(new URL(page.url()).hash,'#login');
    await root.locator('#back').click();
    await root.waitFor({state:'detached'});
  }
  // Emulate an older index that still requests the previous app bundle.
  await page.route(origin+'/',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace(/client-[a-f0-9]{12}\.js/,'client-000000000000.js')});
  });
  await page.goto(origin);
  await page.locator('.entry-welcome').waitFor();
  await page.locator('.entry-more').click();
  await page.getByRole('button',{name:'Guided setup'}).click();
  await root.locator('h1').waitFor();
  assert.equal(await root.locator('h1').innerText(),'Your location');
  assert.equal(await root.locator('.list [aria-pressed=true] i').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(207, 53, 30)');
  await root.locator('#back').click();
  await root.waitFor({state:'detached'});
  await page.unroute(origin+'/');
  await page.goto(origin);
  await page.locator('.entry-splash').waitFor();
  await snap('splash');
  for (const width of [320,390,412,510,576,768]) {
    await page.setViewportSize({width,height:844});
    const splash = page.locator('.entry-splash');
    assert.deepEqual(await splash.boundingBox(), {x:0,y:0,width,height:844});
    assert.equal(await page.locator('#main').evaluate(el=>getComputedStyle(el).backgroundColor), 'rgb(239, 69, 47)');
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('.entry-welcome').waitFor();
  await page.selectOption('#entry-city','Sharjah');
  assert.equal(await page.locator('.home-previews, .preview-carousel').count(), 0);
  for (const [width, height] of [[320,568],[360,640],[390,844],[430,932],[510,952],[576,1075],[768,1024]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await snap('home'+width);
    const hero = await page.locator('.entry-sun').boundingBox();
    assert.equal(hero.x,0);
    assert.equal(hero.width,width);
    assert.ok((await page.locator('.entry-actions button').first().boundingBox()).width<=400);
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    assert.deepEqual(size, [width, height]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Get started' }).click();
  assert.equal(new URL(page.url()).hash, '#filters');
  assert.match(await root.locator('[aria-pressed=true]').innerText(),/Sharjah/);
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
  const titles=['Your location','Home','Your supermarket','Weekly budget','Cooking days',
    'Your meals','Cooking time','Your cuisines','Diet & Halal','Allergies'];
  for (const [n,heading] of titles.entries()) {
    assert.equal(await title.innerText(),heading);
    console.log(n,heading);
    assert.equal(await root.locator('#steps').getAttribute('aria-label'),'All filters, step '+(n+1)+' of 10');
    if(n===0){
      const landmarks=root.locator(".list .landmark");
      assert.equal(await landmarks.count(),7);
      await landmarks.evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())));
      assert.equal(new Set(await landmarks.evaluateAll(nodes=>nodes.map(img=>img.src))).size,7);
      await pick(1);
      assert.match(await root.locator(".list [aria-pressed=true]").innerText(),/Abu Dhabi/);
    }
    if(n===1){
      assert.equal(await root.locator('output').count(),2);
      await root.locator('[aria-label="Increase Children"]').click();
      assert.match(await root.locator('.note').innerText(),/3 servings/);
    }
    if(n===2){
      const logos=root.locator(".list .art img");
      assert.equal(await logos.count(),8);
      await logos.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
      for(const width of [320,390]){
        await page.setViewportSize({width,height:844});
        assert((await root.locator("footer button").boundingBox()).width>width*0.65);
        const cards=await root.locator('.stores button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
        assert.equal(cards.length,9);
        assert(cards[0].width>cards[1].width*2);
        for(let i=1;i<9;i+=2)assert(cards[i].top===cards[i+1].top && cards[i].right<cards[i+1].left);
        assert((await logos.first().boundingBox()).height>=56);
      }
      await pick(2);
      assert.equal(await root.locator('.stores [aria-pressed=true]').count(),1);
    }
    if(n===3){
      await root.locator('#budget').fill('0');
      assert(await root.locator('footer button').isDisabled());
      const amount=root.locator('#budget');
      const preset=value=>root.locator('[data-amount="'+value+'"]');
      await preset(150).click();
      assert.equal(await amount.inputValue(),'150');
      assert.equal(await root.locator('.money b').count(),0);
      await amount.fill('173.25');
      assert(await root.locator('footer button').isEnabled());
      assert.equal(await root.locator('[data-amount][aria-pressed=true]').count(),0);
      await next();
      await root.locator('#back').click();
      assert.equal(await amount.inputValue(),'173.25');
      await root.locator('input[type=range]').press('End');
      assert.equal(await amount.inputValue(),'5000');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await preset(350).click();
      await root.locator('.money b').waitFor();
      await preset(500).click();
      await root.locator('.money b').waitFor({state:'detached'});
      assert.equal(await amount.inputValue(),'500');
      assert.equal(await preset(500).getAttribute('aria-pressed'),'true');
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    if(n===4){
      const schedule=i=>root.locator('[data-preset="'+i+'"]');
      const selected=root.locator('.calendar [aria-pressed=true]');
      await schedule(2).click();
      assert.equal(await selected.count(),7);
      await schedule(0).click();
      assert.equal(await selected.count(),5);
      await schedule(1).click();
      await pick(5);await pick(6);
      assert(await root.locator('footer button').isDisabled());
      await pick(5);await pick(6);
      assert.equal(await schedule(1).getAttribute('aria-pressed'),'true');
      assert.equal(await selected.count(),2);
    }
    if(n===5){
      assert.equal(await root.locator('[data-i]').count(),3);
      await pick(0);await pick(1);
    }
    if(n===6){
      assert.equal(await root.locator('.times .choice').count(),5);
      await pick(3);
    }
    if(n===7)await pick(3);
    if(n===8){
      await pick(1);
      await root.locator('#halal').click();
      assert.equal(await root.locator('#halal').getAttribute('aria-checked'),'true');
    }
    if(n===9){
      const search=root.locator('#allergy-search');
      await search.fill('eggs');
      await pick(2);
      await search.fill('dairy');
      assert(await root.locator('[data-i="1"]').isVisible());
      assert(await root.locator('[data-i="2"]').isVisible());
      await search.fill('zzzz');
      assert(await root.locator('#empty').isVisible());
      await search.fill('');
    }
    if([5,7,8,9].includes(n)){
      const images=root.locator('.choice img');
      assert.equal(await images.count(),({5:3,7:5,8:6,9:10})[n]);
      await images.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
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
  await root.locator("#google").waitFor();
  assert.equal(await title.innerText(),"Sign in to Mealday");
  assert.equal(await root.locator(".ticket,.coach,.row").count(),0);
  await root.locator("#back").click();
  assert.equal(await title.innerText(),"Allergies");
  assert.equal(await root.locator('[data-i="2"]').getAttribute("aria-pressed"),"true");
  await page.route('**/api/auth/google/challenge*',route=>route.fulfill({json:{clientId:'test',nonce:'test'}}));
  await page.evaluate(()=>{
    window.google={accounts:{id:{
      initialize(){},
      renderButton(el,options){
        const button=document.createElement('button');
        button.textContent='Continue with Google';
        button.style.cssText='height:40px;background:white;border:1px solid #ddd;width:'+options.width+'px;max-width:100%';
        el.append(button);
      }
    }}};
  });
  await next();
  await root.locator("#google").waitFor();
  await root.locator("#google button").first().waitFor();
  await snap("account");
  for(const [width,height] of [[320,568],[390,844],[570,688]]){
    await page.setViewportSize({width,height});
    await root.locator(".dishes img").evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    await snap("login"+width);
    assert.equal(await root.locator(".login-banner").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(255, 202, 76)");
    assert.equal(await root.locator(".cake").count(),0);
    assert((await root.locator(".wordmark").boundingBox()).y>=(await root.locator("section").boundingBox()).y);
    assert(await root.locator("section").evaluate(e=>e.scrollWidth<=e.clientWidth));
    assert((await root.locator("footer button").boundingBox()).y+50<=height);
  }
  await page.setViewportSize({width:390,height:844});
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
  assert.equal(state.profile.people,3);
  assert.deepEqual(state.profile.household,{Adults:2,Children:1});
  assert.deepEqual(state.profile.foodRules,['halal']);
  assert.deepEqual(state.profile.allergies,['Egg']);
  assert.equal(state.profile.diet,'Vegetarian');
  assert.equal(state.profile.city,'Abu Dhabi');
  assert.equal(state.profile.shop,'Carrefour');
  assert.equal(state.profile.budget,500);
  assert.deepEqual(state.profile.days,[5,6]);
  assert.deepEqual(state.profile.mealTypes,['breakfast','lunch','dinner']);
  assert.equal(state.profile.minutes,60);
  assert.deepEqual(state.profile.cuisines,['South Asian']);
  assert.equal(state.result.meals.length,6);
  assert.match(await page.locator('.uae-difference').innerText(),/budget/i);
  await page.reload();
  await page.locator('.uae-difference').click();
  assert.match(await root.locator('[aria-pressed=true]').innerText(),/Abu Dhabi/);
  await root.locator('#steps').click();
  await root.locator('[data-step="8"]').click();
  assert.equal(await root.locator('#halal').getAttribute('aria-checked'),'true');
  await next();
  assert.equal(await root.locator('[data-i="2"]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors, []);
  console.log('UAE plan, estimate, savings and reload passed');
} finally {
  await browser.close();
  server.close();
}
