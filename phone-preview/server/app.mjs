import {branchPlan,branchGuides} from './branch-prices.mjs';
import {producePrices,createLuluCatalogue,cachedLuluPlan} from './lulu-prices.mjs';
import {addGuides} from './market-guides.mjs';
import {createIngredientIndex} from './ingredient-index.mjs';
import {findPantryDinners} from './pantry-dinners.mjs';
import {planRetailWeek} from './retail-week.mjs';
// Isolate the planning snapshot from the bundled catalogue used for imports.
import {installLiveCatalogue,previewFilters,retailWeekInputs} from '../dist/api.js?retail-planner';
import {quoteWeek} from './shop-week-quote.mjs';
import {createQualityFood} from './qualityfood.mjs';
import {priceRequest,quoteStorePrices,shops,planningStorePacks} from './store-prices.mjs';
import {liveCatalogue,catalogueSummary,liveRecipeDetail,matchesCatalogueTag} from './live-catalogue.mjs';
import {isIP} from 'node:net';
import {installLiveCatalogue as installBrowse,api as browseApi} from '../dist/api.js?browse';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
const compress=promisify(gzip);
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {token,digest,passwordHash,passwordMatches,validateAccount,validateSnapshot} from './security.mjs';
import {validateFeedback} from './feedback.mjs';
import {cloudinaryReady,cloudinarySignature,validateCommunityPost,validateAvatarUrl,destroyCloudinaryMedia,defaultDisplayNameFromEmail,COMMUNITY_GROUPS} from './community.mjs';
const DAY=86400000;
const safeCommunityUser=user=>({id:String(user._id),name:String(user.name||user.displayName||defaultDisplayNameFromEmail(user.email)).slice(0,60),avatar:String(user.avatarUrl||'').slice(0,500)});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2'};
let plannerRevision,browseRevision;
function acceptsGzip(req){
  return String(req.headers['accept-encoding']||'').split(',').some(part=>/^\s*gzip\s*(?:;|$)/i.test(part)&&!/;\s*q\s*=\s*0(?:\.0*)?(?:\s*;|\s*$)/i.test(part));
}
const staticZip=new Map();
async function sendAsset(req,res,file,path){
  const ext=extname(file);
  let bytes;
  if(/^\/recipes\/[\w-]+\.webp$/.test(path)&&new URL(req.url,'http://local').searchParams.has('card')){
    try{bytes=await readFile(resolve(dirname(file),'../thumbs',path.slice('/recipes/'.length)));}catch{/* Unbuilt local preview uses the original. */}
  }
  bytes??=await readFile(file);
  const immutable=/^\/(?:client|engine|calories)-[0-9a-f]{12}\.js$/.test(path);
  const media=['.webp','.png','.jpg','.woff2','.svg'].includes(ext);
  const headers={'Content-Type':mime[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff',
    'Cache-Control':immutable?'public, max-age=31536000, immutable':ext==='.html'?'no-store':media?'public, max-age=86400':'no-cache',
    'Referrer-Policy':'strict-origin-when-cross-origin'};
  const tag=createHash('sha256').update(bytes).digest('hex');
  if(ext!=='.html')headers.ETag='W/"'+tag+'"';
  const compressible=bytes.length>1000&&['.js','.css','.html','.svg','.json'].includes(ext);
  if(compressible)headers.Vary='Accept-Encoding';
  if(headers.ETag&&matchesCatalogueTag(req.headers['if-none-match'],headers.ETag)){
    res.writeHead(304,headers);return res.end();
  }
  if(compressible&&acceptsGzip(req)){
    if(!staticZip.has(tag)){
      if(staticZip.size>=96)staticZip.delete(staticZip.keys().next().value);
      staticZip.set(tag,compress(bytes).catch(error=>{staticZip.delete(tag);throw error;}));
    }
    bytes=await staticZip.get(tag);headers['Content-Encoding']='gzip';
  }
  res.writeHead(200,{...headers,'Content-Length':bytes.length});res.end(req.method==='HEAD'?undefined:bytes);
}
export function createApp({store,origin,branchPrices,marketGuides=async()=>[],production=false,allowRegistration=!production,proxySecret='',googleAuth=null,allowPasswordAuth=false,luluPrices=null,comparison=null,pinPrices=null,quickDelivery=null,careem=null,photoCalories=null,qualityFood=createQualityFood(),staticRoot=resolve(fileURLToPath(new URL('../dist/',import.meta.url)))}){
  async function reference(input,rows){
    const date=Math.max(0,...rows.filter(r=>!r.url).map(r=>r.time));
    return branchPrices?.(input,date);
  }
  async function planning(input,records,ingredients,restricted){
    const reviewed=planningStorePacks(input,records,ingredients,createIngredientIndex(ingredients),Date.now());
    if(input.delivery||records.some(r=>r.channel===undefined)||input.locationId)return reviewed;
    if(input.shop==='LuLu'&&!input.branchId){
      try{return {...reviewed,packs:await cachedLuluPlan(store,ingredients,restricted),checkoutVerified:false,locationVerified:false};}
      catch{return reviewed;}
    }
    if(!branchPrices)return reviewed;
    const branch=await reference(input,await marketGuides(input.city));
    return branch?.info.id?branchPlan(branch,ingredients):reviewed;
  }
  const cataloguePrices=createLuluCatalogue(luluPrices,comparison,{store});
  const limits=new Map();const authCache=new Map();let dummy,wireCache,browsing;
  // Only discovery shares short-lived public recipe data. Never cache user filters or quotes.
  function browseSnapshot(){
    if(!browsing||Date.now()>=browsing.until){
      const next={until:Date.now()+15000,promise:liveCatalogue(store)};
      browsing=next;
      next.promise.catch(()=>{if(browsing===next)browsing=null;});
    }
    return browsing.promise;
  }
  const googleCookieName=production?'__Host-mealday_google':'mealday_google';
  const googleCookie=(value,maxAge)=>`${googleCookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${production?'; Secure':''}`;
  const cookieName=production?'__Host-mealday_session':'mealday_session';
  const cookie=(value,maxAge)=>`${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${production?'; Secure':''}`;
  return async(req,res)=>{
    const send=(status,data,headers={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(data));};
    try{
      const path=new URL(req.url,origin).pathname;
      if(['/forgot-password.html','/reset-password.html','/verify-email.html'].includes(path)&&req.method==='GET'){res.writeHead(303,{Location:'/login.html','Cache-Control':'no-store'});return res.end();}
      if(path==='/api/health'&&req.method==='GET'){
        if(store.ping)await store.ping();
        return send(200,{ok:true,database:'connected'});
      }
      let trustedProxy=false;
      if(proxySecret){
        const provided=Buffer.from(String(req.headers['x-mealday-proxy-key']||'')),expected=Buffer.from(proxySecret);
        trustedProxy=provided.length===expected.length&&timingSafeEqual(provided,expected);
        if(!trustedProxy)return send(403,{error:'Use the configured Mealday app address.'});
      }
      if(path==='/careem-callback.html')return send(302,{}, {Location:'/#shopping'});
      // Pin pricing for supermarkets does not enable any quick-delivery platform.
      if(path==='/api/quick-delivery'&&!quickDelivery)return send(404,{error:'Not found.'});
      if(path.startsWith('/api/')){
        const publicRecipeRead=req.method==='GET'&&(path==='/api/catalogue'||path==='/api/recipes'||path.startsWith('/api/recipe/'));
        if(req.headers['sec-fetch-site']==='cross-site'&&!publicRecipeRead)return send(403,{error:'Cross-site request rejected.'});
        if(!['GET','HEAD'].includes(req.method)){
          if(req.headers.origin!==origin)return send(403,{error:'Origin rejected.'});
          if(!String(req.headers['content-type']||'').startsWith('application/json'))return send(415,{error:'JSON required.'});
        }
        if(path==='/api/browse'&&req.method==='POST'){
          const {saved,query}=await body(65536);
          if(typeof query!=='string'||typeof saved!=='boolean')return send(400,{error:'Invalid search.'});
          const url=new URL(saved?'/api/saved-recipes':'/api/recipes',origin);
          url.search=query;
          const snapshot=await browseSnapshot();
          if(snapshot.revision!==browseRevision){installBrowse(snapshot);browseRevision=snapshot.revision;}
          // Use the same filter and eligibility checks as offline planning.
          const result=await browseApi(new Request(url),url);
          const data=await result.json();
          if(!result.ok||!acceptsGzip(req))return send(result.status,data);
          const bytes=await compress(JSON.stringify(data));
          res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Content-Encoding':'gzip','Vary':'Accept-Encoding','Content-Length':bytes.length});
          return res.end(bytes);
        }
        if(path==='/api/feedback'){
          if(req.method!=='POST')return send(405,{error:'Method not allowed.'},{Allow:'POST'});
          const forwarded=String(req.headers['x-mealday-client-ip']||'');
          const ip=trustedProxy&&isIP(forwarded)?forwarded:req.socket.remoteAddress;
          const key='feedback:'+ip,stamp=Date.now();let rate=limits.get(key);
          if(!rate||rate.until<=stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+600000};limits.set(key,rate);}
          if(++rate.count>20)return send(429,{error:'Too many submissions. Please try again later.'},{'Retry-After':String(Math.ceil((rate.until-stamp)/1000))});
          const submission=validateFeedback(await body(16384,'Feedback is too large.'));
          try{
            if(!await store.saveFeedback(submission))return send(409,{error:'This reference is already in use. Please try again.'});
          }catch{return send(503,{error:'Feedback could not be sent. Please try again.'});}
          return send(201,{reference:submission._id});
        }
        if(path==='/api/pantry-dinners'){
          if(req.method!=='POST')return send(405,{error:'Method not allowed.'},{Allow:'POST'});
          const input=await body(16384,'Pantry request is too large.');
          return send(200,findPantryDinners(await liveCatalogue(store),input));
        }
        if(path==='/api/filters/preview'){
          if(req.method!=='POST')return send(405,{error:'POST required.'},{Allow:'POST'});
          const input=await body(32768,'Filter request is too large.');
          if(!input?.profile)return send(400,{error:'Choose your preferences.'});
          const snapshot=await liveCatalogue(store);
          const {shop,city}=input.profile;
          let pricing;
          if(store.storePriceRecords&&shops.includes(shop)&&shop!=='QualityFood'){
            const scope=priceRequest({shop,city,branchId:input.branchId,delivery:input.delivery,locationId:input.locationId,items:[]});
            const records=await store.storePriceRecords(shop,city,Object.keys(snapshot.ingredients));
            pricing=await planning(scope,records,snapshot.ingredients,input.profile.allergies?.some?.(a=>a!=='None'));
          }
          // No awaits between installing this catalogue and computing the estimate.
          if(snapshot.revision!==plannerRevision){installLiveCatalogue(snapshot);plannerRevision=snapshot.revision;}
          try{return send(200,previewFilters(input,pricing));}
          catch(error){return send(422,{error:error.message});}
        }
        if(path==='/api/shop-week/plan'){
          if(req.method!=='POST')return send(405,{error:'Method not allowed.'},{Allow:'POST'});
          const input=await body(128*1024,'Planning request is too large.');
          const snapshot=await liveCatalogue(store);
          if(snapshot.revision!==plannerRevision){installLiveCatalogue(snapshot);plannerRevision=snapshot.revision;}
          let kitchen;
          try{kitchen=retailWeekInputs(input);}catch(error){return send(422,{error:error.message});}
          try{return send(200,await planRetailWeek(kitchen,input,qualityFood));}
          catch(error){
            if(!error.code||!error.status)throw error;
            return send(error.status,{error:error.message,code:error.code});
          }
        }
        if(path==='/api/shop-week/quote'){
          if(req.method!=='POST')return send(405,{error:'Method not allowed.'},{Allow:'POST'});
          return send(200,await quoteWeek(await body(128*1024,'Shopping list is too large.'),qualityFood));
        }
        if(path==='/api/shop-week/products'){
          if(req.method!=='GET')return send(405,{error:'Method not allowed.'},{Allow:'GET'});
          const query=new URL(req.url,origin).searchParams.get('q')?.trim().replace(/\s+/g,' ');
          if(!query||query.length>80||!/[\p{L}\p{N}]/u.test(query))return send(400,{error:'Enter an ingredient name.'});
          try{return send(200,await qualityFood(query.toLowerCase()),{'Cache-Control':'public, max-age=60'});}
          catch{return send(503,{error:'QualityFood products could not load. Try again.'});}
        }
        if(path==='/api/supermarkets/planning-prices'){
          if(req.method!=='POST')return send(405,{error:'Send a grocery price request.'},{Allow:'POST'});
          const payload=await body(4096,'Planning price request is too large.');
          const input=priceRequest({...payload,items:[]});
          if(!store.storePriceRecords||!shops.includes(input.shop)||input.shop==='QualityFood')return send(200,{packs:{},locationName:null});
          const snapshot=await liveCatalogue(store);
          const records=await store.storePriceRecords(input.shop,input.city,Object.keys(snapshot.ingredients));
          return send(200,await planning(input,records,snapshot.ingredients,payload.restricted===true));
        }
        if(path==='/api/supermarkets/records'){
          if(req.method!=='POST')return send(405,{error:'Send a grocery price request.'},{Allow:'POST'});
          const {city,item,branches,delivery,locations}=await body(4096,'Price comparison request is too large.')??{};
          const targets=shops.filter(shop=>shop!=='QualityFood');
          const requests=targets.map(shop=>priceRequest({shop,city,delivery,locationId:locations?.[shop],branchId:branches?.[shop],items:[item]}));
          const records=await Promise.all(requests.map(input=>store.storePriceRecords?.(input.shop,city,[item.key])??[]));
          const catalogue=records.some(list=>list.length)?await liveCatalogue(store):{ingredients:{}};
          const guides=delivery?[]:await marketGuides(city);
          const storeQuotes=await Promise.all(requests.map(async(input,index)=>{
            const quote=quoteStorePrices(input,records[index],catalogue.ingredients);
            const branch=!delivery&&!quote.locations.length?await reference(input,guides):null;
            if(branch?.info.id)branchGuides(quote,input,branch);
            else if(!delivery)addGuides(quote,input,guides);
            return {shop:input.shop,locationName:quote.locationName,item:quote.items[0]};
          }));
          return send(200,{city,stores:storeQuotes});
        }
        if(path==='/api/supermarkets/lulu-catalogue'){
          if(req.method!=='POST')return send(405,{error:'Send a grocery price request.'},{Allow:'POST'});
          return send(200,await cataloguePrices(await body(2048,'Price request is too large.')));
        }
        if(path==='/api/store-prices'){
          if(req.method!=='POST')return send(405,{error:'Send a grocery price request.'},{Allow:'POST'});
          let raw='',size=0;
          for await(const chunk of req){size+=chunk.length;if(size>30000)return send(413,{error:'Price request is too large.'});raw+=chunk.toString();}
          let input;try{input=priceRequest(JSON.parse(raw));}catch(error){return send(400,{error:error.status?error.message:'Invalid price request.'});}
          const records=store.storePriceRecords?await store.storePriceRecords(input.shop,input.city,input.items.map(i=>i.key)):[];
          const catalogue=records.length?await liveCatalogue(store):{ingredients:{}};
          const guides=input.delivery||input.shop==='QualityFood'||input.shop==='Any supermarket'?[]:await marketGuides(input.city);
          const quote=quoteStorePrices(input,records,catalogue.ingredients);
          // Show the optional lookup in the product editor without a setup step.
          // Advertising availability here never requests location or spends credits.
          const pinLookup=!!pinPrices?.supports(input.shop);
          if(pinLookup||input.delivery)quote.pinLookup=pinLookup;
          if(input.delivery)return send(200,{...quote,
            scope:'Only matching delivery-zone offers. Checkout, delivery fees and substitutions are unconfirmed.'});
          const currentZones=records.filter(r=>r.channel==='delivery'&&Date.parse(r.validUntil)>Date.now());
          if(currentZones.length&&shops.includes(input.shop)&&input.shop!=='QualityFood'){
            const zones=quoteStorePrices({...input,delivery:true,branchId:undefined,locationId:''},currentZones,catalogue.ingredients);
            if(zones.locations.length)quote.deliveryZones=zones.locations;
          }
          const local=!quote.locations.length&&!input.locationId?await reference(input,guides):null;
          return send(200,local?.info.id?branchGuides(quote,input,local):branchGuides(addGuides(quote,input,guides),input,local));
        }
        if(path==='/api/catalogue'||path==='/api/recipes'||path.startsWith('/api/recipe/')){
          if(req.method!=='GET')return send(405,{error:'Method not allowed.'},{Allow:'GET'});
          if(path.startsWith('/api/recipe/')){
            const recipe=await liveRecipeDetail(store,decodeURIComponent(path.slice('/api/recipe/'.length)));
            return recipe?send(200,recipe):send(404,{error:'Recipe not found or no longer published.'});
          }
          const snapshot=await liveCatalogue(store),etag='W/"'+snapshot.revision+'"';
          if(path==='/api/catalogue'){
            const headers={'ETag':etag,'Cache-Control':'no-cache','Vary':'Accept-Encoding'};
            if(matchesCatalogueTag(req.headers['if-none-match'],etag)){res.writeHead(304,headers);return res.end();}
            const accepts=String(req.headers['accept-encoding']||'').split(',').map(v=>v.trim()).find(v=>/^gzip(?:\s*;|$)/i.test(v));
            if(accepts&&!/;\s*q\s*=\s*0(?:\.0*)?(?:\s*;|\s*$)/i.test(accepts)){
              if(wireCache?.revision!==snapshot.revision){
                const compressed=compress(JSON.stringify(snapshot));
                const cached={revision:snapshot.revision,compressed};wireCache=cached;
                compressed.catch(()=>{if(wireCache===cached)wireCache=undefined;});
              }
              const bytes=await wireCache.compressed;
              res.writeHead(200,{...headers,'Content-Type':'application/json','Content-Encoding':'gzip','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff'});return res.end(bytes);
            }
            return send(200,snapshot,headers);
          }
          const params=new URL(req.url,origin).searchParams,q=(params.get('q')||'').slice(0,100).toLowerCase(),cuisine=params.get('cuisine'),diet=params.get('diet');
          const diets={Vegan:'vegan',Vegetarian:'vegetarian',Pescatarian:'fish','Non-vegetarian':'meat'};
          const matches=snapshot.recipes.filter(r=>(!q||r.name.toLowerCase().includes(q))&&(!cuisine||r.cuisine===cuisine)&&(!diet||r.diet===diets[diet]));
          const offset=Math.min(10000,Math.max(0,parseInt(params.get('offset')||'0',10)||0));
          return send(200,{recipes:matches.slice(offset,offset+18).map(catalogueSummary),count:matches.length,next:offset+18<matches.length?offset+18:null,revision:snapshot.revision});
        }
        if(path==='/api/lulu/status'&&req.method==='GET')return send(200,luluPrices?luluPrices.status():{configured:false});
        if(path==='/api/supermarkets/status'&&req.method==='GET')return send(200,comparison?.status()??{configured:false,retailers:[]});
        const rawCookie=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
        const sessionKey=rawCookie&&/^[\w-]{43}$/.test(rawCookie)?digest(rawCookie):'';
        const isCommunityFastRead=req.method==='GET'&&path.startsWith('/api/community/');
        let session=null,accountUser=null;
        if(sessionKey){
          const cachedAuth=isCommunityFastRead?authCache.get(sessionKey):null;
          if(cachedAuth&&cachedAuth.until>Date.now()&&(!cachedAuth.session.expiresAt||new Date(cachedAuth.session.expiresAt).getTime()>Date.now())){
            session=cachedAuth.session;accountUser=cachedAuth.accountUser;
          }else{
            session=await store.session(sessionKey);
            accountUser=session?await store.userByEmail(session.email):null;
            if(session&&(!accountUser||String(accountUser._id)!==String(session.userId)||(session.authVersion||0)!==(accountUser.authVersion||0))){
              await store.deleteSession(sessionKey);session=null;accountUser=null;authCache.delete(sessionKey);
            }else if(session&&accountUser){
              if(authCache.size>=2000)authCache.clear();
              authCache.set(sessionKey,{session,accountUser,until:Date.now()+15000});
            }
          }
        }
        const clearAuthForSession=()=>{if(sessionKey)authCache.delete(sessionKey);};
        const clearAuthForUser=uid=>{for(const [k,v] of authCache)if(String(v.session.userId)===String(uid))authCache.delete(k);};
        const communityCsrfValid=()=>!!session&&req.headers['x-csrf-token']===session.csrf;
        const communityLimited=(action,max,windowMs)=>{
          const key='community:'+action+':'+session.userId,stamp=Date.now();
          let rate=limits.get(key);
          if(!rate||rate.until<=stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+windowMs};limits.set(key,rate);}
          if(++rate.count>max){const retry=Math.max(1,Math.ceil((rate.until-stamp)/1000));return send(429,{error:'Too many requests. Please slow down and try again shortly.'},{'Retry-After':String(retry)});}
          return null;
        };
        const communityAdmin=String(process.env.MEALDAY_COMMUNITY_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).includes(String(session?.email||'').toLowerCase());
        const checkCommunityMuted=async()=>{
          if(communityAdmin||!session||!store.isCommunityUserMuted)return null;
          const m=await store.isCommunityUserMuted(String(session.userId));
          if(!m)return null;
          const msg=m.permanent?'Your Community account has been suspended.':'You are temporarily muted from posting'+(m.mutedUntil?' until '+new Date(m.mutedUntil).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'')+'.';
          return send(403,{error:msg+(m.reason?' Reason: '+m.reason:'')});
        };
        if(path==='/api/community/status'&&req.method==='GET')return send(200,{configured:cloudinaryReady(),signedIn:!!session});
        if(path==='/api/community/groups'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view groups.'});
          const counts=store.communityGroupCounts?await store.communityGroupCounts():{};
          return send(200,{groups:COMMUNITY_GROUPS.map(g=>({...g,count:counts[g.id]||0}))});
        }
        if(path==='/api/community/upload-signature'&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to upload a community post.'});
          const muted=await checkCommunityMuted();if(muted)return muted;
          if(!cloudinaryReady())return send(503,{error:'Community media uploads are not configured.'});
          const limited=communityLimited('upload',15,15*60000);if(limited)return limited;
          const value=await body(2048);
          const resourceType=value?.mediaType==='video'?'video':'image';
          const folder='mealday/community/'+String(session.userId).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
          return send(200,{...cloudinarySignature({folder}),resourceType,maxBytes:resourceType==='video'?50000000:10000000});
        }
        if(path==='/api/community/posts'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view the community.'});
          const sp=new URL(req.url,origin).searchParams;
          const cursor=sp.get('cursor')||'';
          const groupId=String(sp.get('group')||'').trim().slice(0,40);
          const q=String(sp.get('q')||'').trim().slice(0,80);
          const sort=sp.get('sort')==='popular'?'popular':'latest';
          return send(200,await store.communityFeed({userId:String(session.userId),cursor,limit:20,groupId,q,sort}));
        }
        if(path==='/api/community/search/users'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to search cooks.'});
          const q=String(new URL(req.url,origin).searchParams.get('q')||'').trim().slice(0,60);
          return send(200,await store.searchCommunityUsers(q,String(session.userId)));
        }
        if(path==='/api/community/blocks'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          return send(200,await store.communityBlockedUsers(String(session.userId)));
        }
        if(path==='/api/community/posts'&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to post to the community.'});
          const muted=await checkCommunityMuted();if(muted)return muted;
          const limited=communityLimited('post',10,15*60000);if(limited)return limited;
          const payload=await body(16384);
          let taggedRecipe=null;
          const reqRecipeId=String(payload?.recipeId||'').trim().slice(0,120);
          if(reqRecipeId){
            if(!/^[\w-]+$/.test(reqRecipeId))return send(400,{error:'Choose a valid Mealday recipe.'});
            const snapshot=await liveCatalogue(store);
            const found=snapshot.recipes.find(r=>r.id===reqRecipeId);
            if(!found)return send(400,{error:'Recipe not found in Mealday catalogue.'});
            const s=catalogueSummary(found);
            taggedRecipe={id:s.id,name:s.name,cuisine:s.cuisine||'',diet:s.diet||'',minutes:s.minutes||0,imageUrl:s.imageUrl||''};
          }
          const post=validateCommunityPost(payload,accountUser,{isAdmin:communityAdmin,recipe:taggedRecipe});
          if(communityAdmin&&payload?.pinned===true){post.pinned=true;post.pinnedAt=new Date();post.pinnedBy=String(session.userId);}
          await store.createCommunityPost(post);
          return send(201,{post:{...post,liked:false,likeCount:0,commentCount:0,viewCount:0,likes:undefined,comments:undefined,...(post.poll?{poll:{question:post.poll.question,closed:false,options:post.poll.options.map(o=>({...o,votes:0})),totalVotes:0,userVote:null}}:{})}});
        }
        const communityVote=path.match(/^\/api\/community\/posts\/([\w-]+)\/vote$/);
        if(communityVote&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to vote.'});
          const muted=await checkCommunityMuted();if(muted)return muted;
          const limited=communityLimited('vote',40,60000);if(limited)return limited;
          const value=await body(1024);
          const result=await store.voteCommunityPoll(communityVote[1],String(session.userId),String(value?.optionId||''));
          return result?send(200,result):send(404,{error:'Poll not found.'});
        }
        const communityView=path.match(/^\/api\/community\/posts\/([\w-]+)\/view$/);
        if(communityView&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          const limited=communityLimited('view',60,60000);if(limited)return limited;
          const result=await store.incrementCommunityPostView(communityView[1],String(session.userId));
          return result?send(200,result):send(404,{error:'Post not found.'});
        }
        const communityLike=path.match(/^\/api\/community\/posts\/([\w-]+)\/like$/);
        if(communityLike&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to like posts.'});
          const limited=communityLimited('like',60,60000);if(limited)return limited;
          const changed=await store.toggleCommunityLike(communityLike[1],String(session.userId),safeCommunityUser(accountUser));
          return changed?send(200,changed):send(404,{error:'Post not found.'});
        }
        const communityCommentLike=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments\/([\w-]+)\/like$/);
        if(communityCommentLike&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to like comments.'});
          const limited=communityLimited('comment-like',60,60000);if(limited)return limited;
          const result=await store.toggleCommunityCommentLike(communityCommentLike[1],communityCommentLike[2],String(session.userId),safeCommunityUser(accountUser));
          return result?send(200,result):send(404,{error:'Comment not found.'});
        }
        const communityComments=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments$/);
        if(communityComments&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view comments.'});
          const sp=new URL(req.url,origin).searchParams;
          return send(200,await store.communityComments(communityComments[1],String(session.userId),{cursor:sp.get('cursor')||'',limit:50}));
        }
        if(communityComments&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to comment.'});
          const muted=await checkCommunityMuted();if(muted)return muted;
          const limited=communityLimited('comment',30,5*60000);if(limited)return limited;
          const value=await body(4096),comment=String(value?.text||'').trim();
          if(!comment||comment.length>500)return send(400,{error:'Write a comment up to 500 characters.'});
          const parentId=value?.parentId&&/^[\w-]+$/.test(String(value.parentId))?String(value.parentId):'';
          const replyToName=String(value?.replyToName||'').trim().slice(0,60);
          const result=await store.addCommunityComment(communityComments[1],{_id:randomUUID(),user:safeCommunityUser(accountUser),text:comment,parentId,replyToName,createdAt:new Date()});
          return result?send(201,result):send(404,{error:'Post not found.'});
        }
        if(path==='/api/community/bootstrap'&&req.method==='GET'){
          if(!session)return send(200,{signedIn:false,user:null,csrf:''});
          const sp=new URL(req.url,origin).searchParams;
          const groupId=String(sp.get('group')||'').trim().slice(0,40);
          const cursor=sp.get('cursor')||'';
          const uid=String(session.userId);
          const [meta,feed,openReportsCount]=await Promise.all([
            store.communityQuickMeta?store.communityQuickMeta(uid):Promise.resolve({unreadCount:0,me:null}),
            store.communityFeed({userId:uid,cursor,limit:20,groupId}),
            communityAdmin&&store.communityOpenReportsCount?store.communityOpenReportsCount():Promise.resolve(0)
          ]);
          return send(200,{signedIn:true,user:{id:uid},csrf:session.csrf,admin:communityAdmin,openReportsCount,unreadCount:meta.unreadCount||0,groups:COMMUNITY_GROUPS,me:meta.me,posts:feed.posts,next:feed.next});
        }
        if(path==='/api/community/session'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to open Community.'});
          const uid=String(session.userId);
          const [meta,openReportsCount]=await Promise.all([
            store.communityQuickMeta?store.communityQuickMeta(uid):Promise.resolve({unreadCount:await store.communityUnreadCount(uid),me:null}),
            communityAdmin&&store.communityOpenReportsCount?store.communityOpenReportsCount():Promise.resolve(0)
          ]);
          return send(200,{admin:communityAdmin,openReportsCount,unreadCount:meta.unreadCount||0,groups:COMMUNITY_GROUPS,me:meta.me});
        }
        const communityUserComments=path.match(/^\/api\/community\/users\/([\w-]+)\/comments$/);
        if(communityUserComments&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view comments.'});
          const target=communityUserComments[1]==='me'?String(session.userId):communityUserComments[1];
          return send(200,await store.communityUserComments(target,String(session.userId)));
        }
        if(path==='/api/community/profile/me'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view your profile.'});
          const cursor=new URL(req.url,origin).searchParams.get('cursor')||'';
          return send(200,{profile:await store.communityProfile(String(session.userId),String(session.userId)),...(await store.communityUserPosts(String(session.userId),String(session.userId),{cursor})),admin:communityAdmin});
        }
        if(path==='/api/community/profile'&&req.method==='PATCH'){
          if(!session)return send(401,{error:'Sign in to edit your profile.'});
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          const limited=communityLimited('profile',15,15*60000);if(limited)return limited;
          const value=await body(4096);
          const currentProfile=await store.communityProfile(String(session.userId),String(session.userId));
          const previousAvatar=currentProfile?.avatarUrl||'';
          const avatarUrl=value?.avatarUrl!==undefined?validateAvatarUrl(value.avatarUrl,accountUser,{previousUrl:previousAvatar}):previousAvatar;
          const updated=await store.updateCommunityProfile(String(session.userId),{...value,avatarUrl});
          if(previousAvatar&&previousAvatar!==avatarUrl)destroyCloudinaryMedia(previousAvatar,'image').catch(()=>{});
          return send(200,{profile:updated});
        }
        const communityUser=path.match(/^\/api\/community\/users\/([\w-]+)$/);
        if(communityUser&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view profiles.'});
          const cursor=new URL(req.url,origin).searchParams.get('cursor')||'';
          const profile=await store.communityProfile(communityUser[1],String(session.userId));
          return profile?send(200,{profile,...(await store.communityUserPosts(communityUser[1],String(session.userId),{cursor}))}):send(404,{error:'Profile not found.'});
        }
        const communityBlock=path.match(/^\/api\/community\/users\/([\w-]+)\/block$/);
        if(communityBlock&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to manage blocked users.'});
          const limited=communityLimited('block',20,5*60000);if(limited)return limited;
          return send(200,await store.toggleCommunityBlock(String(session.userId),communityBlock[1]));
        }
        const communitySave=path.match(/^\/api\/community\/posts\/([\w-]+)\/save$/);
        if(communitySave&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to save posts.'});
          const limited=communityLimited('save',60,60000);if(limited)return limited;
          const result=await store.toggleCommunitySave(communitySave[1],String(session.userId));
          return result?send(200,result):send(404,{error:'Post not found.'});
        }
        if(path==='/api/community/saved'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view saved posts.'});
          const cursor=new URL(req.url,origin).searchParams.get('cursor')||'';
          return send(200,await store.savedCommunityPosts(String(session.userId),{cursor}));
        }
        if(path==='/api/community/notifications'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view notifications.'});
          const cursor=new URL(req.url,origin).searchParams.get('cursor')||'';
          return send(200,await store.communityNotifications(String(session.userId),{cursor}));
        }
        if(path==='/api/community/notifications/read'&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to update notifications.'});
          return send(200,await store.markCommunityNotificationsRead(String(session.userId)));
        }
        const communityNotifRead=path.match(/^\/api\/community\/notifications\/([\w-]+)\/read$/);
        if(communityNotifRead&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to update notifications.'});
          return send(200,await store.markCommunityNotificationRead(String(session.userId),communityNotifRead[1]));
        }
        const communityReport=path.match(/^\/api\/community\/posts\/([\w-]+)\/report$/);
        if(communityReport&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to report posts.'});
          const limited=communityLimited('report',10,15*60000);if(limited)return limited;
          const value=await body(2048),reason=String(value.reason||'other').slice(0,40),details=String(value.details||'').trim().slice(0,500);
          if(!['spam','harassment','misleading','inappropriate','other'].includes(reason))return send(400,{error:'Choose a valid report reason.'});
          const result=await store.reportCommunityPost(communityReport[1],String(session.userId),reason,details);
          return result?send(201,result):send(404,{error:'Post not found.'});
        }
        if(path==='/api/community/admin/overview'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          return send(200,await store.communityAdminOverview());
        }
        if(path==='/api/community/admin/reports/history'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          return send(200,await store.communityModerationHistory());
        }
        if(path==='/api/community/admin/users'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          const q=String(new URL(req.url,origin).searchParams.get('q')||'').trim().slice(0,60);
          return send(200,await store.communityAdminUsers({q,limit:60}));
        }
        if(path==='/api/community/admin/audit'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          return send(200,await store.communityAuditLog(100));
        }
        const communityMute=path.match(/^\/api\/community\/admin\/users\/([\w-]+)\/mute$/);
        if(communityMute&&req.method==='POST'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          const value=await body(2048);
          const duration=['24h','7d','permanent'].includes(value?.duration)?value.duration:'24h';
          const result=await store.communityMuteUser(communityMute[1],String(session.userId),{duration,reason:value?.reason||''});
          return send(200,result);
        }
        const communityUnmute=path.match(/^\/api\/community\/admin\/users\/([\w-]+)\/unmute$/);
        if(communityUnmute&&req.method==='POST'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          return send(200,await store.communityUnmuteUser(communityUnmute[1],String(session.userId)));
        }
        const communityLockComments=path.match(/^\/api\/community\/admin\/posts\/([\w-]+)\/lock-comments$/);
        if(communityLockComments&&req.method==='POST'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          const result=await store.toggleCommunityCommentsLock(communityLockComments[1],String(session.userId));
          return result?send(200,result):send(404,{error:'Post not found.'});
        }
        if(path==='/api/community/admin/reports'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          return send(200,await store.communityModerationQueue());
        }
        if(path==='/api/community/admin/hidden'&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          return send(200,await store.hiddenCommunityPosts());
        }
        const communityPollClose=path.match(/^\/api\/community\/posts\/([\w-]+)\/poll\/toggle-close$/);
        if(communityPollClose&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          const result=await store.toggleCommunityPollClosed(communityPollClose[1],String(session.userId),communityAdmin);
          return result?send(200,result):send(404,{error:'Poll not found.'});
        }
        const communityPin=path.match(/^\/api\/community\/admin\/posts\/([\w-]+)\/pin$/);
        if(communityPin&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          const result=await store.toggleCommunityPin(communityPin[1],String(session.userId));
          return result?send(200,result):send(404,{error:'Post not found.'});
        }
        const communityRestore=path.match(/^\/api\/community\/admin\/posts\/([\w-]+)\/restore$/);
        if(communityRestore&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          const restored=await store.restoreCommunityPost(communityRestore[1],String(session.userId));
          return restored?send(200,{ok:true}):send(404,{error:'Hidden post not found.'});
        }
        const communityModeration=path.match(/^\/api\/community\/admin\/reports\/([\w-]+)$/);
        if(communityModeration&&req.method==='PATCH'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          if(!communityAdmin)return send(403,{error:'Community moderator access required.'});
          const value=await body(2048),action=String(value.action||'');
          if(!['hide','restore','dismiss'].includes(action))return send(400,{error:'Invalid moderation action.'});
          const result=await store.moderateCommunityReport(communityModeration[1],String(session.userId),action);
          return result?send(200,result):send(404,{error:'Report already reviewed or not found.'});
        }
        const communityCommentReport=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments\/([\w-]+)\/report$/);
        if(communityCommentReport&&req.method==='POST'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to report comments.'});
          const limited=communityLimited('report',10,15*60000);if(limited)return limited;
          const value=await body(2048),reason=String(value.reason||'other').slice(0,40),details=String(value.details||'').trim().slice(0,500);
          if(!['spam','harassment','misleading','inappropriate','other'].includes(reason))return send(400,{error:'Choose a valid report reason.'});
          const result=await store.reportCommunityComment(communityCommentReport[1],communityCommentReport[2],String(session.userId),reason,details);
          return result?send(201,result):send(404,{error:'Comment not found.'});
        }
        const communityCommentItem=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments\/([\w-]+)$/);
        if(communityCommentItem&&req.method==='PATCH'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to edit comments.'});
          const limited=communityLimited('edit-comment',30,5*60000);if(limited)return limited;
          const value=await body(2048);
          const updated=await store.updateCommunityComment(communityCommentItem[1],communityCommentItem[2],String(session.userId),value?.text);
          return updated?send(200,updated):send(404,{error:'Comment not found or not yours.'});
        }
        if(communityCommentItem&&req.method==='DELETE'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          const deleted=await store.removeCommunityComment(communityCommentItem[1],communityCommentItem[2],String(session.userId),communityAdmin);
          return deleted?send(200,deleted):send(404,{error:'Comment not found or not yours.'});
        }
        const communityPost=path.match(/^\/api\/community\/posts\/([\w-]+)$/);
        if(communityPost&&req.method==='GET'){
          if(!session)return send(401,{error:'Sign in to view this post.'});
          const post=await store.communityPostById(communityPost[1],String(session.userId));
          return post?send(200,{post}):send(404,{error:'Post not found.'});
        }
        if(communityPost&&req.method==='PATCH'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in to edit posts.'});
          const limited=communityLimited('edit-post',20,15*60000);if(limited)return limited;
          const value=await body(4096);
          const post=await store.updateCommunityPost(communityPost[1],String(session.userId),value?.caption);
          return post?send(200,{post}):send(404,{error:'Post not found or not yours.'});
        }
        if(communityPost&&req.method==='DELETE'){
          if(!communityCsrfValid())return send(403,{error:'Session verification failed. Refresh and try again.'});
          if(!session)return send(401,{error:'Sign in required.'});
          const mediaToClean=store.communityMediaForPost?await store.communityMediaForPost(communityPost[1],String(session.userId),communityAdmin):[];
          const deleted=await store.removeCommunityPost(communityPost[1],String(session.userId),communityAdmin);
          if(deleted&&mediaToClean.length)Promise.allSettled(mediaToClean.map(m=>destroyCloudinaryMedia(m.url,m.type))).catch(()=>{});
          return deleted?send(200,{ok:true}):send(404,{error:'Post not found or not yours.'});
        }
        if(path==='/api/calories/status'&&req.method==='GET'){
          const configured=!!photoCalories&&(!photoCalories.allowed||photoCalories.allowed(session?.email,!!accountUser?.emailVerifiedAt));
          return send(200,{configured,signedIn:!!session,...(configured&&photoCalories.provider?{provider:photoCalories.provider}:{})});
        }
        if(path==='/api/calories/estimate'&&req.method==='POST'){
          if(!photoCalories)return send(503,{error:'Automatic photo estimates are not available.'});
          if(!session)return send(401,{error:'Sign in to estimate from a photo.'});
          if(photoCalories.allowed&&!photoCalories.allowed(session.email,!!accountUser?.emailVerifiedAt))return send(403,{error:'Photo estimates are not available for this account.'});
          const value=await body(525000,'Meal photo is too large.');
          return send(200,await photoCalories.estimate(String(session.userId),value?.image));
        }
        if(path==='/api/quick-delivery'&&req.method==='GET'){
          return send(200,{shops:quickDelivery?.quickShops||[],careem:!!careem,connected:!!(session&&careem?.connected(digest(rawCookie))),signedIn:!!session});
        }
        if(path==='/api/account'&&req.method==='GET')return send(200,{user:session?{id:session.userId,email:session.email,emailVerified:!!accountUser.emailVerifiedAt,authMethod:session.authMethod||'password'}:null,csrf:session?.csrf||null,allowRegistration:false,googleSignIn:!!googleAuth});
        if(path==='/api/auth/google/challenge'&&req.method==='GET'){
          if(!googleAuth)return send(503,{error:'Google sign-in is being configured. Please try again later.'});
          const purpose=new URL(req.url,origin).searchParams.get('purpose')==='delete'?'delete':'signin';
          if(purpose==='delete'&&!session)return send(401,{error:'Sign in before confirming account deletion.'});
          const key='google:'+req.socket.remoteAddress,stamp=Date.now();let rate=limits.get(key);
          if(!rate||rate.until<stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+15*60000};limits.set(key,rate);}
          if(++rate.count>30)return send(429,{error:'Too many sign-in requests. Try again later.'});
          const nonce=token();await store.issueGoogleChallenge({_id:digest(nonce),purpose,userId:purpose==='delete'?session.userId:null,expiresAt:new Date(Date.now()+600000)});
          return send(200,{clientId:googleAuth.clientId,nonce},{'Set-Cookie':googleCookie(nonce,600)});
        }
        if(path==='/api/auth/google'&&req.method==='POST'){
          if(!googleAuth)return send(503,{error:'Google sign-in is being configured. Please try again later.'});
          const ip=trustedProxy&&isIP(String(req.headers['x-mealday-client-ip']||''))?req.headers['x-mealday-client-ip']:req.socket.remoteAddress;
          const key='google-post:'+ip,stamp=Date.now();let rate=limits.get(key);
          if(!rate||rate.until<stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+15*60000};limits.set(key,rate);}
          if(++rate.count>30)return send(429,{error:'Too many sign-in attempts. Try again later.'});
          const nonce=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(googleCookieName+'='))?.slice(googleCookieName.length+1);
          if(!nonce||!/^[\w-]{43}$/.test(nonce))return send(400,{error:'Start Google sign-in again.'});
          const value=await body();let claims;
          try{claims=await googleAuth.verify(value?.credential,nonce);}catch{return send(401,{error:'Google sign-in could not be verified. Try again.'});}
          const challenge=await store.consumeGoogleChallenge(digest(nonce),new Date());
          if(!challenge)return send(400,{error:'This sign-in attempt expired or was already used. Try again.'},{'Set-Cookie':googleCookie('',0)});
          if(challenge.purpose==='delete'){
            if(!session||String(session.userId)!==String(challenge.userId)||accountUser.googleSub!==claims.sub)return send(403,{error:'Use the Google account that belongs to this Mealday account.'},{'Set-Cookie':googleCookie('',0)});
            await store.markGoogleReauthenticated(digest(rawCookie),new Date().toISOString());
            return send(200,{reauthenticated:true},{'Set-Cookie':googleCookie('',0)});
          }
          const user=await store.googleUser(claims,{allowRegistration});
          if(rawCookie){careem?.forget(digest(rawCookie));await store.deleteSession(digest(rawCookie));}
          const secret=token(),csrf=token();await store.saveSession({_id:digest(secret),userId:user._id,email:user.email,csrf,authMethod:'google',authVersion:user.authVersion||0,expiresAt:new Date(Date.now()+7*DAY)});
          return send(200,{user:{id:user._id,email:user.email,authMethod:'google'},csrf},{'Set-Cookie':[cookie(secret,7*86400),googleCookie('',0)]});
        }
        if(['/api/auth/forgot-password','/api/auth/request-verification','/api/auth/reset-password','/api/auth/verify-email'].includes(path))return send(410,{error:'Email verification and password recovery have been removed. Continue with Google.'});
        if(['/api/auth/login','/api/auth/register'].includes(path)&&req.method==='POST'){
          if(!allowPasswordAuth)return send(410,{error:'Continue with Google to sign in or create your account.'});
          const forwarded=String(req.headers['x-mealday-client-ip']||'');const ip=trustedProxy&&isIP(forwarded)?forwarded:req.socket.remoteAddress;const stamp=Date.now();let rate=limits.get(ip);
          if(!rate||rate.until<stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+15*60000};limits.set(ip,rate);}
          if(++rate.count>15)return send(429,{error:'Too many attempts. Try again in 15 minutes.'});
          if(path.endsWith('register')&&!allowRegistration)return send(403,{error:'Account registration is disabled on this server.'});
          const {email,password}=validateAccount(await body(),{registration:path.endsWith('register')});let user=await store.userByEmail(email);
          if(path.endsWith('register')){
            if(user)return send(409,{error:'Cannot create this account. Try signing in.'});
            user={_id:randomUUID(),email,password:await passwordHash(password),createdAt:new Date().toISOString(),verificationRequired:false};
            if(!await store.createUser(user))return send(409,{error:'Cannot create this account. Try signing in.'});

          }else{
            dummy??=await passwordHash(token());
            const matches=await passwordMatches(password,user?.password||user||dummy);
            if(!user||!matches)return send(401,{error:'Email or password is incorrect.'});
          }
          if(rawCookie){careem?.forget(digest(rawCookie));await store.deleteSession(digest(rawCookie));}
          const secret=token(),csrf=token();await store.saveSession({_id:digest(secret),userId:user._id,email,csrf,authVersion:user.authVersion||0,expiresAt:new Date(Date.now()+7*DAY)});
          return send(200,{user:{id:user._id,email,emailVerified:!!user.emailVerifiedAt},csrf},{'Set-Cookie':cookie(secret,7*86400)});
        }
        if(!session)return send(401,{error:'Sign in to access your backup.'});
        if(req.method!=='GET'&&req.headers['x-csrf-token']!==session.csrf)return send(403,{error:'Session verification failed. Refresh and try again.'});
        if(path==='/api/supermarkets/pin-prices'||path==='/api/quick-delivery'){
          const quick=path==='/api/quick-delivery';
          if(req.method!=='POST')return send(405,{error:'Use POST for delivery prices.'},{Allow:'POST'});
          const input=await body(quick?8192:1024,'Invalid delivery request.');
          const quik=quick&&input?.shop==='Careem Quik';
          const stamp=Date.now(),key=(quik?'careem:':'pin:')+session.userId;
          if(limits.size>=10000)limits.clear();
          if(!(limits.get(key)?.until>stamp))limits.set(key,{count:0,until:stamp+60000});
          if(++limits.get(key).count>8)return send(429,{error:'Wait a minute before another price check.'});
          if(quik){
            if(!careem)return send(503,{error:'Careem connection unavailable.'});
            return send(200,await careem.handle(digest(rawCookie),input));
          }
          if(quick)return send(200,await quickDelivery.quick(input));
          if(!pinPrices)return send(503,{error:'Delivery pin lookup unavailable.'});
          const {ingredients}=await liveCatalogue(store);
          return send(200,await pinPrices.lookup(input,ingredients));
        }
        if(['/api/lulu/search','/api/lulu/product','/api/lulu/produce','/api/supermarkets/compare'].includes(path)){
          const comparing=path==='/api/supermarkets/compare',produce=path==='/api/lulu/produce';
          if(req.method!=='POST')return send(405,{error:'Use POST for a price lookup.'},{Allow:'POST'});
          if(!produce&&(comparing?!comparison:!luluPrices))return send(503,{error:'Supermarket price lookup is unavailable.'});
          const stamp=Date.now(),rateKey=(comparing?'compare:':'lulu:')+session.userId;let rate=limits.get(rateKey);
          if(!rate||rate.until<stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+60000};limits.set(rateKey,rate);}
          if(++rate.count>10)return send(429,{error:'Please wait a minute before another price lookup.'});
          let raw='',size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)return send(413,{error:'Price lookup request is too large.'});raw+=chunk.toString();}
          let input;try{input=JSON.parse(raw);}catch{return send(400,{error:'Invalid price request.'});}
          if(produce)return send(200,await producePrices(input,luluPrices,comparison));
          return send(200,comparing?await comparison.compare(input):await luluPrices[path.endsWith('/search')?'search':'product'](input));
        }
        if(path==='/api/account'&&req.method==='DELETE'){
          const key='delete:'+session.userId,stamp=Date.now();let rate=limits.get(key);
          if(!rate||rate.until<stamp){if(limits.size>=10000)limits.clear();rate={count:0,until:stamp+15*60000};limits.set(key,rate);}
          if(++rate.count>5)return send(429,{error:'Too many attempts. Try again in 15 minutes.'});
          // The authenticated session identifies the owner. Origin, JSON and CSRF
          // checks above still protect this one-click destructive action.
          await body();
          careem?.forget(digest(rawCookie));
          const userMedia=store.communityMediaForUser?await store.communityMediaForUser(session.userId):[];
          if(!await store.deleteAccount(session.userId,accountUser.authVersion||0))return send(409,{error:'Your account changed. Sign in again before deleting it.'});
          if(userMedia.length)Promise.allSettled(userMedia.map(m=>destroyCloudinaryMedia(m.url,m.type))).catch(()=>{});
          clearAuthForUser(session.userId);
          return send(200,{ok:true,deleted:true},{'Set-Cookie':cookie('',0)});
        }
        if(path==='/api/auth/logout'&&req.method==='POST'){clearAuthForSession();careem?.forget(digest(rawCookie));await store.deleteSession(digest(rawCookie));return send(200,{ok:true},{'Set-Cookie':cookie('',0)});}
        if(path==='/api/kitchen'&&req.method==='GET'){
          const kitchen=await store.kitchen(session.userId);return send(200,kitchen?{revision:kitchen.revision,data:kitchen.data,updatedAt:kitchen.updatedAt}:{revision:0,data:null});
        }
        if(path==='/api/kitchen'&&req.method==='PUT'){
          const value=await body();if(!Number.isSafeInteger(value.revision)||value.revision<0)return send(400,{error:'Invalid backup revision.'});
          const result=await store.saveKitchen(session.userId,value.revision,validateSnapshot(value.data));
          return result?send(200,{revision:result.revision,updatedAt:result.updatedAt}):send(409,{error:'Another device changed this backup. Choose which version to keep.'});
        }
        return send(404,{error:'API route not found.'});
      }
      if(!['GET','HEAD'].includes(req.method))return send(405,{error:'Method not allowed.'});
      if(path==='/login.html'||path==='/signup.html')return send(302,{}, {Location:'/#login'});
      // A tab with pre-deploy HTML may request a client bundle that has rotated out.
      if(/^\/client-[a-f0-9]{12}\.js$/.test(path)){
        const html=await readFile(resolve(staticRoot,'index.html'),'utf8');
        const current=html.match(/src="(\/client-[a-f0-9]{12}\.js)"/)?.[1];
        if(current&&path!==current)return send(302,{}, {Location:current});
      }
      const file=resolve(staticRoot,'.'+decodeURIComponent(path==='/'?'/index.html':path));
      if(!file.startsWith(staticRoot+sep))return send(403,{error:'Forbidden.'});
      try{return await sendAsset(req,res,file,path);}catch{return send(404,{error:'Not found.'});}
    }catch(error){send(error.status||503,{error:error.status?error.message:'The database is unavailable. Your local data is still on this device.'});}
    async function body(maxBytes=2*1024*1024,tooLarge='Backup is too large.'){
      const chunks=[];let size=0;
      for await(const part of req.iterator({destroyOnReturn:false})){
        size+=part.length;
        if(size>maxBytes){req.resume();throw Object.assign(Error(tooLarge),{status:413});}
        chunks.push(part);
      }
      try{return JSON.parse(Buffer.concat(chunks).toString());}catch{throw Object.assign(Error('Invalid JSON.'),{status:400});}
    }
  };
}
