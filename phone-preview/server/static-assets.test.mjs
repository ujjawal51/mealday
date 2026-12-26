import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createApp} from './app.mjs';
import {recipePhotos} from '../dist/recipe-photos.js';
import {readFile} from 'node:fs/promises';
test('Default root start selects the latest UI; HTML, modules, styles and every recipe photo serve from the module directory',async t=>{
 const rootPackage=JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8'));
 assert.equal(rootPackage.scripts.start,'node --env-file-if-exists=.env phone-preview/server/index.mjs');
 const server=createServer(createApp({store:{},origin:'http://localhost:3000'}));server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 const html=await(await fetch(base)).text();assert.match(html,/id="screen"/);assert.match(html,/src="\/client-[a-f0-9]+\.js"/);assert.match(html,/href="\/app.css"/);
 for(const path of ['/app.js','/app.css','/recipe-photos.js','/recipe-labels.js','/illustrated-photo-ids.js','/api.js','/recipe-image-unavailable.svg','/login.html','/signup.html','/account.css','/google-account.js','/google-signin.js']){
  const response=await fetch(base+path);assert.equal(response.status,200,path);assert.ok((await response.arrayBuffer()).byteLength>0,path);
 }
 for(const path of ['/login.html','/signup.html','/client-000000000000.js']){
  const response=await fetch(base+path,{redirect:'manual'});
  assert.equal(response.status,302);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('location'),path.endsWith('.js')?html.match(/src="(\/client-[a-f0-9]+\.js)"/)[1]:'/#login');
 }
 assert.equal((await fetch(base)).headers.get('cache-control'),'no-store');
 const photos=Object.values(recipePhotos);assert.equal(photos.length,438);
 for(let offset=0;offset<photos.length;offset+=20)await Promise.all(photos.slice(offset,offset+20).map(async path=>{
  const response=await fetch(base+path);assert.equal(response.status,200,path);assert.match(response.headers.get('content-type'),/^image\//,path);assert.ok((await response.arrayBuffer()).byteLength>0,path);
 }));
});

test('Static assets negotiate gzip, validate changes and reuse recipe photos',async t=>{
 const server=createServer(createApp({store:{},origin:'http://localhost'}));server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 const css=await fetch(base+'/app.css');
 assert.equal(css.headers.get('content-encoding'),'gzip');
 const compressedSize=Number(css.headers.get('content-length'));
 const plain=await fetch(base+'/app.css',{headers:{'Accept-Encoding':'gzip;q=0'}});
 assert.equal(plain.headers.get('content-encoding'),null);
 assert.equal(await css.text(),await plain.text());
 assert(compressedSize<Number(plain.headers.get('content-length')));
 const again=await fetch(base+'/app.css',{headers:{'If-None-Match':css.headers.get('etag')}});
 assert.equal(again.status,304);
 const photo=await fetch(base+'/recipes/arab-shakshuka.webp?card');
 assert.equal(photo.status,200);
 assert.match(photo.headers.get('cache-control'),/max-age=86400/);
});
