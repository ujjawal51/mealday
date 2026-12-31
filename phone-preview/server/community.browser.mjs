import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const dialogs=[];
 page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
 const avatarUrl='https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/avatar.jpg';
 let posts=[{
  _id:'post-1',userId:'u2',
  author:{id:'u2',name:'Home Cook',avatar:avatarUrl},
  caption:'My homemade biryani',
  mediaUrl:'https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/biryani.jpg',
  mediaType:'image',createdAt:new Date().toISOString(),
  liked:false,saved:false,likeCount:2,commentCount:0
 }];
 let comments=[],following=false,reported=false,uploaded=false,profileSaved=false,moderated=false,restored=false,edited=false,commentDeleted=false,unread=1;
 let reportPayload=null,deletedFromProfile=false;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
  if(url.hostname==='mealday.test'&&path==='/'){
   return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><main id="main" tabindex="-1"><div id="screen"></div></main><nav class="nav"><button data-view="community">Community</button></nav><div id="toast"></div></body></html>'});
  }
  if(url.hostname==='api.cloudinary.com'){
   uploaded=true;return route.fulfill({json:{secure_url:'https://res.cloudinary.com/demo/image/upload/v2/mealday/community/u1/test-dish.png',public_id:'mealday/community/u1/test-dish'}});
  }
  if(url.hostname==='res.cloudinary.com'){
   return route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=','base64')});
  }
  if(url.hostname!=='mealday.test')return route.continue();
  const body=route.request().postDataJSON?.()||{};
  const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/api/account'&&method==='GET')return reply({user:{id:'u1',email:'tester@example.com'},csrf:'test-csrf'});
  if(path==='/api/community/session'&&method==='GET')return reply({admin:true,unreadCount:unread});
  if(path==='/api/community/profile/me'&&method==='GET'){
   return reply({admin:true,profile:{_id:'u1',username:'tester',displayName:'Test Cook',bio:'I love cooking',avatarUrl:'',followers:2,following:1,posts:posts.filter(p=>p.userId==='u1').length},posts:posts.filter(p=>p.userId==='u1')});
  }
  if(path==='/api/community/profile'&&method==='PATCH'){
   profileSaved=true;
   for(const c of comments)if(c.user?.id==='u1')c.user.name=body.displayName;
   return reply({profile:{_id:'u1',username:body.username,displayName:body.displayName,bio:body.bio,avatarUrl:body.avatarUrl||''}});
  }
  if(path==='/api/community/upload-signature'&&method==='POST')return reply({cloudName:'demo',apiKey:'test-key',timestamp:123,folder:'mealday/community/u1',signature:'test-signature',resourceType:'image'});
  if(path==='/api/community/posts'&&method==='GET'){
   if(url.searchParams.has('cursor'))return reply({posts:[],next:null});
   return reply({posts,next:'cursor-1'});
  }
  if(path==='/api/community/posts'&&method==='POST'){
   const post={_id:'new-post-'+(posts.length+1),userId:'u1',author:{id:'u1',name:'Test Cook',avatar:''},caption:body.caption,mediaUrl:body.mediaUrl,mediaType:body.mediaType,createdAt:new Date().toISOString(),liked:false,saved:false,likeCount:0,commentCount:0};
   posts.unshift(post);return reply({post},201);
  }
  const singleMatch=path.match(/^\/api\/community\/posts\/([\w-]+)$/);
  if(singleMatch&&method==='GET'){
   const found=posts.find(p=>p._id===singleMatch[1]);
   return found?reply({post:found}):reply({error:'Post not found.'},404);
  }
  if(singleMatch&&method==='PATCH'){
   const found=posts.find(p=>p._id===singleMatch[1]);
   if(!found||found.userId!=='u1')return reply({error:'Not yours.'},404);
   edited=true;found.caption=body.caption;found.editedAt=new Date().toISOString();
   return reply({post:found});
  }
  if(singleMatch&&method==='DELETE'){
   const idx=posts.findIndex(p=>p._id===singleMatch[1]);
   if(idx<0)return reply({error:'Not found'},404);
   if(posts[idx].userId==='u1')deletedFromProfile=true;
   posts.splice(idx,1);
   return reply({ok:true});
  }
  const commentDelMatch=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments\/([\w-]+)$/);
  if(commentDelMatch&&method==='DELETE'){
   comments=comments.filter(c=>c._id!==commentDelMatch[2]);
   commentDeleted=true;
   const target=posts.find(p=>p._id===commentDelMatch[1]);
   if(target)target.commentCount=comments.length;
   return reply({ok:true,commentCount:comments.length});
  }
  if(path==='/api/community/posts/post-1/like'&&method==='POST'){const p=posts.find(x=>x._id==='post-1');p.liked=!p.liked;p.likeCount+=p.liked?1:-1;return reply({liked:p.liked,likeCount:p.likeCount});}
  if(path==='/api/community/posts/post-1/save'&&method==='POST'){const p=posts.find(x=>x._id==='post-1');p.saved=!p.saved;return reply({saved:p.saved});}
  if(path==='/api/community/posts/post-1/comments'&&method==='GET')return reply({comments});
  if(path==='/api/community/posts/post-1/comments'&&method==='POST'){
   const rec={_id:'c-'+Date.now(),postId:'post-1',user:{id:'u1',name:'Test Cook',avatar:''},text:body.text,createdAt:new Date().toISOString()};
   comments.push(rec);const p=posts.find(x=>x._id==='post-1');p.commentCount=comments.length;
   return reply({comment:rec,commentCount:comments.length},201);
  }
  if(path==='/api/community/posts/post-1/report'&&method==='POST'){reported=true;reportPayload=body;return reply({reported:true},201);}
  if(path==='/api/community/users/u2'&&method==='GET')return reply({profile:{_id:'u2',username:'homecook',displayName:'Home Cook',bio:'Everyday meals',followers:4,following:3,posts:1,isFollowing:following,blocked:false},posts:posts.filter(p=>p.userId==='u2')});
  if(path==='/api/community/users/u2/follow'&&method==='POST'){following=!following;return reply({following,followers:5});}
  if(path==='/api/community/users/u2/block'&&method==='POST')return reply({blocked:true});
  if(path==='/api/community/saved'&&method==='GET')return reply({posts:posts.filter(p=>p.saved),next:null});
  if(path==='/api/community/notifications'&&method==='GET')return reply({unreadCount:unread,notifications:[{_id:'n1',actor:{id:'u2',name:'Home Cook',avatar:avatarUrl},type:'like',postId:'post-1',readAt:unread?null:new Date().toISOString(),createdAt:new Date().toISOString()}]});
  if(path==='/api/community/notifications/read'&&method==='POST'){unread=0;return reply({ok:true});}
  if(path==='/api/community/admin/reports'&&method==='GET')return reply({reports:moderated?[]:[{_id:'r1',postId:'post-1',reason:'inappropriate',details:'Test report',post:{_id:'post-1',author:{id:'u2',name:'Home Cook',avatar:avatarUrl},caption:'Reported biryani preview',mediaUrl:'https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/biryani.jpg',mediaType:'image',status:'published',createdAt:new Date().toISOString()}}]});
  if(path==='/api/community/admin/reports/r1'&&method==='PATCH'){moderated=true;return reply({ok:true});}
  if(path==='/api/community/admin/hidden'&&method==='GET')return reply({posts:[{_id:'hidden-1',author:{name:'Home Cook'},caption:'Hidden dish'}]});
  if(path==='/api/community/admin/posts/hidden-1/restore'&&method==='POST'){restored=true;return reply({ok:true});}
  return reply({error:'Unexpected test API '+method+' '+path},404);
 });
 await page.goto('http://mealday.test/');
 await page.addScriptTag({path:new URL('../dist/community-nav.js',import.meta.url).pathname});
 await page.locator('[data-view="community"]').click();
 await page.getByRole('heading',{name:'Community'}).waitFor();

 // 1. Real avatar image renders in post card
 assert.equal(await page.locator('[data-post-card="post-1"] .md-post-avatar img').getAttribute('src'),avatarUrl);
 // 2. Unread badge renders on Activity tab
 assert.equal(await page.locator('[data-community-page="notifications"] .md-tab-badge').innerText(),'1');

 // Like, save, comment & delete comment via clean sheet
 await page.locator('[data-like="post-1"]').click();
 assert.match(await page.locator('[data-like="post-1"]').innerText(),/Liked/);
 await page.locator('[data-save="post-1"]').click();
 assert.match(await page.locator('[data-save="post-1"]').innerText(),/Saved/);
 await page.locator('[data-comment="post-1"]').click();
 await page.locator('[data-comment-form="post-1"] input').fill('Looks delicious');
 await page.locator('[data-comment-form="post-1"] button').click();
 await page.getByText('Comment added.').waitFor();
 await page.locator('[data-delete-comment]').first().click();
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Comment deleted.').waitFor();
 assert.equal(commentDeleted,true);

 // Report post via bottom sheet with reason + details (no native prompt)
 await page.locator('[data-post-menu="post-1"]').click();
 await page.locator('.md-sheet [data-menu-report]').click();
 await page.locator('.md-sheet [data-reason="spam"]').click();
 await page.locator('#md-report-details').fill('Testing details field');
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Report sent to moderators.').waitFor();
 assert.equal(reported,true);
 assert.equal(reportPayload.reason,'spam');
 assert.equal(reportPayload.details,'Testing details field');

 // Composer preview + upload + auto-close
 await page.locator('#community-compose-open').click();
 await page.locator('#community-caption').fill('Text-only post from mobile');
 await page.locator('#community-create button[type=submit]').click();
 await page.getByText('Your post is live!').waitFor();
 assert.equal(await page.locator('#community-create').isHidden(),true);

 await page.locator('#community-compose-open').click();
 await page.locator('#community-media').setInputFiles({name:'dish.png',mimeType:'image/png',buffer:Buffer.from('test image bytes')});
 assert.equal(await page.locator('#community-media-preview').isVisible(),true);
 await page.locator('#community-caption').fill('Photo upload from mobile');
 await page.locator('#community-create button[type=submit]').click();
 await page.getByText('Your post is live!').waitFor();
 assert.equal(uploaded,true);
 assert.equal(await page.locator('#community-create').isHidden(),true);

 // Consistent top tabs + profile edit + edit post caption + delete from profile stays on profile
 await page.locator('[data-community-page="profile"]').click();
 await page.locator('.md-community-tabs').waitFor();
 await page.locator('#profile-edit [name=displayName]').fill('Updated Cook');
 await page.locator('#profile-edit button[type=submit]').click();
 await page.getByText('Profile saved.').waitFor();
 assert.equal(profileSaved,true);
 const ownMenu=page.locator('[data-post-menu]').first();
 await ownMenu.click();
 await page.locator('.md-sheet [data-menu-edit]').click();
 await page.locator('#md-edit-caption').fill('Edited caption text');
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Post updated.').waitFor();
 assert.equal(edited,true);
 await page.getByText('Edited caption text').waitFor();
 await page.locator('[data-post-menu]').first().click();
 await page.locator('.md-sheet [data-menu-delete]').click();
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Post deleted.').waitFor();
 assert.equal(deletedFromProfile,true);
 // Still on profile page!
 await page.locator('#profile-edit').waitFor();

 // Notifications unread highlight + tap to open post + mark read clears badge
 await page.locator('[data-community-page="notifications"]').click();
 await page.locator('.md-community-tabs').waitFor();
 await page.locator('.md-notif-item.is-unread').waitFor();
 await page.locator('.md-notif-item').first().click();
 await page.getByRole('heading',{name:'Post'}).waitFor();
 await page.locator('[data-community-page="notifications"]').click();
 await page.locator('#notifications-read').click();
 assert.equal(await page.locator('[data-community-page="notifications"] .md-tab-badge').count(),0);

 // Moderation & hidden pages keep top tabs + show reported post preview
 await page.locator('[data-community-page="moderation"]').click();
 await page.locator('.md-community-tabs').waitFor();
 await page.getByText('Reported biryani preview').waitFor();
 await page.locator('[data-moderate="r1"][data-action="hide"]').click();
 assert.equal(moderated,true);
 await page.locator('[data-community-page="hidden"]').click();
 await page.locator('.md-community-tabs').waitFor();
 await page.locator('[data-restore="hidden-1"]').click();
 assert.equal(restored,true);

 // Zero native alert/confirm/prompt dialogs used!
 assert.equal(dialogs.length,0,'Native browser dialogs should never be triggered');
 console.log('Community mobile browser regression passed: avatars, bottom sheets, composer preview/progress/auto-close, edit post, delete comment, profile delete refresh, unread notifications, navigation tabs and moderation.');
}finally{await browser.close();}
