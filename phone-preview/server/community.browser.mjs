import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const dialogs=[];
 page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
 const avatarUrl='https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/avatar.jpg';
 const groups=[
  {id:'general',name:'General',emoji:'💬',description:'Everyday cooking chat',count:1},
  {id:'mealday-news',name:'mealday news',emoji:'📣',description:'Official updates',adminOnly:true,count:1},
  {id:'desi-cooking',name:'desi cooking',emoji:'🍛',description:'South Asian food',count:1}
 ];
 let posts=[{
  _id:'post-1',userId:'u2',groupId:'desi-cooking',
  author:{id:'u2',name:'Home Cook',avatar:avatarUrl,isAdmin:true},
  caption:'My homemade biryani\nGrating cold butter works wonders.',
  mediaUrl:'https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/biryani.jpg',
  mediaType:'image',viewCount:295,createdAt:new Date().toISOString(),
  poll:{question:'What is for dinner?',options:[{id:'opt-0',text:'Cooking dinner',votes:3},{id:'opt-1',text:'Ordering in',votes:1}],totalVotes:4,userVote:null},
  topComment:{_id:'tc-1',user:{id:'u2',name:'Skillet Season',avatar:''},text:'Brush garlic butter on top!',createdAt:new Date().toISOString(),likeCount:1,liked:false},
  liked:false,saved:false,likeCount:2,commentCount:1
 }];
 let comments=[{_id:'tc-1',postId:'post-1',user:{id:'u2',name:'Skillet Season',avatar:''},text:'Brush garlic butter on top!',createdAt:new Date().toISOString(),likeCount:1,liked:false}];
 let following=false,reported=false,uploaded=false,profileSaved=false,moderated=false,restored=false,edited=false,commentDeleted=false,unread=1,pollVoted=false,commentLiked=false;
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
  if(path==='/api/community/bootstrap'&&method==='GET')return reply({signedIn:true,user:{id:'u1'},csrf:'test-csrf',admin:true,unreadCount:unread,groups,me:{displayName:'Test Cook',avatarUrl:''},posts,next:null});
  if(path==='/api/community/session'&&method==='GET')return reply({admin:true,unreadCount:unread,groups,me:{displayName:'Test Cook',avatarUrl:'',points:14,nextMilestone:200}});
  if(path==='/api/community/groups'&&method==='GET')return reply({groups});
  if(path==='/api/recipes'&&method==='GET')return reply({recipes:[{id:'desi-khichdi',name:'Moong Dal Khichdi',cuisine:'South Asian',diet:'Vegan',minutes:25,imageUrl:'/recipes/desi-khichdi.webp'}]});
  if(path==='/api/recipe/desi-khichdi'&&method==='GET')return reply({id:'desi-khichdi',name:'Moong Dal Khichdi',cuisine:'South Asian',diet:'Vegan',minutes:25,imageUrl:'/recipes/desi-khichdi.webp'});
  if(path==='/api/community/profile/me'&&method==='GET'){
   return reply({admin:true,profile:{_id:'u1',username:'tester',displayName:'Test Cook',bio:'',avatarUrl:'',followers:2,following:1,posts:posts.filter(p=>p.userId==='u1').length,points:14,nextMilestone:200,pointsBreakdown:{posts:10,comments:4,likesReceived:0,votes:0,profile:0}},posts:posts.filter(p=>p.userId==='u1')});
  }
  if(path==='/api/community/users/me/comments'&&method==='GET'){
   return reply({comments:[{_id:'c-own',postId:'post-1',postAuthor:'Home Cook',postCaption:'My homemade biryani',text:'Looks tasty!',createdAt:new Date().toISOString()}]});
  }
  if(path==='/api/community/profile'&&method==='PATCH'){
   profileSaved=true;return reply({profile:{_id:'u1',username:body.username,displayName:body.displayName,bio:body.bio,avatarUrl:body.avatarUrl||'',points:20,nextMilestone:200}});
  }
  if(path==='/api/community/upload-signature'&&method==='POST')return reply({cloudName:'demo',apiKey:'test-key',timestamp:123,folder:'mealday/community/u1',signature:'test-signature',resourceType:'image'});
  if(path==='/api/community/posts'&&method==='GET'){
   if(url.searchParams.has('cursor'))return reply({posts:[],next:null});
   const g=url.searchParams.get('group');
   return reply({posts:g?posts.filter(p=>p.groupId===g):posts,next:null});
  }
  if(path==='/api/community/posts'&&method==='POST'){
   const tagged=body.recipeId==='desi-khichdi'?{id:'desi-khichdi',name:'Moong Dal Khichdi',cuisine:'South Asian',diet:'Vegan',minutes:25,imageUrl:'/recipes/desi-khichdi.webp'}:undefined;
   const post={_id:'new-post-'+(posts.length+1),userId:'u1',groupId:body.groupId||'general',author:{id:'u1',name:'Test Cook',avatar:''},caption:body.caption,mediaUrl:body.mediaUrl,mediaType:body.mediaType,viewCount:0,createdAt:new Date().toISOString(),liked:false,saved:false,likeCount:0,commentCount:0,...(tagged?{recipeId:tagged.id,recipe:tagged}:{}),...(body.poll?{poll:{question:body.poll.question,options:body.poll.options.map((t,i)=>({id:'opt-'+i,text:t,votes:0})),totalVotes:0,userVote:null}}:{})};
   posts.unshift(post);return reply({post},201);
  }
  const singleMatch=path.match(/^\/api\/community\/posts\/([\w-]+)$/);
  if(singleMatch&&method==='GET'){const found=posts.find(p=>p._id===singleMatch[1]);return found?reply({post:found}):reply({error:'Not found'},404);}
  if(singleMatch&&method==='PATCH'){const found=posts.find(p=>p._id===singleMatch[1]);edited=true;found.caption=body.caption;found.editedAt=new Date().toISOString();return reply({post:found});}
  if(singleMatch&&method==='DELETE'){const idx=posts.findIndex(p=>p._id===singleMatch[1]);if(posts[idx]?.userId==='u1')deletedFromProfile=true;posts.splice(idx,1);return reply({ok:true});}
  if(path==='/api/community/posts/post-1/view'&&method==='POST')return reply({viewCount:296});
  if(path==='/api/community/posts/post-1/vote'&&method==='POST'){pollVoted=true;posts[0].poll={...posts[0].poll,userVote:body.optionId,totalVotes:5,options:posts[0].poll.options.map(o=>o.id===body.optionId?{...o,votes:o.votes+1}:o)};return reply({poll:posts[0].poll});}
  if(path==='/api/community/posts/post-1/comments/tc-1/like'&&method==='POST'){commentLiked=true;return reply({liked:true,likeCount:2});}
  const commentDelMatch=path.match(/^\/api\/community\/posts\/([\w-]+)\/comments\/([\w-]+)$/);
  if(commentDelMatch&&method==='DELETE'){comments=comments.filter(c=>c._id!==commentDelMatch[2]);commentDeleted=true;return reply({ok:true,commentCount:comments.length});}
  if(path==='/api/community/posts/post-1/like'&&method==='POST'){const p=posts.find(x=>x._id==='post-1');p.liked=!p.liked;p.likeCount+=p.liked?1:-1;return reply({liked:p.liked,likeCount:p.likeCount});}
  if(path==='/api/community/posts/post-1/save'&&method==='POST'){const p=posts.find(x=>x._id==='post-1');p.saved=!p.saved;return reply({saved:p.saved});}
  if(path==='/api/community/posts/post-1/comments'&&method==='GET')return reply({comments});
  if(path==='/api/community/posts/post-1/comments'&&method==='POST'){const rec={_id:'c-new',postId:'post-1',user:{id:'u1',name:'Test Cook',avatar:''},text:body.text,createdAt:new Date().toISOString(),likeCount:0,liked:false};comments.push(rec);return reply({comment:rec,commentCount:comments.length},201);}
  if(path==='/api/community/posts/post-1/report'&&method==='POST'){reported=true;reportPayload=body;return reply({reported:true},201);}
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

 // Feed matches reference layout: Explore Groups pill, Admin badge, avatar, poll, inline comment, views, floating controls
 await page.locator('#community-explore-groups').waitFor();
 assert.equal(await page.locator('[data-post-card="post-1"] .md-post-avatar img').getAttribute('src'),avatarUrl.replace('/image/upload/','/image/upload/f_auto,q_auto,w_160/'));
 assert.equal(await page.locator('.md-admin-badge').innerText(),'Admin');
 assert.match(await page.locator('[data-comment-stat="post-1"]').innerText(),/295 views/);

 // Poll voting
 await page.locator('[data-vote-post="post-1"][data-vote-opt="opt-0"]').click();
 await page.getByText('5 responses').waitFor();
 assert.equal(pollVoted,true);

 // Inline comment like
 await page.locator('.md-top-comment [data-like-comment="tc-1"]').click();
 assert.equal(commentLiked,true);

 // Explore Groups sheet
 await page.locator('#community-explore-groups').click();
 await page.locator('.md-sheet [data-pick-group="desi-cooking"]').click();
 await page.locator('#community-clear-group').waitFor();
 await page.locator('#community-clear-group').click();

 // Like, save, comment & delete comment
 await page.locator('[data-like="post-1"]').click();
 assert.match(await page.locator('[data-like="post-1"]').innerText(),/Liked/);
 await page.locator('[data-save="post-1"]').click();
 await page.locator('[data-comment="post-1"]').click();
 await page.locator('[data-comment-form="post-1"] input').fill('Looks delicious');
 await page.locator('[data-comment-form="post-1"] button').click();
 await page.getByText('Comment added.').waitFor();
 await page.locator('[data-delete-comment="c-new"]').click();
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Comment deleted.').waitFor();
 assert.equal(commentDeleted,true);

 // Report sheet
 await page.locator('[data-post-menu="post-1"]').click();
 await page.locator('.md-sheet [data-menu-report]').click();
 await page.locator('.md-sheet [data-reason="spam"]').click();
 await page.locator('#md-report-details').fill('Testing details field');
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Report sent to moderators.').waitFor();
 assert.equal(reported,true);
 assert.equal(reportPayload.reason,'spam');

 // Full-screen New Post composer with Photo & Poll
 await page.locator('#community-compose-open').click();
 await page.getByRole('heading',{name:'New Post'}).waitFor();
 await page.locator('#md-comp-file').setInputFiles({name:'dish.png',mimeType:'image/png',buffer:Buffer.from('test bytes')});
 await page.locator('#md-comp-preview').waitFor();
 await page.locator('#md-comp-text').fill('Photo upload from full-screen composer');
 await page.locator('#md-comp-post').click();
 await page.getByText('Your post is live!').waitFor();
 assert.equal(uploaded,true);

 // Create recipe-tagged post
 await page.locator('#community-compose-open').click();
 await page.locator('#md-comp-recipe').click();
 await page.locator('[data-pick-recipe="desi-khichdi"]').click();
 await page.locator('#md-comp-text').fill('Cooked this tonight!');
 await page.locator('#md-comp-post').click();
 await page.getByText('Your post is live!').waitFor();
 await page.locator('[data-recipe-tag="desi-khichdi"] [data-view-recipe="desi-khichdi"]').waitFor();
 await page.locator('[data-recipe-tag="desi-khichdi"] [data-add-recipe-week="desi-khichdi"]').waitFor();

 // Create poll post
 await page.locator('#community-compose-open').click();
 await page.locator('#md-comp-poll').click();
 await page.locator('#md-poll-q').fill('Best weeknight curry?');
 await page.locator('[data-poll-opt="0"]').fill('Dal tadka');
 await page.locator('[data-poll-opt="1"]').fill('Chana masala');
 await page.locator('#md-comp-post').click();
 await page.getByText('Your post is live!').waitFor();

 // Profile page: points pill, Edit profile sheet, Posts / Comments / Notifications tabs
 await page.locator('.md-float-avatar').click();
 await page.getByText('14 / 200 points').waitFor();
 await page.locator('#md-edit-profile').click();
 await page.locator('#profile-edit [name=displayName]').fill('Updated Cook');
 await page.locator('#profile-edit button[type=submit]').click();
 await page.getByText('Profile saved.').waitFor();
 assert.equal(profileSaved,true);

 // Edit & delete own post from profile
 await page.locator('[data-post-menu]').first().click();
 await page.locator('.md-sheet [data-menu-edit]').click();
 await page.locator('#md-edit-caption').fill('Edited caption text');
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Post updated.').waitFor();
 assert.equal(edited,true);
 await page.locator('[data-post-menu]').first().click();
 await page.locator('.md-sheet [data-menu-delete]').click();
 await page.locator('.md-sheet [data-sheet-ok]').click();
 await page.getByText('Post deleted.').waitFor();
 assert.equal(deletedFromProfile,true);

 // Profile Comments & Notifications tabs
 await page.locator('[data-ptab="comments"]').click();
 await page.getByText('Looks tasty!').waitFor();
 await page.locator('[data-ptab="notifications"]').click();
 await page.locator('.md-notif-item.is-unread').waitFor();
 await page.locator('#notifications-read').click();
 assert.equal(await page.locator('[data-ptab="notifications"] .md-tab-badge').count(),0);

 // Moderation & hidden from profile menu
 await page.locator('#md-profile-menu').click();
 await page.locator('[data-pmenu="moderation"]').click();
 await page.getByText('Reported biryani preview').waitFor();
 await page.locator('[data-moderate="r1"][data-action="hide"]').click();
 assert.equal(moderated,true);
 await page.locator('[data-community-page="profile"]').click();
 await page.locator('#md-profile-menu').click();
 await page.locator('[data-pmenu="hidden"]').click();
 await page.locator('[data-restore="hidden-1"]').click();
 assert.equal(restored,true);

 assert.equal(dialogs.length,0,'Native browser dialogs should never be triggered');
 console.log('Community mobile browser regression passed: groups, polls, views, inline comment likes, full-screen composer, profile points/tabs, sheets and moderation.');
}finally{await browser.close();}
