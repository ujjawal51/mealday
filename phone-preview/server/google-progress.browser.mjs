// Simulated Google picker and delayed responses. No real credentials or writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';

const server=createServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({origin,store:{storePriceRecords:async()=>[]}}));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 page.setDefaultTimeout(8000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/auth/google/challenge*',r=>r.fulfill({json:{clientId:'test',nonce:'test'}}));
 await page.addInitScript(()=>{
   window.google={accounts:{id:{
     initialize(o){window.respond=o.callback;},
     renderButton(el,o){
       const b=document.createElement('button');
       b.textContent='Continue with Google';
       b.onclick=o.click_listener;
       el.append(b);
     }
   }}};
 });
 let posts=0,release,finish;
 const verification=new Promise(resolve=>{release=resolve;});
 const sync=new Promise(resolve=>{finish=resolve;});
 await page.route('**/api/auth/google',async r=>{
   posts++;
   if(posts===1)return r.fulfill({status:401,json:{error:'Please try again.'}});
   await verification;
   await r.fulfill({json:{ok:true}});
 });
 await page.route('**/api/account',async r=>{
   if(posts===2)await sync;
   await r.fulfill({json:{user:null}});
 });
 await page.goto(origin+'/#login');
 const panel=page.locator('#uae-filters');
 const click=()=>panel.getByRole('button',{name:'Continue with Google'}).click();
 const spinner=panel.locator('#google .google-loading');
 const guest=panel.locator('footer button');
 await click();
 assert.match(await spinner.innerText(),/Opening Google/);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await spinner.waitFor({state:'hidden'});
 assert(await guest.isEnabled());
 await click();
 await page.evaluate(()=>window.respond({credential:'test'}));
 await spinner.waitFor({state:'hidden'});
 assert(await guest.isEnabled());
 await panel.getByText('Try Google sign-in again').click();
 await click();
 await page.evaluate(()=>{void window.respond({credential:'test'});void window.respond({credential:'test'});});
 assert.match(await spinner.innerText(),/Signing in/);
 assert(await guest.isDisabled());
 assert.equal(await spinner.evaluate(el=>getComputedStyle(el,'::before').animationName),'google-spin');
 if(process.env.MEALDAY_SCREEN_DIR)await page.screenshot({path:process.env.MEALDAY_SCREEN_DIR+'/signing.png'});
 const account=page.waitForRequest('**/api/account');
 release();
 await account;
 assert(await spinner.isVisible());
 assert.equal(posts,2);
 finish();
 await panel.getByRole('heading',{name:'Your location'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Sign-in progress, picker return, retry, duplicate callbacks and delayed sync passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
