// Translate interface labels, never change recipe data, input values, or account data.
(()=>{
 const storageKey='mealday.locale.v1';
 let ar=false;
 try{ar=localStorage.getItem(storageKey)==='ar';}catch{}
 const dictionary={
 'Home':'الرئيسية','Plan':'الخطة','Kitchen':'المطبخ','Shop':'التسوق','Profile':'حسابي','Shopping':'التسوق','Meals':'الوجبات','Settings':'الإعدادات','Your account':'حسابك','Hi there':'أهلاً بك','Signed in':'تم تسجيل الدخول','Guest':'زائر','Any supermarket':'أي متجر','Any store':'أي متجر','App':'التطبيق','Rate Mealday':'تقييم Mealday','Request a feature':'اقتراح ميزة','Language':'اللغة','Reset saved meals':'مسح الوجبات المحفوظة','Clear your favourites list':'مسح قائمة المفضلة','Reset suggested meal history':'مسح سجل الوجبات المقترحة','Get fresh meal suggestions':'الحصول على اقتراحات جديدة','Notifications':'الإشعارات','Weekly plan reminder':'تذكير بالخطة الأسبوعية','Grocery reminder':'تذكير بالتسوق','Choose a day and time for your calendar':'اختر يوماً ووقتاً للتقويم','Support':'الدعم','Share Mealday':'مشاركة Mealday','Contact us':'تواصل معنا','Manage subscription':'إدارة الاشتراك','Legal':'المعلومات القانونية','Privacy policy':'سياسة الخصوصية','Terms of service':'شروط الخدمة','Account':'الحساب','Account & sync':'الحساب والمزامنة','Sign in':'تسجيل الدخول','Plan preferences':'تفضيلات الخطة','Recipe library':'مكتبة الوصفات','Download kitchen backup':'تنزيل نسخة احتياطية للمطبخ','Reset this kitchen':'إعادة ضبط المطبخ','Delete my account':'حذف حسابي','Edit your name':'تعديل الاسم','App language':'لغة التطبيق','Choose your language':'اختر لغتك','Close':'إغلاق','Done':'تم','Back':'رجوع','Next':'التالي','Continue':'متابعة','Save':'حفظ','Cancel':'إلغاء','Remove':'حذف','Edit':'تعديل','Try again':'إعادة المحاولة',
 'Dubai':'دبي','Abu Dhabi':'أبوظبي','Sharjah':'الشارقة','Ajman':'عجمان','Fujairah':'الفجيرة','Ras Al Khaimah':'رأس الخيمة','Umm Al Quwain':'أم القيوين',
 'Today’s meal':'وجبة اليوم','Suggested for you':'اقتراح لك','My week':'أسبوعي','My week ›':'أسبوعي ‹','Quick actions':'اختصارات','Groceries':'المشتريات','Pantry':'المؤونة','Saved':'المحفوظات','For you':'مقترحات لك','View recipe':'عرض الوصفة','Search recipes':'البحث عن وصفة','See all':'عرض الكل','Breakfast':'الفطور','Lunch':'الغداء','Dinner':'العشاء','Suhoor':'السحور','Iftar':'الإفطار','Plan week':'خطّط لأسبوعك','Checkout total':'إجمالي الدفع','Weekly estimate':'التكلفة الأسبوعية المقدّرة','Weekly grocery estimate':'تقدير مشتريات الأسبوع','Partial basket':'سلة جزئية','My kitchen':'مطبخي','At home':'في المنزل','Don’t like':'لا أحب','Find a dinner':'اختر عشاءً','Cooking history':'سجل الطهي','Scan a meal':'مسح وجبة','Fridge photo':'صورة الثلاجة','Find an ingredient':'ابحث عن مكوّن','Add amounts to deduct them from your grocery list.':'أضف الكميات لخصمها من قائمة مشترياتك.','Select ingredients. Add amounts if you know them.':'اختر المكونات وأضف الكميات إن كنت تعرفها.','Select ingredients to leave out of new plans and swap suggestions.':'حدّد المكونات التي تريد استبعادها من الخطط والبدائل.','Set amount':'تحديد الكمية','Amount not set':'لم تُحدد الكمية','Add without amount':'إضافة بدون كمية','Expiry date (optional)':'تاريخ الانتهاء (اختياري)','Expiry reminders':'تذكيرات انتهاء الصلاحية','Check expiry':'تحقق من الصلاحية','Upcoming dates':'تواريخ قادمة','Add alert':'أضف تنبيهاً','Take photo':'التقاط صورة','Choose photo':'اختيار صورة','Find food in your photo':'ابحث عن الطعام في صورتك','Update kitchen':'تحديث المطبخ','Select the food you see, then confirm your stock. The photo stays on this device.':'اختر الأطعمة الظاهرة، ثم أكّد الكميات. تبقى الصورة على هذا الجهاز.','Tap the foods you see. Amounts replace your current stock.':'اختر الأطعمة الظاهرة. ستستبدل الكميات السابقة.','Suggest items on device':'اقتراح المكونات على الجهاز','Rice, eggs, tomatoes…':'أرز، بيض، طماطم…',
 'Weekly budget':'الميزانية الأسبوعية','Budget':'الميزانية','Budget left':'المتبقي','Est. cost':'التكلفة المقدّرة','Over budget':'فوق الميزانية','Est. savings':'التوفير المتوقع','Subtotal':'المجموع الفرعي','Checkout':'الدفع','Weekly grocery budget':'ميزانية المشتريات الأسبوعية','Grocery list':'قائمة المشتريات','This week':'هذا الأسبوع','Shop ingredients':'تسوّق المكونات','Add groceries':'إضافة مشتريات','Uncheck all':'إلغاء التحديد','Fruit & veg':'خضروات وفواكه','Herbs, spices & pantry':'أعشاب وتوابل ومؤونة','Chilled':'مبردات','Vegetables':'خضروات','Refresh prices':'تحديث الأسعار','Checking…':'جارٍ التحقق…','All':'الكل','To buy':'للشراء','Bought':'تم الشراء','Check price':'تحقق من السعر','Prices & product options':'الأسعار وخيارات المنتجات','Compare with my checkout':'مقارنة بمبلغ الدفع','More list options':'خيارات إضافية','Share plan':'مشاركة الخطة','Lock plan':'قفل الخطة','Unlock plan':'فتح الخطة','Move meal':'نقل الوجبة','Meals moved':'تم نقل الوجبات','Rebuild plan':'إعادة التخطيط','Build my week':'خطط لأسبوعي','Weekly reminder':'التذكير الأسبوعي','Weekly grocery budget used':'الميزانية الأسبوعية المستخدمة',
 'Explore recipes':'استكشف الوصفات','Recipe or ingredients':'وصفة أو مكونات','Saved recipes':'وصفات محفوظة','All recipes':'كل الوصفات','All cuisines':'كل المطابخ','All diets':'كل الأنظمة','Show all':'عرض الكل','Recent searches':'عمليات البحث الأخيرة','Clear':'مسح','In your kitchen':'في مطبخك','View':'عرض','Recipe details':'تفاصيل الوصفة','Duration':'المدة','Cuisine':'المطبخ','Servings':'الحصص','Est. per serving':'تقدير لكل حصة','Ingredients':'المكونات','Method':'الطريقة','Nutrition':'التغذية','Protein':'بروتين','Carbs':'كربوهيدرات','Fats':'دهون','Calories · kcal':'سعرات حرارية','Start cooking':'ابدأ الطهي','Resume cooking':'متابعة الطهي','Mark as cooked':'تم الطهي','Your notes':'ملاحظاتك','Swap this meal':'استبدل الوجبة','Report a recipe issue':'إبلاغ عن مشكلة في الوصفة','Cooking mode':'وضع الطهي','Previous':'السابق','Next step':'الخطوة التالية','Recipe':'الوصفة','Finish':'إنهاء','Start timer':'بدء المؤقت','Pause':'إيقاف مؤقت','Resume':'متابعة','Reset':'إعادة ضبط','Free plan':'الخطة المجانية','Open Google Play subscriptions':'فتح اشتراكات Google Play','Purchases are not available in this version. Manage existing subscriptions in Google Play.':'الشراء غير متاح في هذا الإصدار. يمكنك إدارة الاشتراكات الحالية في Google Play.',
 'Get started':'ابدأ','I already have an account':'لدي حساب بالفعل','Continue as guest':'المتابعة كزائر','Sign in to Mealday':'تسجيل الدخول إلى Mealday','Your week,':'أسبوعك،','served up.':'جاهز لك.','Let’s get cooking.':'لنبدأ الطهي.','Plan meals and shop for groceries within your budget.':'خطط لوجباتك وتسوق ضمن ميزانيتك.',
 'Eggs':'بيض','Tomatoes':'طماطم','Onion':'بصل','Potatoes':'بطاطس','Basmati rice':'أرز بسمتي','Fresh milk':'حليب طازج','Plain yogurt':'زبادي سادة','Chicken':'دجاج','Carrots':'جزر','Cucumber':'خيار','Garlic':'ثوم','Bread':'خبز','Lemon':'ليمون','Olive oil':'زيت زيتون','Red lentils':'عدس أحمر','Spinach':'سبانخ','White rice':'أرز أبيض'
 };
 const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 days.forEach((d,i)=>{dictionary[d]=dictionary[d.slice(0,3)]=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'][i];});
 Object.assign(dictionary,{
  'Today':'اليوم','Tomorrow':'غدًا','Past date':'انتهى التاريخ','Loading ingredients…':'جارٍ تحميل المكونات…',
  'Based on dates you entered. Add a calendar alert for reminders when Mealday is closed.':'تعتمد التذكيرات على التواريخ التي أدخلتها. أضف تنبيهًا إلى التقويم ليصلك التذكير عند إغلاق التطبيق.',
  'Enter what you have at home. Only a confirmed amount is deducted from your grocery list.':'أدخل الكمية المتوفرة لديك. تُخصم الكميات المؤكدة فقط من قائمة المشتريات.',
  'Drag or tap to move':'اسحب أو اضغط للنقل','No compatible meal slots this week.':'لا توجد وجبة متوافقة هذا الأسبوع.',
  'Choose another day for this meal type.':'اختر يومًا آخر لهذا النوع من الوجبات.','Unlock your plan to move meals.':'افتح قفل الخطة لنقل الوجبات.',
  'Online catalogue':'الكتالوج الإلكتروني','Price branch':'أسعار الفرع','Est. total':'المجموع التقديري','Est.':'تقديري',
  'Latest available records checked. Cached prices may apply.':'تم التحقق من آخر الأسعار المتاحة. قد تكون بعض الأسعار محفوظة مؤقتًا.',
  'Save amount':'حفظ الكمية','Pantry saved.':'تم حفظ المؤن.','Ingredient removed.':'تمت إزالة المكوّن.',
  'No matching ingredients':'لا توجد مكونات مطابقة','Looking for ingredients…':'جارٍ البحث عن المكونات…',
  'Check each suggestion and enter the amounts.':'راجع المقترحات وأدخل الكميات.','Select the ingredients you see below.':'اختر المكونات التي تراها أدناه.',
  'Arab':'عربي','South Asian':'جنوب آسيوي','UAE mix':'إماراتي متنوع','Cheddar cheese':'جبن شيدر','Plain yogurt':'زبادي سادة',
  'Fresh milk':'حليب طازج','Potatoes':'بطاطس','Bell pepper':'فلفل حلو','Red onion':'بصل أحمر','Onions':'بصل','Lemons':'ليمون',
  'eggs':'بيض','lemons':'ليمون','g':'غ','ml':'مل','slices':'شرائح','pieces':'قطع','cloves':'فصوص','cups':'أكواب',
  'Chop':'التقطيع','Rinse':'الغسل','Mix':'الخلط','Pan cook':'الطهي بالمقلاة','Simmer':'الطهي على نار هادئة','Cover':'التغطية','Roast':'الشوي','Blend':'الخلط بالخلاط','Stir':'التقليب'
 });
 const map=new Map(Object.entries(dictionary));
 function translate(value){
  if(map.has(value))return map.get(value);
  const tr=t=>map.get(t)||t;
  return value.replace(/^\+ (.+)$/,(_,name)=>'+ '+tr(name))
   .replace(/^Total at home \((.+)\)$/,(_,unit)=>'المتوفر في المنزل ('+tr(unit)+')')
   .replace(/^Step (\d+)$/,'الخطوة $1').replace(/^Technique · (.+)$/,(_,name)=>'طريقة الطهي · '+tr(name))
   .replace(/^(\d+) min · (.+)$/,(_,m,t)=>m+' دقيقة · '+t.replace(/^(\d+) servings?$/,'$1 حصة').replace(/^.+$/,tr))
   .replace(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) · (.+)$/,(_,d,slot)=>tr(d)+' · '+tr(slot[0].toUpperCase()+slot.slice(1)))
   .replace(/^\(([\d.]+) (.+) needed\)$/,(_,qty,unit)=>'(المطلوب '+qty+' '+tr(unit)+')')
   .replace(/^(.+) · (Today|Tomorrow|Past date)(.*)$/,(_,name,d,end)=>tr(name)+' · '+tr(d)+end)
   .replace(/^Good (morning|afternoon|evening)(.*)!$/,(_,part,name)=>(part==='morning'?'صباح الخير':'مساء الخير')+name.replace(',','،')+'!')
   .replace(/^Hi, /,'أهلاً، ').replace(/^Shopping at /,'التسوق من ').replace(/^(\d+) ingredients? at home$/,'$1 مكوّن في المنزل')
   .replace(/^(\d+\/\d+) items bought$/,'تم شراء $1').replace(/^(\d+\/\d+) done$/,'اكتمل $1').replace(/^Step (\d+) of (\d+)$/i,'الخطوة $1 من $2')
   .replace(/^(AED [\d.]+) left$/,'المتبقي $1').replace(/^(AED [\d.]+) over$/,'تجاوزت الميزانية بـ $1')
   .replace(/^(\d+) min · (\d+) servings?$/,'$1 دقيقة · $2 حصة').replace(/^(\d+) min$/,'$1 دقيقة').replace(/^Amount \((.+)\)$/,'الكمية ($1)');
 }
 const originals=new WeakMap();
 function localize(root){
  if(!ar||!root.isConnected)return;
  if(root.nodeType===3){
   const parent=root.parentElement;
   if(!parent||parent.closest('script,style,textarea,[contenteditable],.lulu-primary-price,.lulu-total-note,.lulu-pack-info,.basket-buy-quantity,[data-no-translate]'))return;
   if(parent.closest('.grocery-amount')&&document.querySelector('#lulu-price-panel'))return;
   const value=root.nodeValue.trim();if(!value)return;
   const changed=translate(value);
   if(value!==changed){
    if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.textContent;
    originals.set(root,root.nodeValue);root.nodeValue=root.nodeValue.replace(value,()=>changed);
   }
   return;
  }
  if(root.nodeType!==1)return;
  for(const attr of ['placeholder','aria-label','title']){
   const raw=root.getAttribute(attr);
   if(raw&&map.has(raw)){
    if(!originals.has(root))originals.set(root,{});
    originals.get(root)[attr]=raw;root.setAttribute(attr,map.get(raw));
   }
  }
  for(const child of root.childNodes)localize(child);
 }
 const observer=new MutationObserver(records=>{if(ar)for(const r of records)for(const n of r.addedNodes)localize(n);});
 function update(restore=true){
  document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
  if(ar)localize(document.body);
  else if(restore){
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
    const n=walker.currentNode,original=originals.get(n);
    if(!original)continue;
    if(n.nodeType===3)n.nodeValue=original;
    else for(const [attr,v] of Object.entries(original))n.setAttribute(attr,v);
    originals.delete(n);
   }
  }
 }
 window.MealdayLanguages={
  name:()=>ar?'العربية':'English',
  choose(open,dialog,render){
   open('App language','Choose your language','<div class="locale-list" data-no-translate>'+['English','العربية'].map((name,i)=>'<button type="button" data-locale="'+i+'" aria-pressed="'+(ar===!!i)+'" lang="'+(i?'ar':'en')+'">'+name+(ar===!!i?' ✓':'')+'</button>').join('')+'</div>');
   dialog.querySelectorAll('[data-locale]').forEach(b=>b.onclick=()=>{
    ar=b.dataset.locale==='1';try{localStorage.setItem(storageKey,ar?'ar':'en');}catch{}
    dialog.close();update();render();
   });
  },
  manage(open){
   open('Manage subscription','Free plan','<div class="plan-access"><p>Purchases are not available in this version. Manage existing subscriptions in Google Play.</p><a class="button green wide" href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer">Open Google Play subscriptions</a></div>');
  }
 };
 update(false);observer.observe(document.body,{childList:true,subtree:true});
})();
