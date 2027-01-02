import {createHash,randomUUID} from 'node:crypto';

const clean=(value,max)=>String(value??'').trim().slice(0,max);
export function defaultDisplayNameFromEmail(email){
  const local=String(email||'').trim().split('@')[0]||'';
  const first=local.split(/[._+-]/).find(part=>part.trim())||local;
  const letters=first.replace(/\d+$/,'').replace(/[^a-zA-Z0-9]/g,'').slice(0,40);
  const cleaned=letters||first.replace(/[^a-zA-Z0-9]/g,'').slice(0,40);
  if(!cleaned)return 'Mealday cook';
  return cleaned.charAt(0).toUpperCase()+cleaned.slice(1);
}
const safeUser=(user,{isAdmin=false}={})=>({id:String(user._id),name:clean(user.name||user.displayName||defaultDisplayNameFromEmail(user.email),60),avatar:clean(user.avatarUrl,500),...(isAdmin?{isAdmin:true}:{})});

export const COMMUNITY_GROUPS=[
  {id:'general',name:'General',emoji:'💬',description:'Share dishes, ideas and everyday cooking chat.'},
  {id:'mealday-news',name:'mealday news',emoji:'📣',description:'Official updates and tips from the Mealday team.',adminOnly:true},
  {id:'desi-cooking',name:'desi cooking',emoji:'🍛',description:'South Asian curries, dals, rice and homestyle favourites.'},
  {id:'emirati-arab',name:'emirati & arab',emoji:'🌴',description:'Gulf, Levantine and Middle Eastern kitchens.'},
  {id:'quick-meals',name:'quick meals',emoji:'⚡',description:'30-minute dinners and busy weeknight saves.'},
  {id:'meal-prep',name:'meal prep & tips',emoji:'🥡',description:'Batch cooking, pantry hacks and grocery savings.'},
  {id:'healthy',name:'healthy & light',emoji:'🥗',description:'Balanced bowls, salads and lighter swaps.'},
  {id:'baking',name:'baking & desserts',emoji:'🧁',description:'Breads, snacks and sweet bakes from home.'}
];
export const findCommunityGroup=id=>COMMUNITY_GROUPS.find(g=>g.id===String(id||''))||COMMUNITY_GROUPS[0];

export function cloudinaryReady(env=process.env){
  return !!(String(env.CLOUDINARY_CLOUD_NAME||'').trim()&&String(env.CLOUDINARY_API_KEY||'').trim()&&String(env.CLOUDINARY_API_SECRET||'').trim());
}
export function cloudinarySignature({folder='mealday/community',timestamp=Math.floor(Date.now()/1000)},env=process.env){
  const cloudName=String(env.CLOUDINARY_CLOUD_NAME||'').trim();
  const apiKey=String(env.CLOUDINARY_API_KEY||'').trim();
  const secret=String(env.CLOUDINARY_API_SECRET||'').trim();
  const params={folder,timestamp};
  const signature=createHash('sha1').update(Object.keys(params).sort().map(k=>k+'='+params[k]).join('&')+secret).digest('hex');
  return {cloudName,apiKey,timestamp,folder,signature};
}

export function extractCloudinaryPublicId(mediaUrl,expectedType='image',env=process.env){
  const cloudName=String(env.CLOUDINARY_CLOUD_NAME||'').trim();
  if(!mediaUrl||!cloudName)return '';
  try{
    const parsed=new URL(mediaUrl);
    const prefix='/'+cloudName.toLowerCase()+'/'+expectedType+'/upload/';
    if(parsed.origin!=='https://res.cloudinary.com'||parsed.search||parsed.hash||!parsed.pathname.toLowerCase().startsWith(prefix))return '';
    let publicId=parsed.pathname.slice(prefix.length);
    const slash=publicId.indexOf('/');
    const version=publicId.slice(1,slash);
    if(publicId.startsWith('v')&&slash>1&&version.split('').every(ch=>ch>='0'&&ch<='9'))publicId=publicId.slice(slash+1);
    return publicId;
  }catch{return '';}
}

