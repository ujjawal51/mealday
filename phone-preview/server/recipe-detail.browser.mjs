// Synthetic guest kitchen and packaged recipes; no production accounts or paid API calls.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
const state={profile:{name:'Recipe test',shop:'Carrefour',city:'Dubai',people:1,days:[0],mealTypes:['dinner'],budget:100},favorites:[],pantry:{},checked:[],result:{total:15,plan:[{recipeId:'arab-shakshuka',day:0,meal:'dinner'}],items:[],meals:[{id:'arab-shakshuka',name:'Classic Shakshuka with Pita',day:0,meal:'dinner',minutes:30,diet:'vegetarian',cuisine:'Arab',ingredientCost:15,imageUrl:'/recipes/arab-shakshuka.webp'}]}};
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;server.on('request',createApp({origin,store:{storePriceRecords:async()=>[]}}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.addInitScript(value=>{if(!localStorage.getItem('mealday.android.v1'))localStorage.setItem('mealday.android.v1',JSON.stringify(value));},state);
 const page=await context.newPage();await page.goto(origin);await page.locator('.meal-open').click();
 await page.getByRole('heading',{name:'Classic Shakshuka with Pita',exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('.recipe-cover>img')?.naturalWidth>0);
 assert.equal(await page.locator('.nav').isVisible(),false);
 assert.equal(await page.locator('.macro-value').count(),4);
 assert.match(await page.locator('.recipe-actions>p').innerText(),/Cook time: 30 min.*Serves: 1/);
 assert.equal(await page.getByRole('button',{name:'Ingredients',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.recipe-quality').getAttribute('open'),null);
 const cover=page.locator('.recipe-cover>img'),image=await cover.getAttribute('src');
 const inside=page.getByRole('button',{name:'Show image 2 of 2: ingredients',exact:true});
 const track=page.locator('.gallery-track');
 assert.equal(await page.getByRole('button',{name:/^(Dish photo|What’s inside)$/}).count(),0);
 const dishBox=await track.boundingBox(),dishHeight=dishBox.height;
 assert(Math.abs(dishBox.width / dishHeight - 1.15)<.01);
 assert.equal((await cover.boundingBox()).height,dishHeight);
 assert.equal(await cover.evaluate(img=>getComputedStyle(img).objectFit),'cover');
 await track.focus();
 await page.keyboard.press('ArrowRight');
 await page.waitForSelector('.recipe-gallery[data-active="ingredients"]');
 const board=page.locator('.recipe-ingredient-board');
 const callouts=board.locator('.poster-note');
 assert.equal(await inside.getAttribute('aria-pressed'),'true');
 assert.equal(await board.locator('.visual-dish>img').getAttribute('src'),image);
 assert(await callouts.count()>0&&await callouts.count()<=5);
 const original=await callouts.first().locator('small').innerText();
 await page.getByLabel('Recipe servings').fill('2');
 await page.getByLabel('Recipe servings').press('Tab');
 assert.doesNotMatch(await board.innerText(),/what’s\s+in your|\b\d+ servings?\b/i);
 assert.equal(await board.getByRole('heading').count(),0);
 assert.match(await page.locator('.recipe-servings small').innerText(),/Ingredient amounts for 2 people\./);
 const scaled=await callouts.first().locator('small').innerText();
 assert.equal(Number.parseFloat(scaled),2*Number.parseFloat(original));
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  // Resizing the viewport schedules a ResizeObserver redraw of the connector lines.
  await page.waitForFunction(()=>{
   const board=document.querySelector('.recipe-ingredient-board');
   const dish=board.querySelector('.visual-dish').getBoundingClientRect();
   const pins=Array.from(board.querySelectorAll('.poster-wires rect'),pin=>pin.getBoundingClientRect());
   return pins.length===board.querySelectorAll('.poster-note[data-anchor-x]').length && pins.length>0 &&
    pins.every(pin=>pin.left>dish.left&&pin.right<dish.right&&pin.top>dish.top&&pin.bottom<dish.bottom);
  });
  const layout=await board.evaluate(el=>{
   const scene=el.querySelector('.poster-scene').getBoundingClientRect();
   const dish=el.querySelector('.visual-dish').getBoundingClientRect();
   const frames=[...el.querySelectorAll('.poster-frame')];
   return {width:dish.width/scene.width,photos:frames.length,notes:el.querySelectorAll('.poster-note').length,
    thumbnail:frames[0].getBoundingClientRect().width,labelSize:parseFloat(getComputedStyle(el.querySelector('.poster-note strong')).fontSize)};
  });
  assert(layout.width>=.4&&layout.photos===layout.notes&&layout.thumbnail>=45&&layout.labelSize>=12,JSON.stringify({width,...layout}));
  const frame=await track.boundingBox(),poster=await board.boundingBox();
  assert(Math.abs(frame.height-poster.height)<1);
  assert(frame.height<frame.width/1.15);
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByLabel('Recipe servings').fill('1');
 await page.getByLabel('Recipe servings').press('Tab');
 await page.getByRole('button',{name:'Show image 1 of 2: dish',exact:true}).click();
 await page.waitForSelector('.recipe-gallery[data-active="dish"]');
 assert.equal(await cover.getAttribute('src'),image);
 assert.equal((await track.boundingBox()).height,dishHeight);
 assert.equal(await board.locator('..').getAttribute('aria-hidden'),'true');

 if(process.env.RECIPE_SCREENSHOT==='1')console.log('RECIPE_SCREENSHOT '+(await page.screenshot()).toString('base64'));
 await page.getByRole('button',{name:'Save recipe',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Remove saved recipe',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Rate 4 out of 5',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Rate 4 out of 5',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Mark as cooked',exact:true}).click();await page.getByRole('button',{name:'Undo cooked mark',exact:true}).waitFor();
 await page.getByRole('button',{name:'Undo cooked mark',exact:true}).click();await page.getByRole('button',{name:'Mark as cooked',exact:true}).waitFor();
 await page.locator('#recipe-note').fill('Add lemon next time.');
 await page.getByRole('button',{name:'Instructions',exact:true}).click();await page.locator('.recipe-instructions').waitFor();
 assert.equal(await page.getByRole('button',{name:'Instructions',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Cook step-by-step',exact:true}).click();await page.locator('.guided-cook').waitFor();
 await page.getByRole('button',{name:'Next step',exact:true}).click();assert.match(await page.locator('.guided-cook > .recipe-kicker').innerText(),/STEP 2 OF/);
 await page.getByRole('button',{name:'Ingredients',exact:true}).click();await page.locator('.recipe-ingredients').waitFor();
 assert.equal(await page.locator('#recipe-note').inputValue(),'Add lemon next time.');
 for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
 await page.getByRole('button',{name:'Back from recipe',exact:true}).click();await page.locator('.meal-open').click();
 assert.equal(await page.getByRole('button',{name:'Rate 4 out of 5',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#recipe-note').inputValue(),'Add lemon next time.');
 assert.equal(await page.getByRole('button',{name:'Remove saved recipe',exact:true}).count(),1);
 console.log('Recipe detail passed: photo, macro cards, servings, save, rating, cooked/undo, notes persistence, ingredient/instruction tabs, guided cooking, back navigation and responsive widths.');
 const linked=await context.newPage();
 await linked.goto(origin+'/#ingredients/draft-dal-tadka');
 const dal=linked.locator('recipe-ingredient-poster');
 await dal.locator('.dish-cutout img').evaluate(image=>image.decode());
 assert.equal(await dal.locator('.poster-frame').count(),5);
 assert.equal(await dal.getByText('Red lentils',{exact:true}).count(),1);
 await linked.waitForSelector('.recipe-gallery[data-active="ingredients"]');
 await linked.getByRole('button',{name:'Show image 1 of 2: dish',exact:true}).click();
 await linked.waitForSelector('.recipe-gallery[data-active="dish"]');
 assert.equal(await linked.locator('.recipe-cover>img').getAttribute('src'),'/recipes/draft-dal-tadka.webp');
 await linked.goto(origin+'/#ingredients/quality-masoor-rice');
 const masoor=linked.locator('recipe-ingredient-poster');
 await masoor.locator('.visual-dish img').evaluate(image=>image.decode());
 await linked.waitForFunction(()=>document.querySelectorAll('.poster-wires rect').length===5);
 const coordinates=await masoor.locator('.poster-note').evaluateAll(notes=>Object.fromEntries(notes.map(note=>[
  note.querySelector('strong').textContent,[Number(note.dataset.anchorX),Number(note.dataset.anchorY)]
 ])));
 assert(coordinates['Basmati rice'][0]<.45 && coordinates['Basmati rice'][1]>.4);
 assert(coordinates['Red lentils'][0]>.6 && coordinates['Red lentils'][1]>.4);
 assert(coordinates.Cucumber[1]<.3 && coordinates.Onion[1]<.3 && coordinates.Tomatoes[1]<.3);
 await context.close();
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
