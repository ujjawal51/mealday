(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const start = () => {
    const nav=document.querySelector('.nav'),screen=document.querySelector('#screen'),main=document.querySelector('#main');
    const button=nav?.querySelector('[data-view="community"]');
    if(!nav||!screen||!button)return;
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';
    let csrf='',busy=false,posts=[];
    const api=async(path,options={})=>{
      const headers={'Content-Type':'application/json',...(options.headers||{})};
      if(options.method&&options.method!=='GET'&&csrf)headers['x-csrf-token']=csrf;
      const response=await fetch(path,{...options,headers,credentials:'same-origin'});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(data.error||'Something went wrong.');
      return data;
    };
    const toast=message=>{const node=document.querySelector('#toast');if(node){node.textContent=message;setTimeout(()=>{node.textContent='';},3200);}else alert(message);};
    const render=()=>{
      screen.innerHTML=`
        <section style="padding:22px 2px 30px">
          <p style="color:#c7420c;font-weight:800;letter-spacing:.12em;font-size:11px">MEALDAY COMMUNITY</p>
          <h1 style="font-size:32px;line-height:1.1;margin:8px 0">Real food. Real people.</h1>
          <p style="color:#7f746c;line-height:1.55;margin-bottom:20px">Share what you cooked, learn from home cooks and save fresh inspiration.</p>
          <form id="community-create" style="background:white;border:1px solid #eee5dd;border-radius:18px;padding:15px;margin-bottom:22px">
            <h2 style="font-size:18px;margin-bottom:12px">Share your cooking</h2>
            <label style="display:block;font-size:12px;font-weight:700;margin-bottom:7px" for="community-caption">Caption</label>
            <textarea id="community-caption" maxlength="1200" placeholder="What did you cook today?" style="width:100%;min-height:78px;border:1px solid #eee5dd;border-radius:10px;padding:11px;font:inherit;resize:vertical"></textarea>
            <label style="display:block;font-size:12px;font-weight:700;margin:12px 0 7px" for="community-media">Add a dish photo or video</label>
            <input id="community-media" type="file" accept="image/*,video/mp4,video/webm" style="width:100%;font-size:12px">
            <p style="font-size:11px;color:#8a817a;margin:8px 0 13px">Images up to 10 MB · Videos up to 50 MB</p>
            <button type="submit" class="button" style="width:100%">Post to Community</button>
          </form>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 style="font-size:21px">Community feed</h2><button id="community-refresh" class="button ghost small" type="button">Refresh</button></div>
          <div id="community-feed"><p style="color:#7f746c">Loading posts…</p></div>
        </section>`;
      document.querySelector('#community-create')?.addEventListener('submit',submitPost);
      document.querySelector('#community-refresh')?.addEventListener('click',loadFeed);
      loadFeed();
    };
    const postCard=p=>{
      const id=esc(p._id),author=esc(p.author?.name||'Mealday cook'),caption=esc(p.caption||''),url=esc(p.mediaUrl||'');
      const media=p.mediaType==='video'?'<video controls playsinline preload="metadata" style="width:100%;max-height:420px;object-fit:cover;background:#181818"><source src="'+url+'"></video>':'<img src="'+url+'" alt="Dish shared by '+author+'" loading="lazy" style="width:100%;max-height:420px;object-fit:cover;border-radius:10px">';
      return '<article style="background:white;border:1px solid #eee5dd;border-radius:16px;padding:12px;margin-bottom:13px"><div style="display:flex;align-items:center;gap:9px;margin-bottom:10px"><div style="width:34px;height:34px;border-radius:50%;background:#fff1e7;display:grid;place-items:center;font-weight:800;color:#c7420c">'+author.slice(0,1).toUpperCase()+'</div><div style="font-size:13px;font-weight:750">'+author+'<div style="font-size:10px;color:#8a817a;font-weight:400">'+new Date(p.createdAt).toLocaleDateString()+'</div></div></div>'+(url?media:'')+(caption?'<p style="font-size:13px;line-height:1.5;margin:10px 1px">'+caption+'</p>':'')+'<div style="display:flex;align-items:center;gap:12px;margin-top:11px"><button data-like="'+id+'" class="button ghost small" type="button">'+(p.liked?'♥ Liked':'♡ Like')+' · '+(p.likeCount||0)+'</button><button data-comment="'+id+'" class="button ghost small" type="button">Comment · '+(p.commentCount||0)+'</button></div><div id="comments-'+id+'" hidden style="margin-top:10px"></div></article>';
    };
    async function loadFeed(){
      const target=document.querySelector('#community-feed');if(!target)return;
      try{const data=await api('/api/community/posts');posts=data.posts||[];target.innerHTML=posts.length?posts.map(postCard).join(''):'<div style="background:#fff5ec;border-radius:15px;padding:20px"><strong>Be the first to share!</strong><p style="color:#7f746c;margin-top:7px;line-height:1.5">Post a photo of your cooked dish and inspire the Mealday community.</p></div>';}
      catch(error){target.innerHTML='<p style="color:#7f746c;line-height:1.5">'+esc(error.message)+'</p>';}
    }
    async function submitPost(event){
      event.preventDefault();if(busy)return;
      const file=document.querySelector('#community-media').files[0],caption=document.querySelector('#community-caption').value.trim();
      if(!file&&!caption)return toast('Add a photo/video or write a caption.');
      if(file&&file.size>(file.type.startsWith('video/')?50000000:10000000))return toast('This file is too large.');
      busy=true;const submit=document.querySelector('#community-create button[type=submit]');submit.disabled=true;submit.textContent='Uploading…';
      try{
        let mediaUrl='',mediaType='image';
        if(file){
          mediaType=file.type.startsWith('video/')?'video':'image';
          const signed=await api('/api/community/upload-signature',{method:'POST',body:JSON.stringify({mediaType})});
          const form=new FormData();form.append('file',file);form.append('api_key',signed.apiKey);form.append('timestamp',String(signed.timestamp));form.append('folder',signed.folder);form.append('signature',signed.signature);
          const uploaded=await fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(signed.cloudName)+'/'+signed.resourceType+'/upload',{method:'POST',body:form});
          const result=await uploaded.json();if(!uploaded.ok)throw Error(result.error?.message||'Media upload failed.');
          mediaUrl=result.secure_url;
        }
        await api('/api/community/posts',{method:'POST',body:JSON.stringify({caption,mediaUrl,mediaType})});
        document.querySelector('#community-create').reset();toast('Your post is live!');await loadFeed();
      }catch(error){toast(error.message);}
      finally{busy=false;const b=document.querySelector('#community-create button[type=submit]');if(b){b.disabled=false;b.textContent='Post to Community';}}
    }
    screen.addEventListener('click',async event=>{
      const like=event.target.closest('[data-like]'),comment=event.target.closest('[data-comment]');
      if(like){like.disabled=true;try{const data=await api('/api/community/posts/'+encodeURIComponent(like.dataset.like)+'/like',{method:'POST',body:'{}'});like.textContent=(data.liked?'♥ Liked':'♡ Like')+' · '+data.likeCount;}catch(error){toast(error.message);}finally{like.disabled=false;}}
      if(comment){
        const id=comment.dataset.comment,box=document.querySelector('#comments-'+CSS.escape(id));box.hidden=!box.hidden;
        if(!box.hidden){try{const data=await api('/api/community/posts/'+encodeURIComponent(id)+'/comments');box.innerHTML=(data.comments||[]).map(c=>'<p style="font-size:12px;padding:7px 0;border-bottom:1px solid #eee5dd"><b>'+esc(c.user?.name||'Cook')+'</b> '+esc(c.text)+'</p>').join('')+'<form data-comment-form="'+esc(id)+'" style="display:flex;gap:6px;margin-top:8px"><input maxlength="500" required placeholder="Write a comment…" style="flex:1;min-width:0;border:1px solid #eee5dd;border-radius:8px;padding:8px"><button class="button small" type="submit">Send</button></form>';}catch(error){box.textContent=error.message;}}
      }
    });
    screen.addEventListener('submit',async event=>{
      const form=event.target.closest('[data-comment-form]');if(!form)return;
      event.preventDefault();const input=form.querySelector('input');
      try{await api('/api/community/posts/'+encodeURIComponent(form.dataset.commentForm)+'/comments',{method:'POST',body:JSON.stringify({text:input.value})});toast('Comment added.');const box=form.parentElement;const data=await api('/api/community/posts/'+encodeURIComponent(form.dataset.commentForm)+'/comments');box.innerHTML=(data.comments||[]).map(c=>'<p style="font-size:12px;padding:7px 0;border-bottom:1px solid #eee5dd"><b>'+esc(c.user?.name||'Cook')+'</b> '+esc(c.text)+'</p>').join('');}catch(error){toast(error.message);}
    });
    button.addEventListener('click',async()=>{
      document.body.dataset.view='community';nav.querySelectorAll('button').forEach(b=>{const active=b===button;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
      try{const account=await fetch('/api/account',{credentials:'same-origin'}).then(r=>r.json());csrf=account.csrf||'';if(!account.user){screen.innerHTML='<section style="padding:35px 12px"><h1>Join the Mealday Community</h1><p style="color:#7f746c;line-height:1.6;margin:12px 0 20px">Sign in to share your dishes and join the conversation.</p><button class="button" id="community-login">Go to sign in</button></section>';document.querySelector('#community-login').onclick=()=>location.hash='#login';return;}render();}
      catch(error){screen.textContent=error.message;}
      main?.focus({preventScroll:true});
    });
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();