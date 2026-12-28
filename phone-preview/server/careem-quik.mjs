// https://builders.careem.com/docs/authentication/ and /docs/tools/groceries/
// Per-login, short-lived access. No refresh tokens, generic MCP proxy or checkout.
import {token,digest} from './security.mjs';
import {plainPack} from './lulu-prices.mjs';
import {fail,locationFor,searchTerm} from './quick-delivery.mjs';
const identity='https://identity.careem.com';
const mcp='https://mcp.careemapis.com/mcp';
const version='2025-06-18';
const searchTool='search_groceries_items',cartTool='create_grocery_cart_with_quantities';
const unavailable=()=>fail('Careem Quik unavailable. Check your basket in Careem.');
const usableId=id=>typeof id==='string'?/^[\w-]{1,100}$/.test(id):Number.isSafeInteger(id)&&id>0;
const priceValue=value=>typeof value==='number'&&value>0&&value<=100000&&Math.abs(value*100-Math.round(value*100))<1e-6;

// Read a single JSON or Streamable HTTP reply, ignoring SSE keepalives.
async function readReply(response,id){
  if(!response.ok)unavailable();
  const stream=response.headers.get('content-type')?.includes('text/event-stream');
  const decoder=new TextDecoder();
  let text='',size=0;
  for await(const chunk of response.body){
    if((size+=chunk.byteLength)>2*1024*1024)unavailable();
    text+=decoder.decode(chunk,{stream:true});
    if(stream){
      const frames=text.split(/\r?\n\r?\n/);
      text=frames.pop();
      for(const frame of frames){
        const data=frame.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>s.slice(5).trimStart()).join('\n');
        if(!data)continue;
        const message=JSON.parse(data);
        if(message.id===id)return message;
      }
    }
  }
  if(stream)unavailable();
  return JSON.parse(text+decoder.decode());
}
function products(data){
  // One ingredient per search. Never mix fallback merchants or the user's previous basket.
  const groups=data.groups??data.results??data.search_results??data.items;
  if(!Array.isArray(groups))return [];
  return groups.flatMap(g=>g?.items??g?.products??[g]).filter(p=>p&&usableId(p.catalog_item_id)&&
    (!p.merchant_id||String(p.merchant_id)===String(data.merchant_id))&&p.available!==false&&p.in_stock!==false&&
    typeof (p.title??p.name)==='string'&&(p.title??p.name).trim()).slice(0,10);
}
export function createCareem({clientId,origin,fetchImpl=fetch,now=Date.now}){
  if(!clientId?.trim())return null;
  const redirect=origin+'/careem-callback.html';
  const sessions=new Map();
  function current(owner){
    const session=sessions.get(owner);
    if(session&&session.until<=now())sessions.delete(owner);
    return sessions.get(owner);
  }
  function keep(owner,session,ms){
    if(!sessions.has(owner)&&sessions.size>=500)fail('Try connecting later.',429);
    sessions.set(owner,session);
    setTimeout(()=>{if(sessions.get(owner)===session)sessions.delete(owner);},ms).unref();
  }
  async function request(url,options={}){
    return fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)});
  }
  async function connect(owner){
    const meta=await readReply(await request(identity+'/.well-known/openid-configuration'));
    if(new URL(meta.issuer).origin!==identity||new URL(meta.authorization_endpoint).origin!==identity||
      new URL(meta.token_endpoint).origin!==identity)unavailable();
    const state=token(),verifier=token(),ms=300000;
    const url=new URL(meta.authorization_endpoint);
    url.search=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:redirect,scope:'openid xcma profile',
      state,code_challenge:digest(verifier),code_challenge_method:'S256'});
    keep(owner,{state,verifier,endpoint:meta.token_endpoint,until:now()+ms},ms);
    return {url:url.href};
  }
  async function finish(owner,input){
    const challenge=current(owner);
    if(!challenge?.state||input.state!==challenge.state||typeof input.code!=='string'||!input.code||input.code.length>2048)
      fail('Careem sign-in expired.',400);
    delete challenge.state;
    const result=await readReply(await request(challenge.endpoint,{method:'POST',body:new URLSearchParams({
      grant_type:'authorization_code',code:input.code,client_id:clientId,redirect_uri:redirect,code_verifier:challenge.verifier
    })}));
    const ms=Math.min(1800000,Number(result.expires_in)*1000);
    if(!Number.isFinite(ms)||ms<1000||typeof result.access_token!=='string'||!result.access_token||
      current(owner)!==challenge)unavailable();
    const session={access:result.access_token,until:now()+ms,offers:new Map(),next:1};
    keep(owner,session,ms);
    return {connected:true};
  }
  async function rpc(session,method,params){
    const id=method==='notifications/initialized'?undefined:session.next++;
    const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+session.access};
    if(session.sid)headers['Mcp-Session-Id']=session.sid;
    if(method!=='initialize')headers['MCP-Protocol-Version']=version;
    const res=await request(mcp,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
    if(res.status===401){session.until=0;fail('Reconnect Careem.',409);}
    if(!res.ok)unavailable();
    if(method==='initialize')session.sid=res.headers.get('Mcp-Session-Id');
    if(id===undefined){await res.body?.cancel();return;}
    const message=await readReply(res,id);
    if(message.id!==id||message.error||!message.result||message.result.isError)unavailable();
    return message.result;
  }
  async function prepare(session){
    const meta=await rpc(session,'initialize',{protocolVersion:version,clientInfo:{name:'Mealday',version:'1.0'},capabilities:{}});
    if(meta.protocolVersion!==version)unavailable();
    await rpc(session,'notifications/initialized',{});
    const {tools}=await rpc(session,'tools/list',{});
    const basket=tools.find(t=>t.name===cartTool);
    if(!basket||!tools.some(t=>t.name===searchTool))unavailable();
    session.itemSchema=basket.inputSchema?.properties?.items?.items;
  }
  async function call(session,name,args){
    const result=await rpc(session,'tools/call',{name,arguments:args});
    const data=result.structuredContent??JSON.parse(result.content[0].text);
    if(!data||data.error)unavailable();
    return data;
  }
  async function act(owner,input){
    if(input.action==='connect')return connect(owner);
    if(input.action==='callback')return finish(owner,input);
    if(input.action==='disconnect'){sessions.delete(owner);return {connected:false};}
    const session=current(owner);
    if(!session?.access)fail('Reconnect Careem.',409);
    const pin=locationFor(input);
    const coords={latitude:Number(pin.lat),longitude:Number(pin.lon)};
    const place=digest(JSON.stringify(coords));
    if(input.action==='search'){
      const query=searchTerm(input.query);
      session.ready??=prepare(session).catch(error=>{delete session.ready;throw error;});
      await session.ready;
      const data=await call(session,searchTool,{...coords,search_terms:[query],limit:8});
      const expires=Math.min(now()+300000,session.until),choices=[];
      for(const [key,value] of session.offers)if(value.expires<=now())session.offers.delete(key);
      if(usableId(data.merchant_id))for(const p of products(data)){
        const id=token(),name=(p.title??p.name).slice(0,200);
        const label=typeof p.pack_size==='string'?p.pack_size.slice(0,80):'';
        const currency=p.currency?.code??p.currency??data.currency?.code??data.currency;
        const price=currency==='AED'&&priceValue(p.price)?p.price:null;
        // Opaque one-use offer IDs bind the merchant, catalogue item, price and location to this login.
        session.offers.set(id,{place,expires,merchant:data.merchant_id,item:p.catalog_item_id,price:p.price,keyword:query});
        choices.push({id,name,label,pack:plainPack(label),price,max:20});
      }
      return {shop:'Careem Quik',action:'search',choices,validUntil:new Date(expires).toISOString(),checkoutVerified:false};
    }
    if(input.action!=='cart'||input.confirm!==true||!Array.isArray(input.items)||!input.items.length||input.items.length>50)
      fail('Confirm the selected products and quantities.',400);
    const seen=new Set();
    let merchant;
    const items=input.items.map(line=>{
      const offer=session.offers.get(line?.id);
      if(!offer||offer.expires<=now()||offer.place!==place||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>20||
        seen.has(String(offer.item))||(merchant!==undefined&&offer.merchant!==merchant))fail('Recheck the products before adding.',400);
      merchant=offer.merchant;
      seen.add(String(offer.item));
      const properties=session.itemSchema?.properties;
      const item={keyword:offer.keyword,catalog_item_id:String(offer.item),quantity:line.quantity};
      if(properties?.catalog_item_id?.type==='integer'){
        item.catalog_item_id=Number(offer.item);
        if(!usableId(item.catalog_item_id))unavailable();
      }
      if(properties?.price&&priceValue(offer.price))item.price=offer.price;
      if(properties&&!properties.keyword)delete item.keyword;
      if(session.itemSchema?.required?.some(key=>!Object.hasOwn(item,key)))unavailable();
      return item;
    });
    // Consume before the network call. A timeout can mean the basket already changed.
    for(const l of input.items)session.offers.delete(l.id);
    const result=await call(session,cartTool,{...coords,merchant_id:merchant,items});
    if(!usableId(result.basket_id??result.basket?.id))unavailable();
    return {reviewInCareem:true,checkoutVerified:false};
  }
  return {connected:id=>!!current(id)?.access,forget:id=>sessions.delete(id),
    async handle(id,input){try{return await act(id,input);}catch(e){if([400,409,429].includes(e.status))throw e;unavailable();}}};
}
