// Make a same-origin POST from a loaded document so the Strict session cookie
// is never relaxed for the external redirect.
(async()=>{
  const params=new URLSearchParams(location.search);
  history.replaceState(null,'',location.pathname);
  let ok=false;
  try{
    if(params.has('code')&&params.has('state')&&!params.has('error')){
      const {csrf}=await fetch('/api/account',{cache:'no-store'}).then(r=>r.json());
      if(csrf){
        const response=await fetch('/api/quick-delivery',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
          body:JSON.stringify({shop:'Careem Quik',action:'callback',code:params.get('code'),state:params.get('state')})});
        ok=response.ok&&(await response.json()).connected===true;
      }
    }
  }catch{}
  location.replace('/#quick-delivery'+(ok?'/careem':'/cancelled'));
})();
