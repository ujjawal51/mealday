import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudinaryReady,cloudinarySignature,validateCommunityPost,validateCommunityPoll,validateAvatarUrl,extractCloudinaryPublicId,defaultDisplayNameFromEmail,COMMUNITY_GROUPS} from './community.mjs';

test('Cloudinary readiness requires all three credentials',()=>{
  assert.equal(cloudinaryReady({CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key',CLOUDINARY_API_SECRET:'secret'}),true);
  assert.equal(cloudinaryReady({CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key'}),false);
});
test('Cloudinary signature signs sorted upload parameters and keeps secret private',()=>{
  const signed=cloudinarySignature({folder:'mealday/community/user-1',timestamp:123},{CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key',CLOUDINARY_API_SECRET:'secret'});
  assert.equal(signed.cloudName,'cloud');assert.equal(signed.apiKey,'key');assert.equal(signed.timestamp,123);
  assert.match(signed.signature,/^[a-f0-9]{40}$/);assert.equal('apiSecret' in signed,false);
});
test('text-only Community posts are accepted, caption is bounded and default name uses email first name',()=>{
  const previous=process.env.CLOUDINARY_CLOUD_NAME;process.env.CLOUDINARY_CLOUD_NAME='cloud';
  try{
    const post=validateCommunityPost({caption:'  Hello cooks  '.repeat(100),mediaUrl:''},{_id:'user-1',email:'secretprefix@example.com'});
    assert.equal(post.userId,'user-1');assert.equal(post.caption.length,1200);assert.equal(post.mediaUrl,'');
    assert.equal(post.author.name,'Secretprefix');
    assert.equal(defaultDisplayNameFromEmail('rahul.sharma@gmail.com'),'Rahul');
    assert.equal(defaultDisplayNameFromEmail('tiwariujjawal2222@gmail.com'),'Tiwariujjawal');
    assert.equal(defaultDisplayNameFromEmail(''),'Mealday cook');
  }finally{if(previous===undefined)delete process.env.CLOUDINARY_CLOUD_NAME;else process.env.CLOUDINARY_CLOUD_NAME=previous;}
});
test('Community media must belong to the signed-in user folder',()=>{
  const previous=process.env.CLOUDINARY_CLOUD_NAME;process.env.CLOUDINARY_CLOUD_NAME='cloud';
  try{
    const valid='https://res.cloudinary.com/cloud/image/upload/v123/mealday/community/user-1/dish.jpg';
    assert.equal(validateCommunityPost({caption:'Dinner',mediaUrl:valid,mediaType:'image'},{_id:'user-1'}).mediaUrl,valid);
    assert.throws(()=>validateCommunityPost({caption:'Dinner',mediaUrl:valid,mediaType:'image'},{_id:'user-2'}),/own Mealday folder/);
    assert.throws(()=>validateCommunityPost({caption:'Dinner',mediaUrl:'https://example.com/dish.jpg'},{_id:'user-1'}),/own Mealday folder/);
  }finally{if(previous===undefined)delete process.env.CLOUDINARY_CLOUD_NAME;else process.env.CLOUDINARY_CLOUD_NAME=previous;}
});
test('Community groups enforce admin-only news posting and polls validate options',()=>{
  assert.ok(COMMUNITY_GROUPS.some(g=>g.id==='mealday-news'&&g.adminOnly));
  assert.throws(()=>validateCommunityPost({caption:'News',groupId:'mealday-news'},{_id:'u1'},{isAdmin:false}),/Only moderators/);
  assert.equal(validateCommunityPost({caption:'News',groupId:'mealday-news'},{_id:'u1'},{isAdmin:true}).groupId,'mealday-news');
  const pollPost=validateCommunityPost({poll:{question:'Dinner tonight?',options:['Cooking','Snacks','Cooking']}},{_id:'u1'});
  assert.equal(pollPost.poll.question,'Dinner tonight?');
  assert.equal(pollPost.poll.options.length,2);
  assert.throws(()=>validateCommunityPoll({question:'Only one?',options:['Yes']}),/at least two/);
});
test('Community posts accept sanitized Mealday recipe tags',()=>{
  const post=validateCommunityPost({caption:'',recipeId:'desi-khichdi'},{_id:'u1'},{recipe:{id:'desi-khichdi',name:'Moong Dal Khichdi',cuisine:'South Asian',diet:'Vegan',minutes:25,imageUrl:'/recipes/desi-khichdi.webp'}});
  assert.equal(post.recipeId,'desi-khichdi');
  assert.equal(post.recipe.name,'Moong Dal Khichdi');
  assert.equal(post.recipe.imageUrl,'/recipes/desi-khichdi.webp');
  assert.equal(validateCommunityPost({caption:'Hi',recipeId:'x'},{_id:'u1'},{recipe:{id:'bad id!',name:'Bad',imageUrl:'javascript:alert(1)'}}).recipe,undefined);
});
test('Multi-photo posts validate ownership, reject mixed video+photo, and avatar URLs validate owner folder',()=>{
  const prev={c:process.env.CLOUDINARY_CLOUD_NAME,k:process.env.CLOUDINARY_API_KEY,s:process.env.CLOUDINARY_API_SECRET};
  process.env.CLOUDINARY_CLOUD_NAME='cloud';process.env.CLOUDINARY_API_KEY='key';process.env.CLOUDINARY_API_SECRET='secret';
  try{
    const a='https://res.cloudinary.com/cloud/image/upload/v1/mealday/community/u1/a.jpg';
    const b='https://res.cloudinary.com/cloud/image/upload/v2/mealday/community/u1/b.jpg';
    const v='https://res.cloudinary.com/cloud/video/upload/v3/mealday/community/u1/clip.mp4';
    const multi=validateCommunityPost({caption:'Feast',mediaItems:[{url:a,type:'image'},{url:b,type:'image'}]},{_id:'u1'});
    assert.equal(multi.mediaItems.length,2);assert.equal(multi.mediaUrl,a);
    assert.throws(()=>validateCommunityPost({mediaItems:[{url:a,type:'image'},{url:v,type:'video'}]},{_id:'u1'}),/1 video or up to 4 photos/);
    assert.equal(validateAvatarUrl(a,{_id:'u1'}),a);
    assert.throws(()=>validateAvatarUrl('https://evil.example/a.jpg',{_id:'u1'}),/directly from your device/);
    assert.equal(extractCloudinaryPublicId(a,'image'),'mealday/community/u1/a.jpg');
  }finally{
    for(const [key,val] of [['CLOUDINARY_CLOUD_NAME',prev.c],['CLOUDINARY_API_KEY',prev.k],['CLOUDINARY_API_SECRET',prev.s]]){
      if(val===undefined)delete process.env[key];else process.env[key]=val;
    }
  }
});
