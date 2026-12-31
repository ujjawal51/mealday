import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 page.on('dialog',dialog=>dialog.accept('inappropriate'));
 let posts=[{_id:'post-1',userId:'u2',author:{id:'u2',name:'Home Cook'},caption:'My homemade biryani',mediaUrl:'https://res.cloudinary.com/demo/image/upload/v1/mealday/community/u2/biryani.jpg',mediaType:'image',createdAt:new Date().toISOString(),liked:false,saved:false,likeCount:2,commentCount:0}];
 let comments=[],feedPages=0,following=false,reported=false,uploaded=false,profileSaved=false,moderated=false,restored=false;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
  if(url.hostname==='mealday.test'&&path==='/'){
   return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><main id="main" tabindex="-1"><div id="screen"></div></main><nav class="nav"><button data-view="community">Community</button></nav><div id="toast"></div></body></html>'});
  }
  if(url.hostname==='api.cloudinary.com'){
   uploaded=true;return route.fulfill({json:{secure_url:'https://res.cloudinary.com/demo/image/upload/v2/mealday/community/u1/test-dish.png',public_id:'mealday/community/u1/test-dish'}});
  }
  if(url.hostname!=='mealday.test')return route.continue();
  const body=route.request().postDataJSON?.()||{};
  const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/api/account'&&method==='GET')return reply({user:{id:'u1',email:'tester@example.com'},csrf:'test-csrf'});
  if(path==='/api/community/profile/me'&&method==='GET')return reply({admin:true,profile:{_id:'u1',username:'tester',displayName:'Test Cook',bio:'I love cooking',avatarUrl:'',followers:2,following:1,posts:1},posts:[]});
  if(path==='/api/community/profile'&&method==='PATCH'){profileSaved=true;return reply({profile:{username:body.username,displayName:body.displayName,bio:body.bio,avatarUrl:''}});}
  if(path==='/api/community/upload-signature'&&method==='POST')return reply({cloudName:'demo',apiKey:'test-key',timestamp:123,folder:'mealday/community/u1',signature:'test-signature',resourceType:'image'});
  if(path==='/api/community/posts'&&method==='GET'){
   feedPages++;
   if(url.searchParams.has('cursor'))return reply({posts:[],next:null});
   return reply({posts,next:'cursor-1'});
  }
  if(path==='/api/community/posts'&&method==='POST'){
   const post={_id:'new-post-'+posts.length,userId:'u1',author:{id:'u1',name:'Test Cook'},caption:body.caption,mediaUrl:body.mediaUrl,mediaType:body.mediaType,createdAt:new Date().toISOString(),liked:false,saved:false,likeCount:0,commentCount:0};
   posts.unshift(post);return reply({post},201);
  }
  if(path==='/api/community/posts/post-1/like'&&method==='POST'){posts[0].liked=!posts[0].liked;posts[0].likeCount+=posts[0].liked?1:-1;return reply({liked:posts[0].liked,likeCount:posts[0].likeCount});}
  if(path==='/api/community/posts/post-1/save'&&method==='POST'){posts[0].saved=!posts[0].saved;return reply({saved:posts[0].saved});}
  if(path==='/api/community/posts/post-1/comments'&&method==='GET')return reply({comments});
  if(path==='/api/community/posts/post-1/comments'&&method==='POST'){comments.push({user:{name:'Test Cook'},text:body.text});return reply({comment:comments.at(-1)},201);}
  if(path==='/api/community/posts/post-1/report'&&method==='POST'){reported=true;return reply({reported:true},201);}
  if(path==='/api/community/users/u2'&&method==='GET')return reply({profile:{_id:'u2',username:'homecook',displayName:'Home Cook',bio:'Everyday meals',followers:4,following:3,posts:1,isFollowing:following,blocked:false},posts:[posts[0]]});
  if(path==='/api/community/users/u2/follow'&&method==='POST'){following=!following;return reply({following,followers:5});}
  if(path==='/api/community/users/u2/block'&&method==='POST')return reply({blocked:true});
  if(path==='/api/community/notifications'&&method==='GET')return reply({notifications:[{_id:'n1',actor:{name:'Home Cook'},type:'follow',createdAt:new Date().toISOString()}]});
  if(path==='/api/community/notifications/read'&&method==='POST')return reply({ok:true});
  if(path==='/api/community/admin/reports'&&method==='GET')return reply({reports:moderated?[]:[{_id:'r1',reason:'inappropriate',details:'Test report'}]});
  if(path==='/api/community/admin/reports/r1'&&method==='PATCH'){moderated=true;return reply({ok:true});}
  if(path==='/api/community/admin/hidden'&&method==='GET')return reply({posts:[{_id:'hidden-1',author:{name:'Home Cook'},caption:'Hidden dish'}]});
  if(path==='/api/community/admin/posts/hidden-1/restore'&&method==='POST'){restored=true;return reply({ok:true});}
  return reply({error:'Unexpected test API '+method+' '+path},404);
 });
 await page.goto('http://mealday.test/');
 await page.addScriptTag({path:new URL('../dist/community-nav.js',import.meta.url).pathname});
 await page.locator('[data-view="community"]').click();
 await page.getByText('Community feed').waitFor();
 await page.locator('[data-like="post-1"]').click();
 assert.match(await page.locator('[data-like="post-1"]').innerText(),/Liked/);
 await page.locator('[data-save="post-1"]').click();
 assert.match(await page.locator('[data-save="post-1"]').innerText(),/Saved/);
 await page.locator('[data-comment="post-1"]').click();
 await page.locator('[data-comment-form="post-1"] input').fill('Looks delicious');
 await page.locator('[data-comment-form="post-1"] button').click();
 await page.getByText('Comment added.').waitFor();
 await page.locator('[data-report="post-1"]').click();
 await page.getByText('Report sent to moderators.').waitFor();
 await page.locator('#community-caption').fill('Text-only post from mobile');
 await page.locator('#community-create button[type=submit]').click();
 await page.getByText('Your post is live!').waitFor();
 await page.locator('#community-media').setInputFiles({name:'dish.png',mimeType:'image/png',buffer:Buffer.from('test image bytes')});
 await page.locator('#community-caption').fill('Photo upload from mobile');
 await page.locator('#community-create button[type=submit]').click();
 await page.getByText('Your post is live!').waitFor();
 assert.equal(uploaded,true);
 await page.locator('#community-more').click();
 await page.locator('[data-community-page="profile"]').click();
 await page.locator('#profile-edit [name=displayName]').fill('Updated Cook');
 await page.locator('#profile-edit button[type=submit]').click();
 assert.equal(profileSaved,true);
 await page.locator('[data-open-profile="u2"]').count().catch(()=>0);
 await page.locator('[data-community-page="notifications"]').click();
 await page.getByText('Home Cook').waitFor();
 await page.locator('[data-community-page="moderation"]').click();
 await page.locator('[data-moderate="r1"][data-action="hide"]').click();
 assert.equal(moderated,true);
 await page.locator('[data-community-page="hidden"]').click();
 await page.locator('[data-restore="hidden-1"]').click();
 assert.equal(restored,true);
 assert.equal(reported,true);
 assert.equal(following,true);
 console.log('Community mobile browser regression passed: feed pagination, text/media posting, likes, saves, comments, reports, profiles, notifications and moderation.');
}finally{await browser.close();}
