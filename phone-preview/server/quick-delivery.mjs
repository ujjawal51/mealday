// Use one provider request per explicit price or ETA check. Never fan a list out
// across shops. The caller shares the existing Carrefour daily credit limit.
import {plainPack} from './lulu-prices.mjs';

const platforms=new Map([
  ['noon Minutes',{id:'NoonMinutes',hosts:['minutes.noon.com','www.noon.com','noon.com']}],
  ['talabat mart',{id:'TalabatMart',hosts:['talabat.com','www.talabat.com']}],
  ['Deliveroo HOP',{id:'DeliverooHop',hosts:['deliveroo.ae','www.deliveroo.ae']}]
]);
export const quickShops=[...platforms.keys()];
export function fail(message,status=503){throw Object.assign(Error(message),{status});}
export function locationFor({lat,lon,consent}){
  if(consent!==true||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<22.6||lat>26.2||lon<51.4||lon>56.5)
    fail('Choose a UAE location first.',400);
  return {lat:lat.toFixed(5),lon:lon.toFixed(5)};
}
export function searchTerm(value){
  if(typeof value!=='string'||!value.trim()||value.length>120||/[\x00-\x1f]/.test(value)||!/[\p{L}\p{N}]/u.test(value))
    fail('Check the grocery name.',400);
  return value.trim();
}
function productLink(value,hosts){
  if(typeof value!=='string'||value.length>1400)return null;
  try{
    const u=new URL(value);
    if(u.protocol==='https:'&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&u.pathname!=='/'){
      u.hash='';
      for(const key of [...u.searchParams.keys()])if(/^(lat|lon|lng|longitude|latitude|address|geohash|redirect|url|token|api_key)$/i.test(key))u.searchParams.delete(key);
      return u.href;
    }
  }catch{}
  return null;
}
const etaLabel=value=>typeof value==='string'&&/^\d{1,3}(?:\s*[-–]\s*\d{1,3})?\s*(?:m|mins?|minutes?)$/i.test(value.trim())?value.trim():null;
const expiry=stamp=>({checkedAt:new Date(stamp).toISOString(),validUntil:new Date(stamp+300000).toISOString()});
export function quickRequest(input){
  const platform=platforms.get(input.shop);
  if(!platform||!['search','eta'].includes(input.action))fail('Choose a quick delivery store.',400);
  const params={platform:platform.id,...locationFor(input)};
  if(input.action==='search')params.q=searchTerm(input.query);
  return params;
}
export function quickResult({shop,action},data,stamp){
  const platform=platforms.get(shop);
  const result={shop,action,...expiry(stamp),checkoutVerified:false};
  if(data.failed_platforms?.includes?.(platform.id))fail('Delivery check unavailable.');
  if(action==='eta'){
    if(typeof data.open!=='boolean')fail('Delivery time unavailable.');
    return {...result,open:data.open,eta:data.open?etaLabel(data.eta):null};
  }
  if(!Array.isArray(data.products))fail('Products unavailable.');
  const seen=new Set(),choices=[];
  for(const p of data.products){
    if(!p||p.currency!=='AED'||p.available!==true||p.platform?.open===false||
      (p.platform?.name&&p.platform.name!==platform.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>200)continue;
    const price=p.offer_price,id=String(p.id??'');
    if(!Number.isFinite(price)||price<.01||price>100000||Math.abs(price*100-Math.round(price*100))>1e-6||
      !/^[\w.-]{1,128}$/.test(id)||seen.has(id))continue;
    const limits=[p.inventory,p.max_order_quantity].filter(x=>Number.isInteger(x)&&x>=0);
    const max=Math.min(99,...limits);
    if(!max)continue;
    const label=typeof p.quantity==='string'&&p.quantity.length<90?p.quantity.trim():'';
    const pack=plainPack(label);
    choices.push({id,name:p.name.trim(),price,label,pack,max,url:productLink(p.deeplink,platform.hosts)});
    seen.add(id);
    if(choices.length===10)break;
  }
  return {...result,choices};
}
