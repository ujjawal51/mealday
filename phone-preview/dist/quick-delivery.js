// Quick delivery is a separate shopping session. It never edits the weekly plan,
// preferred supermarket, bought checkmarks or stored grocery prices.
const endpoint='/api/quick-delivery',careem='Careem Quik',noon='noon Minutes';
const external=' target="_blank" rel="noopener noreferrer"';
const amount=n=>'AED '+(n/100).toFixed(2);
const inUAE=(lat,lon)=>lat>=22.6&&lat<=26.2&&lon>=51.4&&lon<=56.5;
export function suggestedPacks(item,option){
  const unit=['eggs','pieces','lemons'].includes(item.unit)?'count':item.unit;
  if(!option.pack||option.pack.unit!==unit||!Number.isFinite(item.need)||item.need<=0)return null;
  const n=Math.ceil(Math.ceil(item.need*1e6-1e-7)/Math.floor(option.pack.quantity*1e6+1e-7));
  return Number.isSafeInteger(n)&&n>=1?n:null;
}
export function mount(host,{items,stores,initial,select,esc,icon,quantity,thumbnail,city,back,login}){
  const ar=document.documentElement.lang==='ar',t=(en,arabic)=>ar?arabic:en;
  const emirate=ar?({'Dubai':'دبي','Abu Dhabi':'أبوظبي','Sharjah':'الشارقة','Ajman':'عجمان','Fujairah':'الفجيرة','Ras Al Khaimah':'رأس الخيمة','Umm Al Quwain':'أم القيوين'})[city]||city:city;
  const q=selector=>host.querySelector(selector);
  const button=(action,label,extra='')=>'<button type="button" data-quick="'+action+'" '+extra+'>'+label+'</button>';
  const link=(url,label,css='')=>'<a class="'+css+'" href="'+esc(url)+'"'+external+'>'+esc(label)+'</a>';
  const need=i=>i.need==null?i.quantity||'':quantity(i.need)+' '+i.unit;
  const title=i=>ar?window.MealdayLanguages?.ingredient(i.name)||i.name:i.name;
  const shops=[...stores.keys()];
  const picks=new Map(),results=new Map();
  let shop=initial,status={},pin=null,eta=null,timer,pending=null,requestId=0,openRow=-1,submitting=false;
  const available=()=>shop===careem?status.careem:status.shops?.includes(shop);
  const canCheck=()=>available()&&status.signedIn&&(shop!==careem||status.connected);
  const priceHint=t('Prices expire in 5 minutes. Check pack sizes and allergens.','الأسعار صالحة لخمس دقائق. تحقق من حجم العبوة ومسببات الحساسية.');
  const footerHint=t('Add items and pay at the store. Delivery fees may apply.','أضف المنتجات وادفع لدى المتجر. قد تُطبق رسوم توصيل.');
  const review=t('Check your Careem basket for unavailable items or quantity changes. No order placed.','راجع سلة كريم للتحقق من الكميات والمنتجات المتوفرة. لم يُرسل أي طلب.');
  const stale=t('Prices expired. Check again.','انتهت صلاحية الأسعار. تحقق مجدداً.');
  host.innerHTML='<header class="qd-head">'+button('back',icon('back'),'aria-label="'+t('Back to grocery list','العودة إلى قائمة التسوق')+'"')+
    '<div><small>'+esc(emirate)+'</small><h1>'+t('Quick delivery','توصيل سريع')+'</h1></div></header>';
  q('[data-quick=back]').onclick=()=>{if(!submitting)back();};
  if(!items.length){
    host.insertAdjacentHTML('beforeend','<p>'+t('Nothing left to buy.','لم يتبق شيء للشراء.')+'</p>');
    return ()=>{};
  }
  host.insertAdjacentHTML('beforeend','<div class="qd-stores" role="group" aria-label="'+t('Delivery stores','متاجر التوصيل')+'">'+
    shops.map((s,i)=>button('shop','<span aria-hidden="true"></span><bdi>'+esc(s)+'</bdi>','data-store="'+i+'"')).join('')+
    '</div><section class="qd-service"></section><div class="qd-message" role="status"></div><div class="qd-fallback"></div>'+
    '<div class="qd-heading"><h2>'+t('To buy','للشراء')+' <span>'+items.length+'</span></h2>'+button('copy',icon('copy')+t('Copy list','نسخ القائمة'))+'</div>'+
    '<div class="qd-items"></div><div class="qd-bar"></div>');
  const message=text=>{q('.qd-message').textContent=text;};
  const errorText=e=>e.status===429?t('Lookup limit reached. Open the store to continue.','بلغت حد التحقق. افتح المتجر للمتابعة.'):
    e.status===401||e.status===403?t('Sign in again to check delivery.','سجّل الدخول مجدداً للتحقق من التوصيل.'):
    t('Could not check this store. You can still open it below.','تعذر التحقق من المتجر. لا يزال بإمكانك فتحه أدناه.');
  function service(){
    host.querySelectorAll('[data-store]').forEach((b,i)=>b.setAttribute('aria-pressed',String(shops[i]===shop)));
    const hint=t('Copy your list and add the items in ','انسخ القائمة وأضف المنتجات في ')+esc(shop)+'.';
    let html='<p>'+hint+'</p>';
    if(available()){
      if(!status.signedIn)html='<p>'+t('Sign in to check prices and delivery times.','سجّل الدخول للتحقق من الأسعار ومواعيد التوصيل.')+'</p>'+button('login',t('Sign in','تسجيل الدخول'));
      else if(shop===careem&&!status.connected)html='<p>'+t('Link Careem to search and build a basket.','اربط كريم للبحث وتجهيز سلة التسوق.')+'</p>'+button('connect',t('Connect Careem','ربط كريم'));
      else {
        const provider=shop===careem?'Careem':'QuickCommerceAPI';
        const detail=t('When you check delivery or prices, ','عند التحقق من التوصيل أو الأسعار، تتلقى ')+provider+t(' receives your location and any product you look up.',' موقعك واسم المنتج الذي تبحث عنه.');
        html='<div class="qd-pin">'+(pin?'<strong>'+t('Location selected','تم تحديد الموقع')+'</strong>'+button('reset',t('Change','تغيير'))+
          (shop!==careem?button('eta',t('Check ETA','وقت التوصيل')):''):
          button('gps',t('Use my location','استخدم موقعي'))+
          '<details><summary>'+t('Enter coordinates','إدخال الإحداثيات')+'</summary><div><label>'+t('Latitude','خط العرض')+'<input inputmode="decimal" autocomplete="off" placeholder="25.08"></label>'+
          '<label>'+t('Longitude','خط الطول')+'<input inputmode="decimal" autocomplete="off" placeholder="55.14"></label>'+button('manual',t('Use pin','تحديد'))+'</div></details>')+
          '</div><small>'+detail+'</small>'+(shop===careem?button('disconnect',t('Disconnect Careem','فصل كريم')):'');
        if(eta)html+='<strong class="qd-eta">'+(!eta.open?t('Closed at this location','مغلق في هذا الموقع'):eta.eta?
          t('Estimated delivery · ','وقت التوصيل المتوقع · ')+'<bdi>'+esc(ar?eta.eta.replace(/(?:m|mins?|minutes?)$/i,' دقيقة'):eta.eta)+'</bdi>':t('Open · Check ETA in store','مفتوح · تحقق من الوقت في المتجر'))+'</strong>';
      }
    }
    q('.qd-service').innerHTML=html;
    q('.qd-service').classList.toggle('qd-live',!!canCheck());
  }
  function row(i){
    const item=items[i],name=title(item),choice=picks.get(i),found=results.get(i);
    const check=canCheck()&&pin&&eta?.open!==false;
    const search=shop===noon?link('https://minutes.noon.com/uae-en/search?q='+encodeURIComponent(item.name),t('Search ↗','بحث ↗'),'qd-search'):
      button('name',t('Copy name','نسخ الاسم'));
    const actions=check?button('find',found?(openRow===i?t('Close','إغلاق'):t('Options','الخيارات')):t('Find packs','بحث عن عبوات')):search;
    let html='<div class="qd-line">'+thumbnail(item.name)+'<div><strong dir="auto">'+esc(name)+'</strong>'+
      (need(item)?'<small><bdi dir="auto">'+esc(need(item))+'</bdi></small>':'')+'</div>'+actions+'</div>';
    if(choice)html+='<div class="qd-chosen"><span dir="auto">'+esc(choice.name)+' · '+choice.count+' × '+esc(choice.label||t('pack','عبوة'))+
      (choice.price!=null?' · '+amount(Math.round(choice.price*100)*choice.count):'')+'</span>'+
      (choice.url?link(choice.url,t('Product ↗','المنتج ↗')):'')+button('remove',t('Remove','إزالة'))+'</div>';
    if(openRow===i&&found){
      html+='<div class="qd-options"><small>'+priceHint+'</small>';
      for(const [j,p] of found.choices.entries()){
        const n=suggestedPacks(item,p);
        html+='<div class="qd-product" data-option="'+j+'"><strong dir="auto">'+esc(p.name)+'</strong>'+
          '<span><bdi dir="ltr">'+[p.label&&esc(p.label),p.price!=null?amount(Math.round(p.price*100)):t('See store price','راجع سعر المتجر')].filter(Boolean).join(' · ')+'</bdi></span>'+
          (n>p.max?'<small>'+t('Not enough packs reported.','الكمية المتوفرة غير كافية.')+'</small>':
          '<div><label>'+t('Packs','عبوات')+' <input type="number" min="1" max="'+p.max+'" inputmode="numeric" value="'+(n||'')+'" placeholder="–" required></label>'+
          button('pick',t('Select','اختيار'))+(p.url?link(p.url,t('Product ↗','المنتج ↗')):'')+'</div>')+'</div>';
      }
      if(!found.choices.length)html+='<p>'+t('No available match. Check the store directly.','لا توجد مطابقة متاحة. تحقق من المتجر مباشرة.')+'</p>';
      html+='<div class="qd-retry">'+button('refresh',t('Check again','تحقق مجدداً'))+search+'</div></div>';
    }
    return html;
  }
  function list(){
    q('.qd-items').innerHTML=items.map((_,i)=>'<article data-row="'+i+'">'+row(i)+'</article>').join('');
    bar();
  }
  function bar(){
    const chosen=[...picks.values()],priced=chosen.filter(v=>v.price!=null);
    const cents=priced.reduce((sum,v)=>sum+Math.round(v.price*100)*v.count,0);
    const label=priced.length?t('Selected subtotal','المجموع المحدد')+' · '+priced.length+'/'+items.length:t('To buy','للشراء')+' · '+items.length;
    const canAdd=shop===careem&&chosen.length&&canCheck();
    q('.qd-bar').innerHTML='<div><div><small>'+label+'</small>'+(priced.length?'<strong dir="ltr">'+amount(cents)+'</strong>':'')+'</div>'+
      link(stores.get(shop),t('Open ','افتح ')+shop+' ↗','qd-open')+'</div>'+
      (canAdd?button('cart',t('Add selected to Careem basket','أضف المحدد إلى سلة كريم')+' ('+chosen.length+')'):'')+
      '<small>'+(canAdd?t('Adds to your existing basket. Review and pay in Careem.','تُضاف إلى سلتك الحالية. راجع وادفع في كريم.'):footerHint)+'</small>';
  }
  function invalidate(){
    clearTimeout(timer);results.clear();picks.clear();openRow=-1;eta=null;
    q('.qd-fallback').replaceChildren();
  }
  function expire(){
    clearTimeout(timer);
    let changed=false;
    if(eta&&Date.parse(eta.validUntil)<=Date.now()){eta=null;changed=true;}
    for(const [i,r] of results)if(Date.parse(r.validUntil)<=Date.now()){
      results.delete(i);picks.delete(i);if(openRow===i)openRow=-1;changed=true;
    }
    if(changed){q('.qd-fallback').replaceChildren();service();list();message(stale);}
    const next=Math.min(...[eta,...results.values()].filter(Boolean).map(r=>Date.parse(r.validUntil)));
    if(Number.isFinite(next))timer=setTimeout(expire,Math.max(10,next-Date.now()+5));
    return changed;
  }
  function cancel(){requestId++;pending?.abort();pending=null;host.removeAttribute('aria-busy');}
  function usePin(lat,lon){
    if(!inUAE(lat,lon)){message(t('Choose a UAE location.','اختر موقعاً في الإمارات.'));return;}
    invalidate();pin={lat,lon};message('');service();list();
  }
  function manualCopy(text){
    const field=document.createElement('textarea');
    field.readOnly=true;field.value=text;field.rows=4;
    field.setAttribute('aria-label',t('Copy shopping text','انسخ نص التسوق'));
    q('.qd-fallback').replaceChildren(field);field.select();field.scrollIntoView({block:'nearest'});
  }
  async function copy(i){
    const text=i==null?items.map((v,n)=>{
      const p=picks.get(n);
      return [v.name,need(v),p&&p.count+' × '+p.name+(p.label?' · '+p.label:'')].filter(Boolean).join(' — ');
    }).join('\n'):items[i].name;
    try{await navigator.clipboard.writeText(text);message(t('Copied','تم النسخ'));}
    catch{manualCopy(text);}
  }
  async function run(action,i){
    if(pending)return;
    const id=++requestId,ctrl=new AbortController();
    const valid=()=>host.isConnected&&id===requestId;
    pending=ctrl;submitting=action==='cart';
    const timeout=setTimeout(()=>ctrl.abort(),action==='search'&&shop===careem?52000:16000);
    host.setAttribute('aria-busy','true');
    const data={action,shop};
    if(action==='cart'||action==='search'||action==='eta')Object.assign(data,pin,{consent:true});
    if(action==='search'){q('.qd-fallback').replaceChildren();data.query=items[i].name;}
    if(action==='cart'){
      data.confirm=true;
      data.items=[...picks.values()].map(p=>({id:p.id,quantity:p.count}));
    }
    const article=i==null?null:q('[data-row="'+i+'"]');
    if(article)article.querySelector('[data-quick=find]').textContent=t('Checking…','جارٍ التحقق…');
    message(t('Checking…','جارٍ التحقق…'));
    try{
      const {user,csrf}=await fetch('/api/account',{signal:ctrl.signal,cache:'no-store'}).then(r=>r.json());
      if(!valid())return;
      if(!user||!csrf)throw {status:401};
      const r=await fetch(endpoint,{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(data)});
      if(!r.ok)throw {status:r.status};
      const result=await r.json();
      if(!valid())return;
      message('');
      if(action==='connect'){
        if(new URL(result.url).origin!=='https://identity.careem.com')throw Error();
        location.assign(result.url);return;
      }
      if(action==='disconnect'){status.connected=false;pin=null;invalidate();}
      else if(action==='cart'){if(result.reviewInCareem!==true)throw Error();invalidate();message(review);}
      else {
        if(result.shop!==shop||result.action!==action||!(Date.parse(result.validUntil)>Date.now()))throw Error();
        if(action==='eta'){
          if(!result.open)invalidate();
          eta=result;
        }else{
          if(!Array.isArray(result.choices))throw Error();
          picks.delete(i);results.set(i,result);openRow=i;
        }
        expire();
      }
    }catch(e){
      if(!valid())return;
      if(action==='search'){results.delete(i);picks.delete(i);openRow=-1;}
      if(action==='eta')eta=null;
      if(action==='cart')invalidate();
      if(e.status===401||e.status===403||e.status===409){invalidate();pin=null;status.connected=false;if(e.status!==409)status.signedIn=false;}
      message(action==='cart'?t('Check the Careem basket before trying again.','راجع سلة كريم قبل المحاولة مجدداً.'):errorText(e));
      if(article)q('.qd-message').scrollIntoView({block:'nearest'});
    }finally{
      clearTimeout(timeout);
      if(valid()){
        pending=null;submitting=false;host.removeAttribute('aria-busy');service();list();
        if(action==='cart')q('.qd-message').scrollIntoView({block:'nearest'});
      }
    }
  }
  host.onclick=event=>{
    const target=event.target.closest('[data-quick]');
    if(!target||submitting)return;
    const a=target.dataset.quick;
    if(a==='back')return;
    if(a==='shop'){
      const next=shops[Number(target.dataset.store)];
      if(next===shop)return;
      cancel();invalidate();shop=next;select(shop);message('');service();list();return;
    }
    if(a==='reset'){cancel();invalidate();pin=null;message('');service();list();return;}
    if(pending||expire())return;
    if(a==='login'){login();return;}
    if(a==='gps'){
      const id=++requestId;
      const denied=()=>{if(host.isConnected&&id===requestId)message(t('Location unavailable. Enter coordinates or open the store.','الموقع غير متاح. أدخل الإحداثيات أو افتح المتجر.'));};
      if(!navigator.geolocation)return denied();
      message(t('Finding location…','جارٍ تحديد الموقع…'));
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(host.isConnected&&id===requestId)usePin(Number(coords.latitude.toFixed(5)),Number(coords.longitude.toFixed(5)));
      },denied,{enableHighAccuracy:true,timeout:10000});
      return;
    }
    if(a==='manual'){++requestId;usePin(...[...host.querySelectorAll('.qd-pin input')].map(el=>Number(el.value)));return;}
    if(a==='copy'){void copy();return;}
    if(['connect','disconnect','eta','cart'].includes(a)){
      if(a==='cart'&&(!picks.size||!confirm(t('Add these packs to your existing Careem basket? No order will be placed.','إضافة هذه العبوات إلى سلة كريم الحالية؟ لن يتم إرسال طلب.')+'\n'+
        [...picks.values()].map(p=>p.count+' × '+p.name+(p.label?' · '+p.label:'')).join('\n'))))return;
      if(a==='cart'&&expire())return;
      void run(a);return;
    }
    const article=target.closest('[data-row]'),i=Number(article.dataset.row);
    if(a==='name'){void copy(i);return;}
    if(a==='refresh'||(a==='find'&&!results.has(i))){void run('search',i);return;}
    if(a==='find')openRow=openRow===i?-1:i;
    if(a==='pick'){
      const el=target.closest('[data-option]'),input=el.querySelector('input');
      if(!input.reportValidity())return;
      const p=results.get(i)?.choices[Number(el.dataset.option)];
      if(!p)return;
      picks.set(i,{...p,count:input.valueAsNumber});openRow=-1;
    }
    if(a==='remove')picks.delete(i);
    q('.qd-fallback').replaceChildren();
    list();
  };
  service();list();
  if(location.hash.endsWith('/cancelled'))message(t('Careem was not connected.','لم يتم ربط كريم.'));
  if(location.hash.startsWith('#quick-delivery/'))history.replaceState(null,'','#quick-delivery');
  fetch(endpoint,{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(data=>{
    if(host.isConnected){status=data;service();list();}
  }).catch(()=>{ /* Store links and copying remain available. */ });
  window.addEventListener('focus',expire);
  return ()=>{cancel();invalidate();window.removeEventListener('focus',expire);host.onclick=null;};
}
