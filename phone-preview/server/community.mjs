import {createHash,createHmac,randomUUID} from 'node:crypto';

const clean=(value,max)=>String(value??'').trim().slice(0,max);
const safeUser=user=>({id:String(user._id),name:clean(user.name||user.displayName||user.email?.split('@')[0]||'Mealday cook',60),avatar:clean(user.avatarUrl,500)});
export function cloudinaryReady(env=process.env){
  return !!(env.CLOUDINARY_CLOUD_NAME&&env.CLOUDINARY_API_KEY&&env.CLOUDINARY_API_SECRET);
}
export function cloudinarySignature({folder='mealday/community',timestamp=Math.floor(Date.now()/1000)},env=process.env){
  const params={folder,timestamp};
  const signature=createHash('sha1').update(Object.keys(params).sort().map(k=>k+'='+params[k]).join('&')+env.CLOUDINARY_API_SECRET).digest('hex');
  return {cloudName:env.CLOUDINARY_CLOUD_NAME,apiKey:env.CLOUDINARY_API_KEY,timestamp,folder,signature};
}
export function validateCommunityPost(input,user){
  const caption=clean(input?.caption,1200);
  const mediaUrl=clean(input?.mediaUrl,1500);
  const mediaType=input?.mediaType==='video'?'video':'image';
  if(!caption&&!mediaUrl)throw Object.assign(Error('Add a photo or a caption.'),{status:400});
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME;
  if(mediaUrl){
    const expectedType=mediaType==='video'?'video':'image';
    if(!/^https:\/\/res\.cloudinary\.com\/[\w-]+\/(?:image|video)\/upload\//.test(mediaUrl)||
      !mediaUrl.startsWith('https://res.cloudinary.com/'+cloudName+'/'+expectedType+'/upload/'))
      throw Object.assign(Error('Upload your media to Mealday first.'),{status:400});
  }
  return {_id:randomUUID(),userId:String(user._id),author:safeUser(user),caption,mediaUrl,mediaType,recipeId:clean(input.recipeId,100),createdAt:new Date(),likes:[],comments:[]};
}
