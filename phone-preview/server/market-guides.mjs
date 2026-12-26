// Dated pack benchmarks only. Never promote them to reviewed branch records or checkout offers.
import snapshot from './market-snapshot.json' with {type:'json'};
const ministry='https://www.moet.gov.ae/en/essential-goods-prices-platform';
const basket='https://azlabs.ai/api/v1/grocery/basket-index?country=ae';
const day=86400000;
const categories=new Map([
 ['Basmati Rice',['rice','KG']],['Fresh Whole Milk',['milk','L']],['White Eggs',['egg','PCS']],
 ['Yogurt',['yogurt','KG']],['Pure White Sugar Grains',['sugar','KG']],
 ['First and Second Grade Flour',['flour','KG']],['Sunflower Oil',['kg-5c1aaaa8c917','L']]
]);
const stores=new Map(['LuLu hypermarket','Carrefour hypermarket','Nesto Hypermarket','Spinneys','Union Coop','Choithrams'].map(s=>[s,s.replace(/ hypermarket$/i,'')]));
const units={KG:['g',1000],L:['ml',1000],PCS:['eggs',1]};
export function ministryRows(html){
 const date=html.match(/Last Updated:\s*<span[^>]*>([A-Za-z]{3} \d{1,2}, \d{4}) \| 12:00 AM/);
 if(!date)return [];
 const time=Date.parse(date[1]+' 00:00:00 GMT+0400');
 if(!Number.isFinite(time))return [];
 const head=html.split('<tr data-category="')[0].split('<thead>').at(-1);
 const shops=[...head.matchAll(/<th>\s*<span class="truncate-th">([^<]+)<\/span>/g)].map(m=>stores.get(m[1].trim()));
 const rows=[];
 for(const [,name,body] of html.matchAll(/<tr data-category="([^"]+)">([\s\S]*?)<\/tr>/g)){
  if(!categories.has(name))continue;
  const [key,basis]=categories.get(name),[unit,factor]=units[basis];
  const cells=[...body.matchAll(/<td>([\s\S]*?)<\/td>/g)].slice(3);
  if(!shops.length||cells.length!==shops.length||/colspan|rowspan/.test(body))continue;
  cells.forEach(([,cell],i)=>{
   if(!shops[i])return;
   const values=[...cell.matchAll(/class="badge-num"[^>]*>([^<]+)</g)].map(m=>m[1].trim());
   if(values.length!==2||!/^\d+(\.\d{1,2})? AED$/.test(values[0])||!/^\d+(\.\d+)? (KG|L|PCS)$/.test(values[1])||!values[1].endsWith(' '+basis))return;
   rows.push({key,shop:shops[i],name,unit,pack:parseFloat(values[1])*factor,price:parseFloat(values[0]),time});
  });
 }
 return rows;
}
const products=new Map([
 ['ae-basmati-rice-1kg',['rice','g',1000,'1 kg',/basmati rice 1\s*kg$/i]],
 ['ae-full-cream-milk-2l',['milk','ml',2000,'2 L',/full cream milk 2\s*(litre|ltr)$/i]],
 ['ae-organic-eggs-10',['egg','eggs',10,'10-pack',/organic eggs (x )?10s?$/i]],
 ['ae-pasta-500g',['pasta','g',500,'500 g',/pasta 500\s*g$/i]]
]);
export function basketRows(data){
 const rows=[];
 if(data.country!=='AE'||data.currency!=='AED'||!data.region?.includes('Dubai'))return [];
 for(const item of data.items){
  if(!products.has(item.id))continue;
  const [key,unit,pack,label,pattern]=products.get(item.id);
  for(const [id,shop,host] of [['ae_spinneys','Spinneys','www.spinneys.com'],['ae_waitrose','Waitrose','www.waitrose.ae']]){
   const o=item.offers?.[id];
   if(o?.store!==id||o.packSize!==label||!pattern.test(o.matchedName)||o.nonComparableReason||o.inStock!==true||o.stockState!=='in_stock'||!o.url?.startsWith('https://'+host+'/'))continue;
   rows.push({key,shop,name:o.matchedName,unit,pack,price:o.shelfPrice,time:Date.parse(o.fetchedAt),url:o.url});
  }
 }
 return rows;
}
export function guide(rows,input,item,now=Date.now()){
 if(input.locationId)return;
 const r=rows.find(x=>x.shop===input.shop&&x.key===item.key&&x.unit===item.unit&&(!x.url||input.city==='Dubai')&&
  x.time<=now&&now-x.time<(x.url?7:3)*day&&Number.isInteger(x.pack)&&x.pack>0&&x.pack<=1e6&&
  Number.isFinite(x.price)&&x.price>0&&x.price<=100000&&Math.abs(x.price*100-Math.round(x.price*100))<1e-6);
 if(!r)return;
 const packs=Math.ceil(item.need/r.pack);
 return {name:r.name,packLabel:r.pack+' '+r.unit,price:r.price,packs,subtotal:packs*Math.round(r.price*100)/100,
  source:r.url?'AZ Labs · Dubai':'UAE Ministry · national',url:r.url||ministry,date:new Date(r.time+14400000).toISOString().slice(0,10),
  validUntil:new Date(r.time+(r.url?7:3)*day).toISOString()};
}
function cached(url,parse,initial){
 let rows=initial,next=0,pending;
 return async()=>{
  if(Date.now()>=next&&!pending){
   next=Date.now()+300000;
   pending=fetch(url,{signal:AbortSignal.timeout(2200)}).then(async res=>{
    if(!res.ok)return;
    const fresh=parse(await res.text());
    if(fresh.length&&Math.max(...fresh.map(r=>r.time))>=Math.max(...rows.map(r=>r.time))){
     rows=fresh;next=Date.now()+3600000;
    }
   }).catch(()=>{}).finally(()=>{pending=null;});
  }
  if(!rows.length||rows.every(r=>Date.now()-r.time>=(r.url?7:3)*day))await pending;
  return rows;
 };
}
const national=cached(ministry,ministryRows,snapshot.national);
const dubai=cached(basket,text=>basketRows(JSON.parse(text)),snapshot.dubai);
export async function marketGuides(city){
 const [local,uae]=await Promise.all([city==='Dubai'?dubai():[],national()]);
 return local.concat(uae);
}

export function addGuides(quote,request,rows,now=Date.now()){
 if(quote.locationId||quote.locations.length)return quote;
 quote.items.forEach((line,i)=>{
  if(line.status!=='no-reviewed-match')return;
  const match=guide(rows,request,request.items[i],now);
  if(match)line.guide=match;
 });
 return quote;
}
