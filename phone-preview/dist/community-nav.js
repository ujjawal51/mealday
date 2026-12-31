(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const start = () => {
    if(!document.querySelector('#md-community-styles'))document.head.insertAdjacentHTML('beforeend',"<style id=\"md-community-styles\">\n.md-community{padding:0 0 112px!important;max-width:550px;margin:0 auto;color:#261e19}\n.md-community-head{padding:8px 0 18px;margin:0 0 14px}\n.md-community-head h1{font-size:28px!important;font-weight:800!important;letter-spacing:-.8px!important;margin:0!important}\n.md-community-head:after{content:\"\";display:block;width:42px;height:3px;background:#fa5c20;border-radius:4px;margin-top:13px}\n.md-community-tabs{display:flex;gap:7px;overflow:auto;white-space:nowrap;margin:0 0 13px;padding:3px 1px 8px}\n.md-community-tabs .button{border-radius:999px!important;background:#fff!important;border:1px solid #eee5dd!important;color:#655e56!important;font-size:11px!important;padding:7px 12px!important}\n.md-community-tools{display:flex;justify-content:flex-end;margin:-2px 0 9px}\n.md-community-feed{display:grid;gap:13px}\n.md-community-post{background:#fff;border:1px solid #eee5dd!important;border-radius:16px!important;padding:13px;margin:0!important;overflow:hidden;box-shadow:0 2px 9px #261e1908}\n.md-post-author{display:flex;align-items:center;gap:10px;margin-bottom:10px}\n.md-post-avatar{width:39px;height:39px;border:0;border-radius:50%;background:#fff1e7;color:#c7420c;font-weight:800}\n.md-post-byline{display:grid;gap:3px;flex:1}\n.md-post-byline button{border:0;background:none;padding:0;text-align:left;font-weight:750;font-size:13px;color:#261e19}\n.md-post-byline span{font-size:10px;color:#938a82}\n.md-post-menu{border:0;background:transparent;color:#7f746c;font-size:22px}\n.md-post-caption{font-size:14px;line-height:1.5;margin:2px 1px 12px;overflow-wrap:anywhere}\n.md-post-media{margin:0 -13px;background:#f3eee8;overflow:hidden}\n.md-post-media img,.md-post-media video{display:block;width:100%;max-height:460px!important;aspect-ratio:4/4.25;object-fit:cover;border-radius:0!important}\n.md-post-stats{display:flex;justify-content:space-between;padding:10px 2px;border-bottom:1px solid #f0ebe6;color:#8b8179;font-size:11px}\n.md-post-stats span:first-child{color:#dc5748}\n.md-post-actions{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;padding-top:6px}\n.md-post-actions button{border:0;background:transparent;color:#615a53;padding:9px 3px;font-size:12px;font-weight:600}\n.md-post-comments{padding:10px 3px 3px;border-top:1px solid #f2eee9;margin-top:3px}\n.md-community-composer{background:#fff;border:1px solid #eee5dd;border-radius:18px;padding:15px;margin:0 0 14px;box-shadow:0 12px 30px #261e1910}\n.md-composer-title{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}\n.md-composer-close{border:0;background:#faf6f2;border-radius:50%;width:32px;height:32px;font-size:20px}\n.md-community-composer textarea{width:100%;min-height:96px;border:1px solid #eee5dd;border-radius:12px;padding:12px;font:inherit;font-size:14px;background:#fffdfa}\n.md-upload-label{display:block;margin:12px 0 5px;padding:12px;border:1px dashed #e5b49b;border-radius:12px;background:#fffaf6;color:#c7420c;font-size:13px;font-weight:700}\n.md-community-composer input[type=file]{width:100%;font-size:12px}\n.md-community-composer p{font-size:11px;color:#938a82;margin:8px 0 12px}\n.md-community-composer .button{width:100%;background:#c7420c!important;color:#fff!important;border-radius:999px!important;min-height:44px}\n.md-community-fab{position:fixed;right:17px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:5;display:flex;align-items:center;gap:9px;border:0;border-radius:28px;background:#c7420c;color:white;padding:13px 18px;box-shadow:0 6px 20px #8d351e40;font-size:13px;font-weight:750}\n.md-community-more{display:block;width:100%;margin:14px auto;border-radius:999px!important}\n.md-community-loading{padding:25px 10px;text-align:center;color:#7f746c;font-size:13px}\n@media(min-width:761px){.md-community{max-width:620px}.md-post-media img,.md-post-media video{aspect-ratio:16/10}}\n</style>");
    const nav=document.querySelector('.nav'),screen=document.querySelector('#screen'),main=document.querySelector('#main');
    const button=nav?.querySelector('[data-view="community"]');
    if(!nav||!screen||!button)return;
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></svg><span>Community</span>';
    let csrf='',busy=false,feedLoading=false,posts=[],nextCursor=null,currentUser=null,isAdmin=false;
    const api=async(path,options={})=>{
      const headers={'Content-Type':'application/json',...(options.headers||{})};
      if(options.method&&options.method!=='GET'&&csrf)headers['x-csrf-token']=csrf;
      const response=await fetch(path,{...options,headers,credentials:'same-origin'});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(data.error||'Something went wrong.');
      return data;
    };
    const toast=message=>{const node=document.querySelector('#toast');if(node){node.textContent=message;setTimeout(()=>{node.textContent='';},3200);}else alert(message);};
    const shell=(heading,sub,body)=>`<section class="md-community"><header class="md-community-head"><h1>${heading}</h1>${sub?`<p>${sub}</p>`:''}</header>${body}</section>`;
    const controls=()=>'<div class="md-community-tabs"><button class="button ghost small" data-community-page="profile">◉ My profile</button><button class="button ghost small" data-community-page="saved">♡ Saved</button><button class="button ghost small" data-community-page="notifications">♧ Activity</button>'+(isAdmin?'<button class="button ghost small" data-community-page="moderation">Moderation</button><button class="button ghost small" data-community-page="hidden">Hidden</button>':'')+'</div>';
    const render=()=>{
      screen.innerHTML=shell('Community','Cook something good. Share the joy.',controls()+`
        <div class="md-community-tools"><button id="community-refresh" class="button ghost small" type="button">↻ Refresh</button></div>
        <form id="community-create" class="md-community-composer" hidden>
          <div class="md-composer-title"><h2>Create a post</h2><button type="button" class="md-composer-close" aria-label="Close composer">×</button></div>
          <textarea id="community-caption" maxlength="1200" placeholder="What did you cook today?"></textarea>
          <label class="md-upload-label" for="community-media">＋ Add a dish photo or video</label>
          <input id="community-media" type="file" accept="image/*,video/mp4,video/webm">
          <p>Images up to 10 MB · Videos up to 50 MB</p>
          <button type="submit" class="button primary">Share with community</button>
        </form>
        <div id="community-feed" class="md-community-feed"><p class="md-community-loading">Loading posts…</p></div>
        <button id="community-more" class="button ghost md-community-more" type="button" hidden>Load more posts</button>
        <button id="community-compose-open" class="md-community-fab" type="button"><span>↗</span> Write a post</button>`);
      document.querySelector('#community-create')?.addEventListener('submit',submitPost);
      document.querySelector('#community-compose-open')?.addEventListener('click',()=>{const form=document.querySelector('#community-create');form.hidden=false;document.querySelector('#community-compose-open').hidden=true;form.querySelector('textarea').focus();});
      document.querySelector('.md-composer-close')?.addEventListener('click',()=>{document.querySelector('#community-create').hidden=true;document.querySelector('#community-compose-open').hidden=false;});
      document.querySelector('#community-refresh')?.addEventListener('click',()=>loadFeed(false));
      document.querySelector('#community-more')?.addEventListener('click',()=>loadFeed(true));
      loadFeed(false);
    };
    const postCard=p=>{
      const id=esc(p._id),author=esc(p.author?.name||'Mealday cook'),caption=esc(p.caption||''),url=esc(p.mediaUrl||''),owner=esc(p.userId||'');
      const media=!url?'':p.mediaType==='video'?'<video controls playsinline preload="metadata" style="width:100%;max-height:420px;object-fit:cover;background:#181818"><source src="'+url+'"></video>':'<img src="'+url+'" alt="Dish shared by '+author+'" loading="lazy" style="width:100%;max-height:420px;object-fit:cover;border-radius:10px">';
      return '<article class="md-community-post"><header class="md-post-author"><button class="md-post-avatar" data-open-profile="'+owner+'" type="button">'+author.slice(0,1).toUpperCase()+'</button><div class="md-post-byline"><button data-open-profile="'+owner+'" type="button">'+author+'</button><span>'+new Date(p.createdAt).toLocaleDateString()+'</span></div>'+(p.userId===currentUser?'<button class="md-post-menu" data-delete="'+id+'" type="button" aria-label="Delete post">⋮</button>':'<button class="md-post-menu" data-report="'+id+'" type="button" aria-label="Report post">⋮</button>')+'</header>'+(caption?'<p class="md-post-caption">'+caption+'</p>':'')+(url?'<div class="md-post-media">'+media+'</div>':'')+'<div class="md-post-stats"><span>♥ '+(p.likeCount||0)+'</span><span>'+(p.commentCount||0)+' comments</span></div><div class="md-post-actions"><button data-like="'+id+'" type="button">'+(p.liked?'♥ Liked':'♡ Like')+'</button><button data-comment="'+id+'" type="button">◯ Comment</button><button data-save="'+id+'" type="button">'+(p.saved?'▣ Saved':'＋ Save')+'</button></div><div id="comments-'+id+'" class="md-post-comments" hidden></div></article>';
    };
    async function loadFeed(append=false){
      const target=document.querySelector('#community-feed'),more=document.querySelector('#community-more');if(!target||feedLoading)return;
      if(append&&!nextCursor)return;
      feedLoading=true;if(more){more.disabled=true;more.textContent='Loading…';}
      try{const data=await api('/api/community/posts'+(append&&nextCursor?'?cursor='+encodeURIComponent(nextCursor):''));posts=append?posts.concat(data.posts||[]):(data.posts||[]);nextCursor=data.next||null;target.innerHTML=posts.length?posts.map(postCard).join(''):'<div style="background:#fff5ec;border-radius:15px;padding:20px"><strong>Be the first to share!</strong><p style="color:#7f746c;margin-top:7px;line-height:1.5">Post a photo of your cooked dish and inspire the Mealday community.</p></div>';if(more)more.hidden=!nextCursor;}
      catch(error){if(!append)target.innerHTML='<p style="color:#7f746c;line-height:1.5">'+esc(error.message)+'</p>';else toast(error.message);if(more)more.hidden=!nextCursor;}
      finally{feedLoading=false;if(more){more.disabled=false;more.textContent='Load more posts';}}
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
        document.querySelector('#community-create').reset();toast('Your post is live!');await loadFeed(false);
      }catch(error){toast(error.message);}
      finally{busy=false;const b=document.querySelector('#community-create button[type=submit]');if(b){b.disabled=false;b.textContent='Share with community';}}
    }
    async function showProfile(id='me'){
      try{
        const data=await api(id==='me'?'/api/community/profile/me':'/api/community/users/'+encodeURIComponent(id));const p=data.profile;
        const own=id==='me';
        screen.innerHTML=shell(esc(p.displayName||'Mealday cook'),'@'+esc(p.username||'cook')+' · '+p.posts+' posts · '+p.followers+' followers · '+p.following+' following',
          (p.avatarUrl?'<img src="'+esc(p.avatarUrl)+'" alt="Profile photo" style="width:76px;height:76px;object-fit:cover;border-radius:50%;margin-bottom:12px">':'')+'<div style="background:white;border:1px solid #eee5dd;border-radius:16px;padding:17px"><p style="line-height:1.6">'+esc(p.bio||'Add a short introduction about your cooking.')+'</p>'+(own?'<form id="profile-edit" style="display:grid;gap:9px;margin-top:16px"><input class="control" name="displayName" maxlength="60" placeholder="Display name" value="'+esc(p.displayName)+'" required><input class="control" name="username" maxlength="24" placeholder="Username" value="'+esc(p.username)+'" required><textarea class="control" name="bio" maxlength="180" placeholder="Your cooking bio">'+esc(p.bio)+'</textarea><input class="control" name="avatarUrl" placeholder="Avatar image URL (optional)" value="'+esc(p.avatarUrl)+'"><button class="button" type="submit">Save profile</button></form>':'<div style="display:flex;gap:8px;margin-top:15px"><button class="button" id="profile-follow" type="button">'+(p.isFollowing?'Following · Unfollow':'Follow')+'</button><button class="button ghost" id="profile-block" type="button">'+(p.blocked?'Unblock':'Block')+'</button></div>')+'</div><h2 style="font-size:19px;margin:18px 0 10px">Posts</h2><div>'+(data.posts?.length?data.posts.map(postCard).join(''):'<p style="color:#7f746c">No posts shared yet.</p>')+'</div><button class="button ghost" data-community-page="home" style="margin-top:14px">Back to feed</button>');
        if(own)document.querySelector('#profile-edit').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const result=await api('/api/community/profile',{method:'PATCH',body:JSON.stringify(Object.fromEntries(f))});toast('Profile saved.');showProfile('me');}catch(err){toast(err.message);}};
        else{
          document.querySelector('#profile-follow').onclick=async()=>{try{const result=await api('/api/community/users/'+encodeURIComponent(id)+'/follow',{method:'POST',body:'{}'});toast(result.following?'Following':'Unfollowed');showProfile(id);}catch(err){toast(err.message);}};
          document.querySelector('#profile-block').onclick=async()=>{if(!confirm('Block or unblock this cook?'))return;try{const result=await api('/api/community/users/'+encodeURIComponent(id)+'/block',{method:'POST',body:'{}'});toast(result.blocked?'User blocked':'User unblocked');showProfile(id);}catch(err){toast(err.message);}};
        }
      }catch(error){toast(error.message);}
    }
    async function showSaved(){
      try{const data=await api('/api/community/saved');screen.innerHTML=shell('Saved posts','Your personal collection of cooking inspiration.','<div id="saved-feed">'+(data.posts?.length?data.posts.map(postCard).join(''):'<p style="color:#7f746c">No saved posts yet. Tap Save on a post to keep it here.</p>')+'</div><button class="button ghost" data-community-page="home">Back to feed</button>');}
      catch(error){toast(error.message);}
    }
    async function showNotifications(){
      try{const data=await api('/api/community/notifications');const rows=data.notifications||[];screen.innerHTML=shell('Notifications','Updates from cooks in your community.','<div style="background:white;border:1px solid #eee5dd;border-radius:15px;padding:12px">'+(rows.length?rows.map(n=>'<p style="padding:11px 4px;border-bottom:1px solid #eee5dd;font-size:13px"><b>'+esc(n.actor?.name||'A cook')+'</b> '+(n.type==='follow'?'started following you.':n.type==='like'?'liked your post.':'commented on your post.')+'<small style="display:block;color:#8a817a;margin-top:4px">'+new Date(n.createdAt).toLocaleString()+'</small></p>').join(''):'<p style="color:#7f746c;padding:12px">No notifications yet.</p>')+'</div><button class="button ghost" id="notifications-read" style="margin-top:12px">Mark all as read</button> <button class="button ghost" data-community-page="home">Back to feed</button>');document.querySelector('#notifications-read').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{await api('/api/community/notifications/read',{method:'POST',body:'{}'});button.textContent='All caught up';toast('Activity marked as read.');}catch(err){button.disabled=false;toast(err.message);}};}
      catch(error){toast(error.message);}
    }
    async function showModeration(){
      try{const data=await api('/api/community/admin/reports');screen.innerHTML=shell('Moderation','Review reported posts and keep the cooking community safe.',controls()+'<div style="display:grid;gap:10px">'+(data.reports?.length?data.reports.map(r=>'<article style="background:white;border:1px solid #eee5dd;border-radius:14px;padding:13px"><b>Reason: '+esc(r.reason)+'</b><p style="font-size:12px;color:#7f746c;margin:7px 0">'+esc(r.details||'No additional details')+'</p><div style="display:flex;gap:7px;flex-wrap:wrap"><button class="button small" data-moderate="'+esc(r._id)+'" data-action="hide">Hide post</button><button class="button ghost small" data-moderate="'+esc(r._id)+'" data-action="dismiss">Dismiss</button></div></article>').join(''):'<p style="color:#7f746c">No open reports. Good work!</p>')+'</div><button class="button ghost" data-community-page="home" style="margin-top:14px">Back to feed</button>');}
      catch(error){toast(error.message);}
    }
    async function showHidden(){
      try{const data=await api('/api/community/admin/hidden');screen.innerHTML=shell('Hidden posts','Review and restore posts that moderators have hidden.','<div style="display:grid;gap:10px">'+(data.posts?.length?data.posts.map(p=>'<article style="background:white;border:1px solid #eee5dd;border-radius:14px;padding:13px"><b>'+esc(p.author?.name||'Cook')+'</b><p style="font-size:13px;margin:8px 0">'+esc(p.caption||'Media post')+'</p><button class="button small" data-restore="'+esc(p._id)+'">Restore post</button></article>').join(''):'<p style="color:#7f746c">No hidden posts.</p>')+'</div><button class="button ghost" data-community-page="home" style="margin-top:14px">Back to feed</button>');}
      catch(error){toast(error.message);}
    }
    screen.addEventListener('click',async event=>{
      const page=event.target.closest('[data-community-page]');if(page){const v=page.dataset.communityPage;if(v==='profile')showProfile();else if(v==='saved')showSaved();else if(v==='notifications')showNotifications();else if(v==='moderation')showModeration();else if(v==='hidden')showHidden();else render();return;}
      const profile=event.target.closest('[data-open-profile]');if(profile){showProfile(profile.dataset.openProfile);return;}
      const like=event.target.closest('[data-like]'),save=event.target.closest('[data-save]'),comment=event.target.closest('[data-comment]'),report=event.target.closest('[data-report]'),del=event.target.closest('[data-delete]'),moderate=event.target.closest('[data-moderate]'),restore=event.target.closest('[data-restore]');
      if(like){like.disabled=true;const card=like.closest('.md-community-post'),stat=card?.querySelector('.md-post-stats span:first-child'),wasLiked=like.textContent.includes('Liked'),oldCount=Number.parseInt(stat?.textContent.replace(/[^0-9]/g,'' )||'0',10)||0;like.textContent=wasLiked?'♡ Like':'♥ Liked';if(stat)stat.textContent='♥ '+Math.max(0,oldCount+(wasLiked?-1:1));try{const data=await api('/api/community/posts/'+encodeURIComponent(like.dataset.like)+'/like',{method:'POST',body:'{}'});like.textContent=data.liked?'♥ Liked':'♡ Like';if(stat)stat.textContent='♥ '+data.likeCount;}catch(error){like.textContent=wasLiked?'♥ Liked':'♡ Like';if(stat)stat.textContent='♥ '+oldCount;toast(error.message);}finally{like.disabled=false;}}
      if(save){save.disabled=true;try{const data=await api('/api/community/posts/'+encodeURIComponent(save.dataset.save)+'/save',{method:'POST',body:'{}'});save.textContent=data.saved?'▣ Saved':'＋ Save';}catch(error){toast(error.message);}finally{save.disabled=false;}}
      if(report){const reason=prompt('Report reason: spam, harassment, misleading, inappropriate, other','inappropriate');if(reason){try{await api('/api/community/posts/'+encodeURIComponent(report.dataset.report)+'/report',{method:'POST',body:JSON.stringify({reason})});toast('Report sent to moderators.');}catch(error){toast(error.message);}}}
      if(del&&confirm('Delete your post? This cannot be undone.')){try{await api('/api/community/posts/'+encodeURIComponent(del.dataset.delete),{method:'DELETE'});toast('Post deleted.');await loadFeed(false);}catch(error){toast(error.message);}}
      if(restore){try{await api('/api/community/admin/posts/'+encodeURIComponent(restore.dataset.restore)+'/restore',{method:'POST',body:'{}'});toast('Post restored.');showHidden();}catch(error){toast(error.message);}}
      if(moderate){try{await api('/api/community/admin/reports/'+encodeURIComponent(moderate.dataset.moderate),{method:'PATCH',body:JSON.stringify({action:moderate.dataset.action})});toast('Report reviewed.');showModeration();}catch(error){toast(error.message);}}
      if(comment){
        const id=comment.dataset.comment,box=document.querySelector('#comments-'+CSS.escape(id));box.hidden=!box.hidden;
        if(!box.hidden){try{const data=await api('/api/community/posts/'+encodeURIComponent(id)+'/comments');box.innerHTML=(data.comments||[]).map(c=>'<p style="font-size:12px;padding:7px 0;border-bottom:1px solid #eee5dd"><b>'+esc(c.user?.name||'Cook')+'</b> '+esc(c.text)+'</p>').join('')+'<form data-comment-form="'+esc(id)+'" style="display:flex;gap:6px;margin-top:8px"><input maxlength="500" required placeholder="Write a comment…" style="flex:1;min-width:0;border:1px solid #eee5dd;border-radius:8px;padding:8px"><button class="button small" type="submit">Send</button></form>';}catch(error){box.textContent=error.message;}}
      }
    });
    screen.addEventListener('submit',async event=>{
      const form=event.target.closest('[data-comment-form]');if(!form)return;
      event.preventDefault();const input=form.querySelector('input');
      try{await api('/api/community/posts/'+encodeURIComponent(form.dataset.commentForm)+'/comments',{method:'POST',body:JSON.stringify({text:input.value})});toast('Comment added.');const box=form.closest('.md-post-comments');const rows=await api('/api/community/posts/'+encodeURIComponent(form.dataset.commentForm)+'/comments');box.innerHTML=(rows.comments||[]).map(c=>'<p style="font-size:12px;padding:7px 0;border-bottom:1px solid #eee5dd"><b>'+esc(c.user?.name||'Cook')+'</b> '+esc(c.text)+'</p>').join('')+'<form data-comment-form="'+esc(form.dataset.commentForm)+'" style="display:flex;gap:6px;margin-top:8px"><input maxlength="500" required placeholder="Write a comment…" style="flex:1;min-width:0;border:1px solid #eee5dd;border-radius:8px;padding:8px"><button class="button small" type="submit">Send</button></form>';const trigger=screen.querySelector('[data-comment="'+CSS.escape(form.dataset.commentForm)+'"]');if(trigger){const card=trigger.closest('.md-community-post');const count=card?.querySelector('.md-post-stats span:last-child');if(count)count.textContent=((Number.parseInt(count.textContent,10)||0)+1)+' comments';}}catch(error){toast(error.message);}
    });
    button.addEventListener('click',async()=>{
      document.body.dataset.view='community';nav.querySelectorAll('button').forEach(b=>{const active=b===button;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
      try{const account=await fetch('/api/account',{credentials:'same-origin'}).then(r=>r.json());csrf=account.csrf||'';currentUser=account.user?.id||null;if(!account.user){screen.innerHTML='<section style="padding:35px 12px"><h1>Join the Mealday Community</h1><p style="color:#7f746c;line-height:1.6;margin:12px 0 20px">Sign in to share your dishes and join the conversation.</p><button class="button" id="community-login">Go to sign in</button></section>';document.querySelector('#community-login').onclick=()=>location.hash='#login';return;}const status=await api('/api/community/session');isAdmin=!!status.admin;render();}
      catch(error){screen.textContent=error.message;}
      main?.focus({preventScroll:true});
    });
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,0),{once:true});else setTimeout(start,0);
})();