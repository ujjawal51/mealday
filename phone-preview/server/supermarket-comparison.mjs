import {plainPack,luluPackQuote} from './lulu-prices.mjs';

const retailers=new Map([
  ['ae_lulu',['LuLu','luluhypermarket.com']],
  ['ae_spinneys',['Spinneys','spinneys.com']],
  ['ae_waitrose',['Waitrose','waitrose.ae']],
  ['ae_unioncoop',['Union Coop','unioncoop.ae']],
]);
const ttl=5*60*1000;
const fail=(message,status=503)=>{throw Object.assign(Error(message),{status});};
const text=(value,max)=>typeof value==='string'&&value.trim().length&&value.length<=max?value.trim():'';
function productUrl(value,domain){
  try{
    const url=new URL(value);
    if(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&[domain,'www.'+domain,'gcc.'+domain].includes(url.hostname))return url.href;
  }catch{}
  return null;
}
function normalized(data,now){
  if(data?.country!=='AE'||data.currency!=='AED'||!Array.isArray(data.matches))fail('The comparison provider returned an unsupported response.');
  const errors=Object.keys(data.errors||{}).filter(key=>retailers.has(key)).map(key=>retailers.get(key)[0]);
  const matches=data.matches.slice(0,5).flatMap(match=>{
    const name=text(match?.name,200),size=text(match?.size,75);
    if(!name||!size||!Array.isArray(match.offers))return [];
    const offers=match.offers.slice(0,20).flatMap(offer=>{
      const store=retailers.get(offer?.store),title=text(offer?.name??name,200),price=offer?.price;
      const checked=Date.parse(offer?.fetchedAt);
      if(!store||!title||!Number.isFinite(price)||price<=0||price>100000||
        Math.abs(price*100-Math.round(price*100))>1e-7||!Number.isFinite(checked)||checked>now||checked+ttl<=now)return [];
      const area=text(data.pricedAt?.[offer.store],100)||null;
      const inStock=offer.inStock!==false&&offer.stockState==='in_stock'?true:offer.inStock===false||offer.stockState==='out_of_stock'?false:null;
      return [{store:store[0],name:title,price,area,inStock,url:productUrl(offer.productUrl??offer.url,store[1]),
        checkedAt:new Date(checked).toISOString(),validUntil:new Date(checked+ttl).toISOString()}];
    });
    return offers.length?[{name,size,offers}]:[];
  });
  return {matches,errors};
}
export function createSupermarketComparison({key='',reserve,fetchImpl=fetch,now=Date.now}={}){
  const cache=new Map(),pending=new Map();
  const status=()=>({configured:!!key,retailers:[...retailers.values()].map(([name])=>name)});
  async function lookup(query){
    const previous=cache.get(query);
    if(previous&&previous.expires>now())return previous.value;
    if(pending.has(query))return pending.get(query);
    if(pending.size>=2)fail('Price comparison is busy. Try again shortly.',429);
    const work=(async()=>{
      if(!reserve||!await reserve(new Date(now()).toISOString().slice(0,10)))fail('Today’s supermarket comparison limit has been reached.',429);
      let data;
      try{
        const url=new URL('https://azlabs.ai/api/v1/grocery/compare');
        url.search=new URLSearchParams({country:'ae',q:query,limit:'5'});
        const response=await fetchImpl(url,{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(12000)});
        if(!response.ok){console.warn('LuluCatalogue AZ Labs HTTP',response.status);fail('Supermarket comparison is unavailable. Try again later.');}
        let raw='',size=0;
        const decoder=new TextDecoder();
        for await(const bytes of response.body){
          size+=bytes.length;
          if(size>1024*1024)fail('Supermarket comparison returned too much data.');
          raw+=decoder.decode(bytes,{stream:true});
        }
        data=JSON.parse(raw+decoder.decode());
      }catch{fail('Supermarket comparison is unavailable. Try again later.');}
      const value=normalized(data,now());
      const expiry=Math.min(now()+60000,...value.matches.flatMap(match=>match.offers.map(offer=>Date.parse(offer.validUntil))));
      cache.delete(query);cache.set(query,{expires:expiry,value});
      if(cache.size>100)cache.delete(cache.keys().next().value);
      return value;
    })();
    pending.set(query,work);
    try{return await work;}finally{pending.delete(query);}
  }
  async function compare(input){
    if(!key)fail('UAE catalogue comparison is unavailable.');
    const query=text(input?.query,80).replace(/\s+/g,' ').toLowerCase();
    const {need,unit,restricted}=input??{};
    if(query.length<2||!/[\p{L}\p{N}]/u.test(query)||!Number.isFinite(need)||need<=0||need>1e6||!text(unit,30))fail('Enter a product name and a valid quantity.',400);
    const {matches,errors}=await lookup(query);
    return {currency:'AED',errors,matches:matches.map(match=>({...match,offers:match.offers.map(offer=>{
      const pack=plainPack(match.size);
      const quote=restricted===true?null:luluPackQuote({...offer,pack,stock:null,maxOrderQuantity:null},need,unit);
      return {...offer,quote};
    })}))};
  }
  return {status,compare};
}
