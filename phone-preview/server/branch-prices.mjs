// Public UAE Essential Goods Prices Platform observations. These are never
// in-stock offers, customer delivery prices, or checkout confirmations.
import snapshot from './branch-snapshot.json' with {type:'json'};
const source='https://www.moet.gov.ae/en/essential-goods-prices-platform';
const shops={Carrefour:['9','Carrefour hypermarket'],Nesto:['5','Nesto Hypermarket'],Spinneys:['3','Spinneys'],LuLu:['10','LuLu hypermarket']};
const cities={Dubai:'2','Abu Dhabi':'3'};
const ttl=72*3600000;
const unitSizes={kg:['g',1000],kilogram:['g',1000],gram:['g',1],gm:['g',1],g:['g',1],grm:['g',1],
 l:['ml',1000],litre:['ml',1000],ltr:['ml',1000],liter:['ml',1000],ml:['ml',1],millilitre:['ml',1],
 piece:['eggs',1],pcs:['eggs',1],pc:['eggs',1]};
const rules=[
 ['rice','1','g',/\bbasmati\b/i],
 ['egg','5|28','eggs',/\beggs?\b/i],
 ['milk','16','ml',/\b(?:fresh milk|milk fresh|full cream milk|milk ff|milk full cream)\b/i],
 ['kg-5c1aaaa8c917','23','ml',/\bsunflower oil\b/i],
 ['sugar','19','g',/\b(?:white|fine|granulated) sugar\b/i],
 ['flour','14','g',/\b(?:all purpose|white|plain) flour\b/i],
 ['lentils','17|48','g',/\b(?:red lentils?|masoor dal)\b/i],
 ['yogurt','31','g',/\b(?:plain yog[hu]+rt|yog[hu]+rt plain|full fat yog[hu]+rt)\b/i]
];
const bad=/\b(?:mix|mixed|quail|duck|powder|powdered|uht|skimmed|evaporated|condensed|flavoured|flavored|chocolate|strawberry|non[- ]?basmati|brown rice|ready|cooked|sweetened|greek|fruit|canned|promo|free|offer|bundle|assorted|liquid|baking|expired)\b|[+%]|\d\s*[x×]\s*\d|\d\s*(?:kg|ml|g|l)\s*[x×]\s*\d/i;
export function branchOffers(data,{shop,city,branchId}){
 const entries=new Map();
 for(const row of data?.data||[]){
  if(!row||row.emirate!==city||String(row.entityId)!==shops[shop][0]||row.storeName!==shops[shop][1]||
    String(row.branchId)!==branchId||row.isOnlineStore!==false||! /^\d+$/.test(row.productId))continue;
  const name=String(row.productName||'').trim(),size=Number(row.quantity),price=Number(row.price);
  if(!name||name.length>150||bad.test(name)||!Number.isFinite(price)||price<=0||price>5000||!Number.isFinite(size)||size<=0||Math.abs(price*100-Math.round(price*100))>1e-6)continue;
  const measure=unitSizes[String(row.actualUnit).trim().toLowerCase()];
  if(!measure)continue;
  const [unit,factor]=measure,pack=Math.round(size*factor);
  if(pack<=0||pack>50000||Math.abs(size*factor-pack)>1e-6||row.standardizedUnit!==({g:'KG',ml:'L',eggs:'PCS'})[unit])continue;
  if(!Number.isFinite(row.standardizedPrice)||Math.abs(price*(unit==='eggs'?1:1000)/pack-row.standardizedPrice)>.011)continue;
  const rule=rules.find(([,cats,u,re])=>u===unit&&cats.split('|').includes(String(row.subCategoryId))&&re.test(name));
  if(!rule)continue;
  const sizes=[...name.matchAll(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|ltr|l|pcs?|piece)\b/ig)];
  if(sizes.some(([,n,u])=>unitSizes[u.toLowerCase()][0]!==unit||Math.abs(Number(n)*unitSizes[u.toLowerCase()][1]-pack)>.001))continue;
  if(unit==='eggs'){
   const count=name.match(/(?:x\s*(\d+)|(\d+)\s*(?:eggs?|pcs?|s)\b)/i);
   if(pack>60||!count||Number(count[1]||count[2])!==pack)continue;
  }else if(!sizes.length)continue;
  // Only keep the lowest single price per equivalent pack size.
  const id=rule[0]+':'+pack;
  if(!entries.has(id)||price<entries.get(id).price)entries.set(id,{key:rule[0],unit,pack,price,name,productId:String(row.productId)});
 }
 return [...entries.values()];
}
export function branchQuote(offers,item){
 if(!item||!Number.isFinite(item.need)||item.need<=0)return;
 const matches=offers.filter(p=>p.key===item.key&&p.unit===item.unit).map(p=>{
  const packs=Math.ceil(Math.ceil(item.need*1e6-1e-7)/(p.pack*1e6));
  return {...p,packs,subtotal:Math.round(p.price*100)*packs/100};
 }).sort((a,b)=>a.subtotal-b.subtotal||a.packs*a.pack-b.packs*b.pack);
 return matches[0];
}
async function loadPublicRows({shop,city,branchId},signal){
 const url=new URL(source),id='com_moet_market_analysis_dashboard_web_MarketAnalysisDashboardWebPortlet_INSTANCE_wpmd';
 url.search=new URLSearchParams({p_p_id:id,p_p_lifecycle:'2',p_p_state:'normal',p_p_mode:'view',p_p_resource_id:'/product/filter',p_p_cacheability:'cacheLevelPage'});
 const params={unit:'',brand:'',emirateId:cities[city],entityId:shops[shop][0],search:'',categoryId:'',subCategoryId:'',branchId,quantity:'',page:'1',pageSize:'650'};
 for(const [key,val] of Object.entries(params))url.searchParams.set('_'+id+'_'+key,val);
 const result=await fetch(url,{signal,redirect:'error',headers:{Accept:'application/json'}});
 if(!result.ok)throw Error('Branch prices unavailable');
 const data=await result.json();
 if(!Array.isArray(data?.data)||data.data.length>650)throw Error('Invalid branch response');
 return data;
}
export function createBranchPricing({load=loadPublicRows,now=Date.now}={}){
 const cache=new Map(),pending=new Map();
 return async function branch(input,date){
  const entry=snapshot.stores[input.city]?.[input.shop];
  if(!entry?.branches||input.locationId)return null;
  const {city,shop}=input;
  const branchId=input.branchId??(shop==='LuLu'?'':entry.defaultId);
  const choices=entry.branches.map(([id,name])=>({id,name}));
  const name=choices.find(b=>b.id===branchId)?.name;
  if(branchId&&!name)throw Object.assign(Error('Choose a branch for this store and emirate.'),{status:400});
  const result={choices,id:branchId,name:name||null,city,shop,checkoutVerified:false,locationVerified:false};
  if(!branchId)return {info:result,offers:[]};
  const key=[city,shop,branchId].join('/');
  let cached=cache.get(key);
  if(!cached&&branchId===entry.defaultId)cached={time:snapshot.time,offers:entry.offers};
  const fresh=v=>v?.time<=now()&&v.time+ttl>now();
  const when=Number.isFinite(date)&&date<=now()?date:null;
  if(when&&when+ttl>now()&&(!fresh(cached)||when>cached.time)&&!(cached?.retry>now())){
   if(!pending.has(key)&&pending.size<4){
    const work=load({shop,city,branchId},AbortSignal.timeout(7000)).then(data=>{
     const offers=branchOffers(data,{shop,city,branchId});
     return {time:when,offers};
    }).catch(()=>({...cached,retry:now()+300000})).then(value=>{
     pending.delete(key);cache.set(key,value);return value;
    });
    pending.set(key,work);
   }
   if(pending.has(key)){
    const active=pending.get(key);
    cached=await Promise.race([active,new Promise(resolve=>setTimeout(()=>resolve(cached),fresh(cached)?400:3900).unref())]);
   }
  }
  if(!fresh(cached))return {info:result,offers:[]};
  result.checkedAt=new Date(cached.time).toISOString();
  result.validUntil=new Date(cached.time+ttl).toISOString();
  return {info:result,offers:cached.offers};
 };
}
export function branchGuides(quote,request,branch){
 if(!branch||quote.locations.length||quote.locationId)return quote;
 const {info,offers}=branch;
 quote.branch=info;
 if(!info.id)return quote;
 for(const [i,item] of request.items.entries()){
  const line=quote.items[i];
  if(line.status!=='no-reviewed-match')continue;
  const best=branchQuote(offers,item);
  if(!best)continue;
  line.guide={...best,packLabel:best.pack+' '+best.unit,source:'UAE Ministry · '+info.name+' · '+info.city,
   branchId:info.id,url:source,date:new Date(Date.parse(info.checkedAt)+4*3600000).toISOString().slice(0,10),validUntil:info.validUntil};
 }
 return quote;
}
export function branchPlan(branch,ingredients){
 const {info,offers}=branch;
 const packs={};
 for(const item of offers){
  if(ingredients[item.key]?.unit!==item.unit)continue;
  const group=packs[item.key]??={...item,checkedAt:info.checkedAt,validUntil:info.validUntil,branchId:info.id,options:[]};
  group.options.push({pack:item.pack,price:item.price});
  if(group.price>item.price)Object.assign(group,item);
 }
 return {packs,locationName:info.name,branch:info,scope:'Dated branch estimates. Delivery prices and availability are unverified.',checkoutVerified:false};
}
