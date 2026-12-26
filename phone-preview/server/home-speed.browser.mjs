import {fixturePacks} from './retail-browser-fixture.mjs';
// Fresh guest on the production entrypoint, with the published catalogue and no external writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createApp} from './app.mjs';
import {catalogueDocuments} from './recipe-catalogue.mjs';

const rows=catalogueDocuments();
const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
server.on('request',createApp({qualityFood:fixturePacks,origin,store:{publishedRecipes:async()=>rows,storePriceRecords:async()=>[]}}));
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const session=await page.context().newCDPSession(page);
 await session.send('Network.enable');
 await session.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:375000,uploadThroughput:125000});
 const go=async()=>{
 const start=Date.now();
 await page.goto(origin,{waitUntil:'commit'});
 await page.locator('[data-action=entry-options]').click();
 await page.locator('[data-action=md-home]').click();
 const route=Date.now();
 await page.waitForFunction(()=>document.querySelector('.db-meal img')?.naturalWidth>0);
 const hero=Date.now();
 await page.waitForFunction(()=>[...document.querySelectorAll('.md-card img')].filter(i=>i.naturalWidth).length>=2);
 const end=Date.now();
 const paths=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname));
 assert(paths.includes('/api/browse'));
 assert(!paths.some(path=>path.startsWith('/engine-')||path==='/api/catalogue'));

 await page.waitForTimeout(600);
 console.log({initial:route-start,hero:hero-route,home:end-route},await page.evaluate(()=>{const a=performance.getEntriesByType('resource');return [a.reduce((t,r)=>t+r.transferSize,0),a.filter(r=>r.transferSize>30000).map(r=>[r.name.split('/').pop(),r.transferSize])]}));
 };
 await go();await go();
}finally{await browser.close();server.closeAllConnections();server.close();}
