import {quickRequest,quickResult,quickShops} from './quick-delivery.mjs';
import {plainPack} from './lulu-prices.mjs';

// User-initiated, read-only product search. Do not cache, persist or log coordinates.
// No implicit geocoding, country catalogues, default branches, or substitute retailers.
const platforms=new Map([['Carrefour','CarrefourUAE']]);
const fail=(message,status=503)=>{throw Object.assign(Error(message),{status});};
const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const positivePrice=x=>valid(x,.01,100000)&&Math.abs(x*100-Math.round(x*100))<1e-6;
export function createPinPrices({key='',fetchImpl=fetch,now=Date.now,reserve}={}){
 const supports=shop=>!!key&&platforms.has(shop);
 async function lookup(input,ingredients){
  const {shop,lat,lon,consent,item}=input||{};
  if(!supports(shop))fail('Pin prices unavailable for this supermarket.');
  if(consent!==true||!valid(lat,22.6,26.2)||!valid(lon,51.4,56.5)||
     typeof item!=='string'||!Object.hasOwn(ingredients,item))fail('Choose a valid UAE delivery pin and product.',400);
  const {name,unit}=ingredients[item];
  const measure=['eggs','lemons','wraps','slices','pieces'].includes(unit)?'count':unit;
  if(!['g','ml','count'].includes(measure))fail('Unsupported pack unit.',400);
  const platform=platforms.get(shop);
  const data=await request('search',{platform,lat:lat.toFixed(5),lon:lon.toFixed(5),q:name});
  if(!Array.isArray(data.products))fail('Location-specific results unavailable.');
  // The user chooses the exact product. Never infer weights from price or the title.
  const choices=data.products.flatMap(r=>{
   if(!r||r.available!==true||r.currency!=='AED'||!positivePrice(r.offer_price)||
      !/^[a-zA-Z0-9_-]{1,90}$/.test(String(r.id??''))||typeof r.name!=='string'||!r.name.trim()||r.name.length>190)return [];
   const pack=plainPack(r.quantity);
   if(!pack||pack.unit!==measure||pack.quantity>1e6||pack.quantity<.001||
      (measure==='count'&&!Number.isInteger(pack.quantity)))return [];
   return [{id:String(r.id),name:r.name,pack:pack.quantity,unit,price:r.offer_price}];
  }).slice(0,12);
  const stamp=now();
  return {shop,item,choices,checkedAt:new Date(stamp).toISOString(),validUntil:new Date(stamp+300000).toISOString(),checkoutVerified:false};
 }
 async function request(action,params){
  const url=new URL('https://api.quickcommerceapi.com/v1/'+action);
  url.search=new URLSearchParams(params);
  if(!await reserve?.(new Date(now()).toISOString().slice(0,10)))fail('Delivery lookup limit reached for today.',429);
  let json;
  try{
   const response=await fetchImpl(url,{headers:{'X-API-Key':key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(11500)});
   if(!response.ok)throw Error();
   const chunks=[];let size=0;
   for await(const b of response.body){
    if((size+=b.length)>1024*1024)throw Error();
    chunks.push(b);
   }
   json=JSON.parse(Buffer.concat(chunks).toString());
  }catch{fail('Delivery prices unavailable. Check with the retailer.');}
  const data=json?.data;
  if(json?.status!=='success'||data?.platform!==params.platform||
    (params.q&&data.query!=null&&data.query!==params.q)||
    (data.lat!=null&&Number(data.lat)!==Number(params.lat))||
    (data.lon!=null&&Number(data.lon)!==Number(params.lon)))fail('Location-specific results unavailable.');
  return data;
 }
 async function quick(input){
  if(!key)fail('Quick delivery unavailable.');
  const params=quickRequest(input||{});
  const data=await request(input.action,params);
  return quickResult(input,data,now());
 }
 return {supports,lookup,quick,quickShops:key?quickShops:[]};
}
