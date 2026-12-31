import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudinaryReady,cloudinarySignature,validateCommunityPost} from './community.mjs';

test('Cloudinary readiness requires all three credentials',()=>{
  assert.equal(cloudinaryReady({CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key',CLOUDINARY_API_SECRET:'secret'}),true);
  assert.equal(cloudinaryReady({CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key'}),false);
});
test('Cloudinary signature signs sorted upload parameters and keeps secret private',()=>{
  const signed=cloudinarySignature({folder:'mealday/community/user-1',timestamp:123},{CLOUDINARY_CLOUD_NAME:'cloud',CLOUDINARY_API_KEY:'key',CLOUDINARY_API_SECRET:'secret'});
  assert.equal(signed.cloudName,'cloud');assert.equal(signed.apiKey,'key');assert.equal(signed.timestamp,123);
  assert.match(signed.signature,/^[a-f0-9]{40}$/);assert.equal('apiSecret' in signed,false);
});
test('text-only Community posts are accepted, caption is bounded and email prefix is hidden',()=>{
  const previous=process.env.CLOUDINARY_CLOUD_NAME;process.env.CLOUDINARY_CLOUD_NAME='cloud';
  try{
    const post=validateCommunityPost({caption:'  Hello cooks  '.repeat(100),mediaUrl:''},{_id:'user-1',email:'secretprefix@example.com'});
    assert.equal(post.userId,'user-1');assert.equal(post.caption.length,1200);assert.equal(post.mediaUrl,'');
    assert.equal(post.author.name,'Mealday cook');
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
