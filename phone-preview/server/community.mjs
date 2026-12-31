import {createHash,randomUUID} from 'node:crypto';

const clean=(value,max)=>String(value??'').trim().slice(0,max);
const safeUser=(user,{isAdmin=false}={})=>({id:String(user._id),name:clean(user.name||user.displayName||'Mealday cook',60),avatar:clean(user.avatarUrl,500),...(isAdmin?{isAdmin:true}:{})});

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

export function validateCommunityPost(input,user,{isAdmin=false}={}){
  const caption=clean(input?.caption,1200);
  const mediaUrl=clean(input?.mediaUrl,1500);
  const mediaType=input?.mediaType==='video'?'video':'image';
  const poll=validateCommunityPoll(input?.poll);
  const requestedGroup=clean(input?.groupId,40)||'general';
  const group=COMMUNITY_GROUPS.find(g=>g.id===requestedGroup)||COMMUNITY_GROUPS[0];
  if(group.adminOnly&&!isAdmin)throw Object.assign(Error('Only moderators can post in '+group.name+'.'),{status:403});
  if(!caption&&!mediaUrl&&!poll)throw Object.assign(Error('Add a photo, a caption, or a poll.'),{status:400});
  const cloudName=String(process.env.CLOUDINARY_CLOUD_NAME||'').trim();
  if(mediaUrl){
    const expectedType=mediaType==='video'?'video':'image';
    const owner=String(user._id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80);
    let parsed,publicId='';
    try{
      parsed=new URL(mediaUrl);
      const prefix='/'+cloudName.toLowerCase()+'/'+expectedType+'/upload/';
      if(parsed.origin==='https://res.cloudinary.com'&&parsed.pathname.toLowerCase().startsWith(prefix)){
        publicId=parsed.pathname.slice(prefix.length);
        const slash=publicId.indexOf('/');
        const version=publicId.slice(1,slash);
        if(publicId.startsWith('v')&&slash>1&&version.split('').every(ch=>ch>='0'&&ch<='9'))publicId=publicId.slice(slash+1);
      }
    }catch{}
    if(!parsed||parsed.origin!=='https://res.cloudinary.com'||parsed.search||parsed.hash||!publicId.startsWith('mealday/community/'+owner+'/'))
      throw Object.assign(Error('Upload your media to your own Mealday folder first.'),{status:400});
  }
  return {
    _id:randomUUID(),
    userId:String(user._id),
    author:safeUser(user,{isAdmin}),
    groupId:group.id,
    caption,
    mediaUrl,
    mediaType,
    ...(poll?{poll}:{}),
    recipeId:clean(input?.recipeId,100),
    viewCount:0,
    createdAt:new Date(),
    likes:[],
    comments:[]
  };
}
