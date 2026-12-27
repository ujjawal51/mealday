import {staples} from '../dist/lulu-rules.js';
// Read-only LuLu UAE catalogue access. Credentials never leave this server.
const TTL=5*60000;
const fail=(message,status=503)=>{throw Object.assign(Error(message),{status});};
const text=(v,n=200)=>typeof v==='string'&&v.trim()&&v.length<=n?v.trim():null;
const amount=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=100000&&Math.abs(v*100-Math.round(v*100))<1e-7?v:null;
function sourceUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='gcc.luluhypermarket.com'&&u.pathname.startsWith('/en-ae/')&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function plainPack(label){
 const match=typeof label==='string'&&label.trim().match(/^(\d+(?:\.\d+)?)\s*(kg|g|grams?|kilograms?|ml|l|ltr|litres?|liters?|pcs?|pieces?|eggs?)$/i);
 if(!match)return null;
 let quantity=Number(match[1]),unit=match[2].toLowerCase();
 if(!Number.isFinite(quantity)||quantity<=0||quantity>1e6)return null;
 if(/^(kg|kilogram)/.test(unit)){quantity*=1000;unit='g';}
 else if(/^(g|gram)/.test(unit))unit='g';
 else if(/^(l|litre|liter)/.test(unit)){quantity*=1000;unit='ml';}
 else if(unit==='ml')unit='ml';else unit='count';
 return {quantity,unit};
}
export function normalizeLuluProduct(row){
 if(!row||row.hidden_in_country===true)return null;
 const id=text(String(row.product_id||''),80),name=text(row.name),url=sourceUrl(row.url),price=amount(row.price);
 if(!id||!/^[a-zA-Z0-9_-]+$/.test(id)||!name||!url||price===null||row.currency!=='AED')return null;
 const packLabel=text(row.pack_size,100)||'Pack size not provided',pack=plainPack(packLabel);
 const stock=Number.isSafeInteger(row.stock)&&row.stock>=0?row.stock:null;
 const max=Number.isSafeInteger(row.max_order_quantity)&&row.max_order_quantity>=0?row.max_order_quantity:null;
 return {id,name,url,price,currency:'AED',packLabel,pack,brand:text(row.brand)||'',sku:text(String(row.sku||''),100)||'',inStock:row.in_stock===true?true:row.in_stock===false?false:null,stock,maxOrderQuantity:max,badges:Array.isArray(row.badges)?row.badges.filter(v=>typeof v==='string').slice(0,6).map(v=>v.slice(0,100)):[],regularPrice:amount(row.regular_price)};
}
export function luluPackQuote(product,need,unit){
 if(!Number.isFinite(need)||need<=0||need>1e6)return null;
 const requested=/^(egg|eggs|piece|pieces|pc|pcs)$/.test(unit)?'count':unit;
 if(!product.pack||product.pack.unit!==requested||product.inStock!==true)return null;
 const packs=Math.ceil(Math.ceil(need*1e6-1e-7)/Math.floor(product.pack.quantity*1e6+1e-7));
 if(!Number.isSafeInteger(packs)||packs<1||(product.stock!==null&&packs>product.stock)||(product.maxOrderQuantity!==null&&packs>product.maxOrderQuantity))return null;
 const cents=packs*Math.round(product.price*100);return Number.isSafeInteger(cents)?{packs,subtotal:cents/100}:null;
}
export function createLuluPrices({key='',reserve,fetchImpl=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map();let blockedUntil=0;
 const status=()=>({configured:!!key,provider:'ReefAPI',country:'ae',scope:'LuLu UAE online catalogue; delivery-area price and checkout availability are not verified.',locationVerified:false,checkoutVerified:false});
 async function request(action,input){
  if(!key)fail('LuLu price lookup is not configured.');
  const args=action==='search'?{query:text(input?.query,80)}:{product_id:text(input?.productId,80)};
  if(action==='search'&&(!args.query||args.query.length<2))fail('Enter a product name with 2–80 characters.',400);
  if(action==='product'&&(!args.product_id||!/^[a-zA-Z0-9_-]+$/.test(args.product_id)))fail('Choose a valid LuLu product.',400);
  const cacheKey=action+':'+(args.query?args.query.toLowerCase():args.product_id),old=cache.get(cacheKey);
  if(old&&Date.parse(old.validUntil)>now())return {...old,cached:true};
  if(pending.has(cacheKey))return pending.get(cacheKey);
  if(blockedUntil>now())fail('LuLu price service is temporarily unavailable. Try again later.');
  if(pending.size>=2)fail('Price lookup is busy. Try again shortly.',429);
  const work=(async()=>{
   if(!reserve||!await reserve(action==='search'?2:1,new Date(now()).toISOString().slice(0,10)))fail('Today’s LuLu lookup limit has been reached. Please try tomorrow.',429);
   let envelope;
   try{
    const response=await fetchImpl('https://api.reefapi.com/luluhypermarket/v1/'+action,{method:'POST',redirect:'error',headers:{'content-type':'application/json','x-api-key':key},body:JSON.stringify({...args,country:'ae',language:'en',...(action==='search'?{page:1,page_size:20}:{})}),signal:AbortSignal.timeout(15000)});
    if(!response.ok){console.warn('LuluCatalogue ReefAPI HTTP',response.status);if([401,402,403,429].includes(response.status))blockedUntil=now()+60000;fail('LuLu provider could not complete the lookup. Check service credentials or credits.');}
    const decoder=new TextDecoder();let raw='',size=0;for await(const bytes of response.body){size+=bytes.length;if(size>1024*1024)fail('LuLu response was too large.');raw+=decoder.decode(bytes,{stream:true});}
    envelope=JSON.parse(raw+decoder.decode());
   }catch(error){if(error.status)throw error;fail('LuLu price service could not be reached. Please try again.');}
   const data=envelope?.data;
   if(envelope?.ok!==true||envelope?.meta?.mode!=='live'||data?.country!=='ae'||data?.currency!=='AED')fail('LuLu returned an unsupported country, currency or response.');
   // Live, uncached responses may only include latency and a record count.
   // In that case we know the retrieval time, not the store's last update.
   const received=now(),stamp=envelope.meta.fetched_at===undefined&&envelope.meta.cache_hit===false
    ?received:Date.parse(envelope.meta.fetched_at);
   if(!Number.isFinite(stamp)||stamp>received+60000||stamp<received-TTL)fail('LuLu returned a missing or outdated price timestamp.');
   const rows=action==='search'?data.results:[data.product||data];
   if(!Array.isArray(rows))fail('LuLu returned an unsupported product response.');
   const products=rows.slice(0,20).map(normalizeLuluProduct).filter(Boolean);
   if(action==='search'&&['Carrots','Onion India'].includes(args.query)&&rows.length&&!products.length)
    console.warn('LuluCatalogue unmatched format',Object.keys(rows[0]||{}).filter(k=>/^[a-z_]{1,32}$/.test(k)));
   if(action==='product'&&(!products.length||products[0].id!==args.product_id))fail('The selected LuLu product could not be verified.');
   const value={...status(),products,checkedAt:new Date(stamp).toISOString(),validUntil:new Date(Math.min(stamp,received)+TTL).toISOString(),cached:false};
   cache.delete(cacheKey);cache.set(cacheKey,value);if(cache.size>100)cache.delete(cache.keys().next().value);
   return value;
  })();
  pending.set(cacheKey,work);try{return await work;}finally{pending.delete(cacheKey);}
 }
 return {status,search:input=>request('search',input),product:async input=>{const value=await request('product',input);return {...value,quote:luluPackQuote(value.products[0],input.need,input.unit)};}};
}

// Only plain produce with one unambiguous retail pack is safe to price without
// asking the shopper to choose a variety, country of origin or product format.
const produce=new Map([
 ['carrot',{query:'Carrots',sku:'303991',grams:500,name:/^(?:fresh )?carrots?(?: (?:500\s*g|0\.5\s*kg))?$/i}],
 ['onion',{query:'Onion India',sku:'18652',grams:1000,name:/^(?:fresh )?onions?(?: india)?(?: (?:1000\s*g|1\s*kg))?$/i}]
]);
function validateProduce(input){
 if(input?.shop!=='LuLu'||!Array.isArray(input.items)||input.items.length<1||input.items.length>2||
    new Set(input.items.map(i=>i?.key)).size!==input.items.length||
    !input.items.every(i=>produce.has(i?.key)&&i.unit==='g'&&i.pack===produce.get(i.key).grams&&Number.isFinite(i.need)&&i.need>0&&i.need<=1e6))
   fail('Choose a supported LuLu produce pack.',400);
}
export async function producePrices(input,lulu,comparison){
 validateProduce(input);
 const rows=await Promise.all(input.items.map(async row=>{
  const spec=produce.get(row.key);
  const eligible=p=>spec.name.test(p.name)&&p.pack?.unit==='g'&&p.pack.quantity===spec.grams&&p.url&&luluPackQuote(p,row.need,'g');
  const result=(p,source,checkedAt,validUntil)=>({key:row.key,products:[p],source,checkedAt,validUntil,
   quote:luluPackQuote(p,row.need,'g'),locationVerified:false,checkoutVerified:false});
  if(lulu?.status().configured){
   try{
    const data=await lulu.search({query:spec.query});
    const options=data.products.filter(eligible);
    if(options.length===1)return result(options[0],'ReefAPI',data.checkedAt,data.validUntil);
    if(options.length>1||data.products.some(p=>spec.name.test(p.name)&&p.pack?.quantity===spec.grams))return null;
   }catch{/* Try the second catalogue within its own daily limit. */}
  }
  if(comparison?.status().configured){
   try{
    const data=await comparison.compare({query:spec.query+' '+spec.grams+' g',need:row.need,unit:'g'});
    const options=data.matches.flatMap(m=>m.offers.filter(o=>o.store==='LuLu'&&o.quote)
     .map(o=>({...o,packLabel:m.size,pack:plainPack(m.size),stock:null,maxOrderQuantity:null,id:o.url}))).filter(eligible);
    if(options.length===1){
     const p=options[0];
     return result(p,'AZ Labs',p.checkedAt,p.validUntil);
    }
   }catch{/* An unmatched or unavailable price stays an estimate. */}
  }
  return null;
 }));
 return {items:rows.filter(Boolean)};
}

// Public catalogue requests use fixed supplier queries. Never forward a name,
// URL, price, quantity or arbitrary product ID supplied by a shopper.
const vegetables=new Map([
 ...produce,
 ['pepper',{query:'Capsicum Green',sku:'18558',other:['18796'],name:/^(?:fresh )?(?:capsicum green|green capsicum)(?: import)?(?: 500\s*g)?$/i}],
 ['beans',{query:'French Beans',sku:'18587',other:['1881268','1040646','1090908'],name:/^(?:fresh )?(?:green beans|french beans)(?: egyptian| india)?(?: (?:500|250)\s*g)?$/i}],
 ['cucumber',{query:'Cucumber',sku:'18574',name:/^(?:fresh )?cucumber(?: 500\s*g)?$/i}],
 ['eggplant',{query:'Eggplant',sku:'18584',other:['376689','18825'],name:/^(?:fresh )?eggplant(?: round| pink| holland)?(?: 500\s*g)?$/i}],
 ['tomato',{query:'Tomato',sku:'1469649',other:['1325897','372444','812197'],name:/^(?:fresh )?tomato(?:es)?(?: uae| iran| jordan| bunch)?(?: 500\s*g)?$/i}],
 ['lemon',{query:'Lemon',sku:'19001',other:['520922','1924814'],name:/^(?:fresh )?lemons?(?: turkey| egypt)?(?: big)?(?: (?:500|250)\s*g)?$/i,byCount:true}]
]);
const aliases=new Map([
 ['kg-f370339ada05','beans'],['kg-b981e5a260df','beans'],['kg-f43412c70665','pepper'],
 ['kg-8ce8bc528d64','cucumber'],['kg-0a15368abfdb','eggplant'],['kg-9988ed3c64cb','eggplant'],
 ['kg-05f2678bd869','tomato'],['kg-2ee50908bbed','tomato']
]);
const specFor=key=>vegetables.get(aliases.get(key)||key)||staples.get(key);
function validItem(item){
 const spec=specFor(item?.key);
 return spec&&item.unit===(spec.unit||(spec.byCount?'lemons':'g'))&&item.pack===(spec.pack||(spec.byCount?3:spec.grams||500))
  &&Number.isFinite(item.need)&&item.need>0&&item.need<=1e6;
}
function skuOf(product){
 if(!sourceUrl(product?.url))return null;
 return new URL(product.url).pathname.match(/\/p\/(\d+)(?:-ea)?\/?$/i)?.[1];
}
function exactPack(product,spec){
 if(product?.currency!=='AED'||!amount(product.price)||typeof product.name!=='string')return false;
 const code=skuOf(product);
 if(spec.names){
  const label=plainPack(product.packLabel);
  if(!code||!label||label.unit!==(spec.unit==='eggs'?'count':spec.unit)||label.unit!==product.pack?.unit||label.quantity!==product.pack.quantity)return false;
  const clean=value=>value.toLowerCase().trim().replace(/\s+/g,' ');
  const brand=clean(product.brand||'');
  let name=clean(product.name);
  const suffix=name.match(/(?:\s|,\s*)(\d+(?:\.\d+)?\s*(?:kg|g|grams?|kilograms?|ml|l|ltr|litres?|liters?|pcs?|pieces?|eggs?))$/);
  if(suffix){
   const size=plainPack(suffix[1]);
   if(size?.quantity!==label.quantity||size.unit!==label.unit)return false;
   name=name.slice(0,suffix.index).trim().replace(/,$/,'');
  }
  if(brand&&name.startsWith(brand+' '))name=name.slice(brand.length+1);
  return spec.names.includes(name.replace(/^lulu /,''));
 }
 if(!spec.name.test(product.name))return false;
 if(!code||!(code===spec.sku||spec.other?.includes(code)))return false;
 const grams=['18587','1924814'].includes(code)?250:spec.grams||500;
 const label=plainPack(product.packLabel);
 const weightInName=product.name.match(/(\d+(?:\.\d+)?\s*(?:g|kg))$/i);
 return product.pack?.unit==='g'&&product.pack.quantity===grams&&label?.unit==='g'&&label.quantity===grams
  &&(!weightInName||plainPack(weightInName[1])?.quantity===grams);
}
function candidates(products,spec){
 const valid=products.filter(p=>exactPack(p,spec)&&luluPackQuote(p,1,spec.unit||'g'));
 // Conflicting copies of the same SKU are ambiguous, even if one is cheaper.
 return valid.filter(p=>valid.filter(q=>skuOf(p)===skuOf(q)).length===1);
}
async function readPack(spec,lulu,comparison,previous){
 if(lulu?.status().configured){
  try{
   // A known supplier product ID costs one credit to refresh instead of two
   // for a new search. Revalidate the identity, weight and stock every time.
   if(!spec.names&&!spec.other&&previous?.source==='ReefAPI'&&exactPack(previous.product,spec)&&lulu.product){
    const data=await lulu.product({productId:previous.product.id,need:1,unit:'g'});
    const [product]=candidates(data.products,spec);
    if(product)return {product,source:'ReefAPI',checkedAt:data.checkedAt};
   }
   const data=await lulu.search({query:spec.query});
   const products=candidates(data.products,spec);
   if(products.length)return {product:products[0],products,source:'ReefAPI',checkedAt:data.checkedAt};
   console.warn('LuluCatalogue no exact match',spec.sku,data.products.length);
  }catch(error){console.warn('LuluCatalogue ReefAPI',spec.sku,error.status||503);}
 }
 if(comparison?.status().configured){
  try{
   const data=await comparison.compare({query:spec.names?spec.query:spec.query+' '+(spec.grams===1000?'1 kg':spec.sku==='18587'?'250 g':'500 g'),need:spec.pack||spec.grams||500,unit:spec.unit||'g'});
   const hits=candidates(data.matches.flatMap(m=>m.offers.filter(o=>o.store==='LuLu').map(o=>({...o,packLabel:m.size,pack:plainPack(m.size),
    currency:'AED',stock:null,maxOrderQuantity:null,id:o.url}))),spec);
   if(hits.length){
    const checkedAt=new Date(Math.min(...hits.map(p=>Date.parse(p.checkedAt)))).toISOString();
    const products=hits.map(({checkedAt,validUntil,quote,...product})=>product);
    return {product:products[0],products,source:'AZ Labs',checkedAt};
   }
   console.warn('LuluCatalogue AZ Labs unmatched',spec.sku,JSON.stringify(data.matches.map(m=>[m.size,m.offers.map(o=>[o.store,skuOf(o),o.inStock])])));
  }catch(error){console.warn('LuluCatalogue AZ Labs',spec.sku,error.status||503);}
 }
 return null;
}
// Planning reuses recent observations only. No search credits or personal data.
const lifetime=6*3600000;
export async function cachedLuluPlan(store,ingredients,restricted=false,now=Date.now()){
 if(!store.readLuluPacks)return {};
 const map=new Map([...vegetables,...(restricted?[]:staples)].filter(([,s])=>!s.byCount).map(([key,s])=>[s.sku,{key,s}]));
 const packs={};
 for(const {_id,entry} of await store.readLuluPacks([...map.keys()])){
  const spec=map.get(_id),at=Date.parse(entry?.checkedAt);
  if(!spec||!(at<=now&&at+lifetime>now)||!['ReefAPI','AZ Labs'].includes(entry.source))continue;
  const {s,key}=spec,unit=s.unit||'g';
  if(ingredients[key]?.unit!==unit||(s.names&&ingredients[key].name!==s.name))continue;
  const options=candidates(entry.products||[entry.product],s).map(p=>{
   const stockPacks=Math.min(p.stock??Infinity,p.maxOrderQuantity??Infinity);
   return {pack:p.pack.quantity,price:p.price,...(Number.isFinite(stockPacks)?{stockPacks}:{})};
  });
  if(options.length)packs[key]={...options[0],unit,options,checkedAt:entry.checkedAt,validUntil:new Date(at+lifetime).toISOString(),online:true};
 }
 return packs;
}
export function createLuluCatalogue(lulu,comparison,{store,now=Date.now}={}){
 const cache=new Map(),pending=new Map();
 // Across requests use at most two concurrent lookups, including aliases.
 const slots=[Promise.resolve(),Promise.resolve()];
 let index=0;
 async function load(spec){
  let saved;
  try{
   saved=await store?.readLuluPack?.(spec.sku);
   const at=Date.parse(saved?.checkedAt);
   if(at<=now()&&at+lifetime>now()&&['AZ Labs','ReefAPI'].includes(saved.source)&&exactPack(saved.product,spec))return saved;
  }catch{console.warn('LuluCatalogue cache read failed',spec.sku);}
  const slot=index++%slots.length;
  const result=slots[slot].then(()=>readPack(spec,lulu,comparison,saved));
  slots[slot]=result.then(()=>{},()=>{});
  const entry=await result;
  if(entry){
   try{await store?.cacheLuluPack?.(spec.sku,entry);}
   catch{console.warn('LuluCatalogue cache write failed',spec.sku);}
  }
  return entry;
 }
 async function lookup(spec){
  const old=cache.get(spec.sku);
  if(old&&old.until>now())return old;
  if(pending.has(spec.sku))return pending.get(spec.sku);
  const work=load(spec).then(entry=>{
   const until=entry?Date.parse(entry.checkedAt)+lifetime:now()+3600000;
   const row={entry,until};
   cache.set(spec.sku,row);
   return row;
  });
  pending.set(spec.sku,work);
  try{return await work;}finally{pending.delete(spec.sku);}
 }
 return async input=>{
  if(input?.shop!=='LuLu'||!Array.isArray(input.items)||!input.items.length||input.items.length>8||
     new Set(input.items.map(i=>i?.key)).size!==input.items.length||!input.items.every(validItem))
   fail('Choose a supported LuLu produce pack.',400);
  const rows=await Promise.all(input.items.map(async ({key,need})=>{
   const spec=specFor(key),{entry,until}=await lookup(spec);
   if(!entry||!Number.isFinite(until)||until<=now())return null;
   const {source,checkedAt}=entry;
   const ranked=candidates(entry.products||[entry.product],spec)
    .map(p=>({p,q:luluPackQuote(p,spec.byCount?1:need,spec.unit||'g')}))
    .filter(x=>x.q);
   if(!ranked.length)return null;
   if(!spec.byCount)ranked.sort((a,b)=>a.q.subtotal-b.q.subtotal||
    a.q.packs*a.p.pack.quantity-b.q.packs*b.p.pack.quantity||a.q.packs-b.q.packs);
   const quote=spec.byCount?null:ranked[0].q;
   return {key,quote,products:ranked.map(x=>x.p),source,checkedAt,validUntil:new Date(until).toISOString(),
    ...(spec.byCount?{choosePacks:true}:{}),locationVerified:false,checkoutVerified:false};
  }));
  return {items:rows.filter(Boolean)};
 };
}