export function validateOwnedMediaUrl(mediaUrl,mediaType,user,env=process.env){
  const url=clean(mediaUrl,1500);
  if(!url)return '';
  const expectedType=mediaType==='video'?'video':'image';
  const owner=String(user._id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
  const publicId=extractCloudinaryPublicId(url,expectedType,env);
  if(!publicId||!publicId.startsWith('mealday/community/'+owner+'/')){
    throw Object.assign(Error('Upload your media to your own Mealday folder first.'),{status:400});
  }
  return url;
}

export function validateAvatarUrl(avatarUrl,user,{previousUrl='',env=process.env}={}){
  const url=clean(avatarUrl,500);
  if(!url)return '';
  if(previousUrl&&url===previousUrl)return url;
  if(!/^https:\/\//i.test(url))throw Object.assign(Error('Profile photo URL must use HTTPS.'),{status:400});
  if(cloudinaryReady(env)){
    const owner=String(user._id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
    const publicId=extractCloudinaryPublicId(url,'image',env);
    if(!publicId||!publicId.startsWith('mealday/community/'+owner+'/')){
      throw Object.assign(Error('Please upload your profile photo directly from your device.'),{status:400});
    }
  }
  return url;
}

export async function destroyCloudinaryMedia(mediaUrl,mediaType='image',env=process.env){
  if(!cloudinaryReady(env)||!mediaUrl)return false;
  const expectedType=mediaType==='video'?'video':'image';
  const rawPublicId=extractCloudinaryPublicId(mediaUrl,expectedType,env);
  if(!rawPublicId||!rawPublicId.startsWith('mealday/community/'))return false;
  const publicId=rawPublicId.replace(/\.[a-zA-Z0-9]+$/,'');
  const cloudName=String(env.CLOUDINARY_CLOUD_NAME||'').trim();
  const apiKey=String(env.CLOUDINARY_API_KEY||'').trim();
  const secret=String(env.CLOUDINARY_API_SECRET||'').trim();
  const timestamp=Math.floor(Date.now()/1000);
  const params={public_id:publicId,timestamp};
  const signature=createHash('sha1').update(Object.keys(params).sort().map(k=>k+'='+params[k]).join('&')+secret).digest('hex');
  try{
    const form=new URLSearchParams({public_id:publicId,api_key:apiKey,timestamp:String(timestamp),signature});
    const res=await fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(cloudName)+'/'+expectedType+'/destroy',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form,signal:AbortSignal.timeout(8000)
    });
    return res.ok;
  }catch{return false;}
}

export function validateCommunityPoll(raw){
  if(!raw||typeof raw!=='object')return null;
  const question=clean(raw.question,200);
  const items=Array.isArray(raw.options)?raw.options:[];
  const seen=new Set();
  const options=[];
  for(const item of items){
    const text=clean(typeof item==='string'?item:item?.text,80);
    if(!text)continue;
    const key=text.toLowerCase();
    if(seen.has(key))continue;
    seen.add(key);
    options.push({id:'opt-'+options.length,text});
    if(options.length>=6)break;
  }
  if(!question&&options.length===0)return null;
  if(!question)throw Object.assign(Error('Add a question for your poll.'),{status:400});
  if(options.length<2)throw Object.assign(Error('Add at least two different poll options.'),{status:400});
  return {question,options};
}

export function sanitizeTaggedRecipe(raw){
  if(!raw||typeof raw!=='object')return null;
  const id=clean(raw.id,120);
  const name=clean(raw.name,120);
  if(!id||!/^[\w-]+$/.test(id)||!name)return null;
  const img=clean(raw.imageUrl,500);
  const safeImg=(img.startsWith('/recipes/')||/^https:\/\//i.test(img))?img:'';
  const mins=Number(raw.minutes);
  return {
    id,
    name,
    cuisine:clean(raw.cuisine,60),
    diet:clean(raw.diet,40),
    minutes:Number.isFinite(mins)&&mins>=0&&mins<=1440?Math.round(mins):0,
    imageUrl:safeImg
  };
}

export function validateCommunityPost(input,user,{isAdmin=false,recipe=null}={}){
  const caption=clean(input?.caption,1200);
  const rawType=input?.mediaType==='video'?'video':'image';
  const mediaItems=[];
  if(Array.isArray(input?.mediaItems)&&input.mediaItems.length){
    let hasVideo=false;
    for(const item of input.mediaItems.slice(0,4)){
      const type=item?.type==='video'?'video':'image';
      const url=validateOwnedMediaUrl(item?.url,type,user);
      if(!url)continue;
      if(type==='video'){
        if(hasVideo||mediaItems.length>0)throw Object.assign(Error('Post either 1 video or up to 4 photos.'),{status:400});
        hasVideo=true;
      }else if(hasVideo){
        throw Object.assign(Error('Post either 1 video or up to 4 photos.'),{status:400});
      }
      mediaItems.push({url,type});
    }
  }else if(clean(input?.mediaUrl,1500)){
    const url=validateOwnedMediaUrl(input.mediaUrl,rawType,user);
    mediaItems.push({url,type:rawType});
  }
  const mediaUrl=mediaItems[0]?.url||'';
  const mediaType=mediaItems[0]?.type||'image';
  const poll=validateCommunityPoll(input?.poll);
  const tagged=sanitizeTaggedRecipe(recipe);
  const requestedGroup=clean(input?.groupId,40)||'general';
  const group=COMMUNITY_GROUPS.find(g=>g.id===requestedGroup)||COMMUNITY_GROUPS[0];
  if(group.adminOnly&&!isAdmin)throw Object.assign(Error('Only moderators can post in '+group.name+'.'),{status:403});
  if(!caption&&!mediaUrl&&!poll&&!tagged)throw Object.assign(Error('Add a photo, a caption, a poll, or tag a recipe.'),{status:400});
  return {
    _id:randomUUID(),
    userId:String(user._id),
    author:safeUser(user,{isAdmin}),
    groupId:group.id,
    caption,
    mediaUrl,
    mediaType,
    ...(mediaItems.length>1?{mediaItems}:{}),
    ...(poll?{poll}:{}),
    recipeId:tagged?tagged.id:clean(input?.recipeId,100),
    ...(tagged?{recipe:tagged}:{}),
    viewCount:0,
    createdAt:new Date(),
    likes:[],
    comments:[]
  };
}
