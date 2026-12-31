import {randomUUID} from 'node:crypto';
import {seedRecipes} from './recipe-catalogue.mjs';
import {installDinnerCoverage} from './dinner-coverage.mjs';
import {liveCatalogue} from './live-catalogue.mjs';
export async function connectStore(uri,dbName){
  const {MongoClient}=await import('mongodb');
  const client=new MongoClient(uri,{maxPoolSize:10,serverSelectionTimeoutMS:5000});
  await client.connect();const db=client.db(dbName);await db.command({ping:1});
  const hello=await db.command({hello:1}),transactions=!!(hello.setName||hello.msg==='isdbgrid');
  try{
    const markers=db.collection('catalogue_metadata');
    if(!await markers.findOne({_id:'initial-import'})){
      if(!await db.collection('recipes').countDocuments({},{limit:1}))await seedRecipes(db);
      await markers.updateOne({_id:'initial-import'},{$setOnInsert:{createdAt:new Date().toISOString()}},{upsert:true});
    }
    try{
      await installDinnerCoverage(db,()=>liveCatalogue({publishedRecipes:()=>db.collection('recipes').find({published:true},{projection:{_id:0,id:1,data:1,ingredients:1,photo:1,published:1}}).limit(2001).toArray()}));
    }catch(error){console.warn('Dinner coverage migration not completed:', error.message);}
  }catch(error){await client.close();throw error;}
  const users=db.collection('users'),sessions=db.collection('sessions'),kitchens=db.collection('kitchens'),googleChallenges=db.collection('google_challenges');
  await Promise.all([users.createIndex({email:1},{unique:true}),sessions.createIndex({expiresAt:1},{expireAfterSeconds:0}),users.createIndex({googleSub:1},{unique:true,sparse:true}),googleChallenges.createIndex({expiresAt:1},{expireAfterSeconds:0})]);
  const community=db.collection('community_posts');
  const communityProfiles=db.collection('community_profiles'),communityFollows=db.collection('community_follows');
  const communitySaves=db.collection('community_saves'),communityNotifications=db.collection('community_notifications');
  const communityReports=db.collection('community_reports'),communityBlocks=db.collection('community_blocks');
  const communityLikes=db.collection('community_likes'),communityCommentsData=db.collection('community_comments');
  const communityPollVotes=db.collection('community_poll_votes'),communityCommentLikes=db.collection('community_comment_likes');
  await Promise.all([
    community.createIndex({status:1,createdAt:-1,_id:-1}),community.createIndex({groupId:1,status:1,createdAt:-1,_id:-1}),community.createIndex({userId:1,createdAt:-1}),
    communityLikes.createIndex({postId:1,userId:1},{unique:true}),communityLikes.createIndex({postId:1}),
    communityCommentsData.createIndex({postId:1,createdAt:-1}),
    communityCommentsData.createIndex({'user.id':1}),
    communityCommentLikes.createIndex({commentId:1,userId:1},{unique:true}),communityCommentLikes.createIndex({postId:1}),
    communityPollVotes.createIndex({postId:1,userId:1},{unique:true}),communityPollVotes.createIndex({userId:1}),
    communityFollows.createIndex({followerId:1,followingId:1},{unique:true}),
    communityFollows.createIndex({followingId:1}),
    communityProfiles.createIndex({username:1},{unique:true,sparse:true}),
    communitySaves.createIndex({userId:1,postId:1},{unique:true}),
    communitySaves.createIndex({postId:1}),
    communityNotifications.createIndex({userId:1,createdAt:-1}),
    communityNotifications.createIndex({'actor.id':1}),
    communityReports.createIndex({status:1,createdAt:1}),communityReports.createIndex({postId:1,reporterId:1},{unique:true,partialFilterExpression:{status:'open'}}),
    communityBlocks.createIndex({blockerId:1,blockedId:1},{unique:true}),
    communityBlocks.createIndex({blockedId:1})
  ]);
  const formatPoll=(rawPoll,votesForPost,viewerId)=>{
    if(!rawPoll||!Array.isArray(rawPoll.options)||!rawPoll.options.length)return undefined;
    const counts=new Map();let userVote=null;
    for(const v of votesForPost){
      counts.set(v.optionId,(counts.get(v.optionId)||0)+1);
      if(v.userId===viewerId)userVote=v.optionId;
    }
    return {
      question:rawPoll.question,
      options:rawPoll.options.map(o=>({id:o.id,text:o.text,votes:counts.get(o.id)||0})),
      totalVotes:votesForPost.length,
      userVote
    };
  };
  const blockCache=new Map(),metaCache=new Map();
  const clearBlockCache=(...ids)=>{for(const x of ids)if(x)blockCache.delete(String(x));};
  const clearMetaCache=id=>{if(id)metaCache.delete(String(id));};
  const isBlocked=async(a,b)=>{
    const left=String(a||''),right=String(b||'');
    if(!left||!right||left===right)return false;
    const cached=blockCache.get(left);
    if(cached&&cached.until>Date.now())return cached.ids.includes(right);
    const ids=await blockedUserIds(left);
    return ids.includes(right);
  };
  const blockedUserIds=async(userId)=>{
    const id=String(userId);
    const cached=blockCache.get(id);
    if(cached&&cached.until>Date.now())return cached.ids;
    const rows=await communityBlocks.find({$or:[{blockerId:id},{blockedId:id}]},{projection:{blockerId:1,blockedId:1}}).toArray();
    const ids=rows.map(b=>b.blockerId===id?b.blockedId:b.blockerId);
    if(blockCache.size>=5000)blockCache.clear();
    blockCache.set(id,{ids,until:Date.now()+30000});
    return ids;
  };
  const hydratePosts=async(page,viewerId)=>{
    const ids=page.map(p=>p._id);
    if(!ids.length)return [];
    const pollIds=page.filter(p=>p.poll).map(p=>p._id);
    const excluded=viewerId?await blockedUserIds(viewerId):[];
    const commentMatch=excluded.length?{postId:{$in:ids},'user.id':{$nin:excluded}}:{postId:{$in:ids}};
    const [saved,likeCountRows,myLikes,commentCountRows,topCommentRows,votes] = await Promise.all([
      viewerId?communitySaves.find({userId:viewerId,postId:{$in:ids}},{projection:{postId:1}}).toArray():[],
      communityLikes.aggregate([{$match:{postId:{$in:ids}}},{$group:{_id:'$postId',count:{$sum:1}}}]).toArray(),
      viewerId?communityLikes.find({postId:{$in:ids},userId:viewerId},{projection:{postId:1}}).toArray():[],
      communityCommentsData.aggregate([{$match:{postId:{$in:ids}}},{$group:{_id:'$postId',count:{$sum:1}}}]).toArray(),
      communityCommentsData.aggregate([{$match:commentMatch},{$sort:{createdAt:-1}},{$group:{_id:'$postId',doc:{$first:'$$ROOT'}}}]).toArray(),
      pollIds.length?communityPollVotes.find({postId:{$in:pollIds}},{projection:{postId:1,userId:1,optionId:1}}).toArray():[]
    ]);
    const savedSet=new Set(saved.map(x=>x.postId)),likedSet=new Set(myLikes.map(x=>x.postId));
    const likeCounts=new Map(likeCountRows.map(x=>[x._id,x.count]));
    const commentCounts=new Map(commentCountRows.map(x=>[x._id,x.count]));
    const topComments=new Map(topCommentRows.map(x=>[x._id,x.doc]));
    const votesByPost=new Map();
    for(const v of votes){
      const arr=votesByPost.get(v.postId)||[];arr.push(v);votesByPost.set(v.postId,arr);
    }
    const topIds=[...topComments.values()].map(c=>c._id);
    const [tcCountRows,tcMyLikes]=topIds.length?await Promise.all([
      communityCommentLikes.aggregate([{$match:{commentId:{$in:topIds}}},{$group:{_id:'$commentId',count:{$sum:1}}}]).toArray(),
      viewerId?communityCommentLikes.find({commentId:{$in:topIds},userId:viewerId},{projection:{commentId:1}}).toArray():[]
    ]):[[],[]];
    const cLikeCounts=new Map(tcCountRows.map(x=>[x._id,x.count]));
    const cLikedSet=new Set(tcMyLikes.map(x=>x.commentId));
    return page.map(p=>{
      const tc=topComments.get(p._id);
      const poll=p.poll?formatPoll(p.poll,votesByPost.get(p._id)||[],viewerId):undefined;
      return {
        ...p,
        groupId:p.groupId||'general',
        viewCount:Number(p.viewCount)||0,
        ...(poll?{poll}:{}),
        topComment:tc?{...tc,likeCount:cLikeCounts.get(tc._id)||0,liked:cLikedSet.has(tc._id)}:null,
        liked:likedSet.has(p._id),
        saved:savedSet.has(p._id),
        likeCount:likeCounts.get(p._id)||0,
        commentCount:commentCounts.get(p._id)||0,
        likes:undefined,
        comments:undefined
      };
    });
  };
  const notify=async(userId,actor,type,postId=null)=>{
    if(String(userId)===String(actor.id))return;
    clearMetaCache(userId);
    const profile=await communityProfiles.findOne({_id:String(actor.id)});
    const publicActor={...actor,...(profile?.displayName?{name:profile.displayName}:{}),...(profile?.avatarUrl?{avatar:profile.avatarUrl}:{})};
    await communityNotifications.insertOne({_id:randomUUID(),userId:String(userId),actor:publicActor,type,postId,readAt:null,createdAt:new Date()});
  };
  const profileFor=async(userId)=>{
    const id=String(userId);
    const [user,profile,ownPostDocs,followers,following,comments,votes]=await Promise.all([
      users.findOne({_id:userId},{projection:{_id:1}}),
      communityProfiles.findOne({_id:id}),
      community.find({userId:id,status:{$in:[null,'published']}},{projection:{_id:1}}).toArray(),
      communityFollows.countDocuments({followingId:id}),
      communityFollows.countDocuments({followerId:id}),
      communityCommentsData.countDocuments({'user.id':id}),
      communityPollVotes.countDocuments({userId:id})
    ]);
    if(!user)return null;
    const ownPostIds=ownPostDocs.map(p=>p._id);
    const likesReceived=ownPostIds.length?await communityLikes.countDocuments({postId:{$in:ownPostIds},userId:{$ne:id}}):0;
    const posts=ownPostIds.length;
    const profilePts=(profile?.avatarUrl?4:0)+(profile?.bio?6:0);
    const points=posts*10+comments*4+likesReceived*2+votes*2+profilePts;
    const nextMilestone=Math.ceil(Math.max(1,points)/200)*200;
    return {
      _id:id,
      username:profile?.username||'cook_'+id.slice(0,7),
      displayName:profile?.displayName||'Mealday cook',
      bio:profile?.bio||'',
      avatarUrl:profile?.avatarUrl||'',
      followers,following,posts,commentsCount:comments,
      points,nextMilestone,
      pointsBreakdown:{posts:posts*10,comments:comments*4,likesReceived:likesReceived*2,votes:votes*2,profile:profilePts}
    };
  };
  return {
    async communityQuickMeta(userId){
      const id=String(userId);
      const cached=metaCache.get(id);
      if(cached&&cached.until>Date.now())return cached.value;
      const [profile,unreadCount]=await Promise.all([
        communityProfiles.findOne({_id:id},{projection:{displayName:1,avatarUrl:1,bio:1}}),
        communityNotifications.countDocuments({userId:id,readAt:null})
      ]);
      const value={unreadCount,me:{displayName:profile?.displayName||'Mealday cook',avatarUrl:profile?.avatarUrl||''}};
      if(metaCache.size>=5000)metaCache.clear();
      metaCache.set(id,{value,until:Date.now()+15000});
      return value;
    },
    async communityGroupCounts(){
      const rows=await community.aggregate([
        {$match:{status:{$in:[null,'published']}}},
        {$group:{_id:{$ifNull:['$groupId','general']},count:{$sum:1}}}
      ]).toArray();
      const map={};for(const r of rows)map[r._id]=r.count;return map;
    },
    async communityFeed({userId,cursor='',limit=20,groupId=''}){
      const excluded=await blockedUserIds(userId);
      const filter={status:{$in:[null,'published']},userId:{$nin:excluded}};
      if(groupId&&groupId!=='all'){
        filter.groupId=groupId==='general'?{$in:[null,'','general']}:groupId;
      }
      if(cursor){try{const [stamp,id]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(id&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))filter.$or=[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:id}}];}catch{}}
      const rows=await community.find(filter).sort({createdAt:-1,_id:-1}).limit(Math.min(30,limit)+1).toArray();
      const page=rows.slice(0,Math.min(30,limit));
      return {posts:await hydratePosts(page,userId),next:rows.length>page.length?Buffer.from(String(page.at(-1).createdAt.getTime())+'|'+page.at(-1)._id).toString('base64url'):null};
    },
    async incrementCommunityPostView(postId,viewerId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}},{projection:{userId:1,viewCount:1}});
      if(!post)return null;
      if(await isBlocked(viewerId,post.userId))return null;
      await community.updateOne({_id:postId},{$inc:{viewCount:1}});
      return {viewCount:(Number(post.viewCount)||0)+1};
    },
    async voteCommunityPoll(postId,userId,optionId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post||!post.poll)return null;
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      if(!post.poll.options.some(o=>o.id===optionId))throw Object.assign(Error('Choose a valid poll option.'),{status:400});
      await communityPollVotes.updateOne({postId,userId:String(userId)},{$set:{optionId,updatedAt:new Date()},$setOnInsert:{createdAt:new Date()}},{upsert:true});
      const votes=await communityPollVotes.find({postId},{projection:{userId:1,optionId:1}}).toArray();
      return {poll:formatPoll(post.poll,votes,String(userId))};
    },
    async toggleCommunityCommentLike(postId,commentId,userId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return null;
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const comment=await communityCommentsData.findOne({_id:commentId,postId});
      if(!comment)return null;
      if(await isBlocked(userId,comment.user?.id))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const existing=await communityCommentLikes.deleteOne({commentId,userId:String(userId)});
      let liked=false;
      if(!existing.deletedCount){try{await communityCommentLikes.insertOne({commentId,postId,userId:String(userId),createdAt:new Date()});liked=true;}catch(err){if(err.code!==11000)throw err;liked=true;}}
      return {liked,likeCount:await communityCommentLikes.countDocuments({commentId})};
    },
    async communityUserComments(userId,viewerId){
      if(await isBlocked(viewerId,userId))return {comments:[]};
      const rows=await communityCommentsData.find({'user.id':String(userId)}).sort({createdAt:-1}).limit(30).toArray();
      const postIds=[...new Set(rows.map(r=>r.postId).filter(Boolean))];
      const posts=postIds.length?await community.find({_id:{$in:postIds},status:{$in:[null,'published']}},{projection:{_id:1,caption:1,author:1,groupId:1}}).toArray():[];
      const map=new Map(posts.map(p=>[p._id,p]));
      return {comments:rows.filter(r=>map.has(r.postId)).map(r=>{const p=map.get(r.postId);return {...r,postCaption:String(p.caption||'').slice(0,90),postAuthor:p.author?.name||'Mealday cook',groupId:p.groupId||'general'};})};
    },
    async communityPostById(postId,viewerId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return null;
      if(await isBlocked(viewerId,post.userId))return null;
      return (await hydratePosts([post],viewerId))[0]||null;
    },
    async updateCommunityPost(postId,userId,caption){
      const existing=await community.findOne({_id:postId,userId:String(userId),status:{$in:[null,'published']}});
      if(!existing)return null;
      const cleanCaption=String(caption??'').trim().slice(0,1200);
      if(!cleanCaption&&!existing.mediaUrl)throw Object.assign(Error('Add a photo or a caption.'),{status:400});
      const editedAt=new Date();
      await community.updateOne({_id:postId,userId:String(userId)},{$set:{caption:cleanCaption,editedAt}});
      return (await hydratePosts([{...existing,caption:cleanCaption,editedAt}],String(userId)))[0];
    },
    async createCommunityPost(post){const profile=await communityProfiles.findOne({_id:post.userId});const author={...post.author,...(profile?.displayName?{name:profile.displayName}:{}),...(profile?.avatarUrl?{avatar:profile.avatarUrl}:{})};await community.insertOne({...post,author,status:'published',likes:[],comments:[]});},
    async toggleCommunityLike(postId,userId,actor){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});if(!post)return null;
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const existing=await communityLikes.deleteOne({postId,userId});
      let liked=false;
      if(!existing.deletedCount){try{await communityLikes.insertOne({postId,userId,createdAt:new Date()});liked=true;}catch(error){if(error.code!==11000)throw error;liked=true;}}
      if(liked)await notify(post.userId,actor,'like',postId);
      return {liked,likeCount:await communityLikes.countDocuments({postId}),commentCount:await communityCommentsData.countDocuments({postId})};
    },
    async communityComments(postId,viewerId=''){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return {comments:[]};
      if(viewerId&&await isBlocked(viewerId,post.userId))return {comments:[]};
      const excluded=viewerId?new Set(await blockedUserIds(viewerId)):new Set();
      const comments=(await communityCommentsData.find({postId}).sort({createdAt:-1}).limit(100).toArray()).reverse().filter(c=>!excluded.has(String(c.user?.id||'')));
      const cIds=comments.map(c=>c._id);
      const likes=cIds.length?await communityCommentLikes.find({commentId:{$in:cIds}},{projection:{commentId:1,userId:1}}).toArray():[];
      const counts=new Map(),likedSet=new Set();
      for(const l of likes){counts.set(l.commentId,(counts.get(l.commentId)||0)+1);if(viewerId&&l.userId===String(viewerId))likedSet.add(l.commentId);}
      return {comments:comments.map(c=>({...c,likeCount:counts.get(c._id)||0,liked:likedSet.has(c._id)}))};
    },
    async addCommunityComment(postId,comment){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});if(!post)return null;
      if(await isBlocked(comment.user.id,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const profile=await communityProfiles.findOne({_id:String(comment.user.id)});
      const publicUser={...comment.user,...(profile?.displayName?{name:profile.displayName}:{}),...(profile?.avatarUrl?{avatar:profile.avatarUrl}:{})};
      const record={_id:comment._id,postId,user:publicUser,text:comment.text,createdAt:comment.createdAt};
      await communityCommentsData.insertOne(record);
      await notify(post.userId,comment.user,'comment',postId);
      return {comment:record,commentCount:await communityCommentsData.countDocuments({postId})};
    },
    async removeCommunityComment(postId,commentId,userId,isAdmin=false){
      const filter=isAdmin?{_id:commentId,postId}:{_id:commentId,postId,'user.id':String(userId)};
      const result=await communityCommentsData.deleteOne(filter);
      if(!result.deletedCount)return null;
      await communityCommentLikes.deleteMany({commentId});
      return {ok:true,commentCount:await communityCommentsData.countDocuments({postId})};
    },
    async communityProfile(userId,viewerId){const profile=await profileFor(userId);if(!profile)return null;return {...profile,isFollowing:viewerId!==userId?!!(await communityFollows.findOne({followerId:viewerId,followingId:userId})):false,blocked:!!(await communityBlocks.findOne({blockerId:viewerId,blockedId:userId}))};},
    async communityUserPosts(userId,viewerId){
      if(await communityBlocks.findOne({$or:[{blockerId:viewerId,blockedId:userId},{blockerId:userId,blockedId:viewerId}]}))return {posts:[]};
      const page=await community.find({userId,status:{$in:[null,'published']}}).sort({createdAt:-1,_id:-1}).limit(30).toArray();
      return {posts:await hydratePosts(page,viewerId)};
    },
    async updateCommunityProfile(userId,patch){
      const username=String(patch.username||'').trim().toLowerCase();
      if(username&&!/^[a-z0-9_]{3,24}$/.test(username))throw Object.assign(Error('Username must be 3–24 characters: letters, numbers or underscore.'),{status:400});
      const fields={displayName:String(patch.displayName||'').trim().slice(0,60),bio:String(patch.bio||'').trim().slice(0,180),avatarUrl:String(patch.avatarUrl||'').trim().slice(0,500)};
      if(!fields.displayName)throw Object.assign(Error('Add a display name.'),{status:400});
      if(fields.avatarUrl&&!/^https:\/\//i.test(fields.avatarUrl))throw Object.assign(Error('Profile photo URL must use HTTPS.'),{status:400});
      if(username)fields.username=username;
      try{await communityProfiles.updateOne({_id:String(userId)},{$set:fields,$setOnInsert:{createdAt:new Date()}},{upsert:true});}
      catch(error){if(error.code===11000)throw Object.assign(Error('That username is already taken.'),{status:409});throw error;}
      const id=String(userId);
      await Promise.all([
        community.updateMany({userId:id},{$set:{'author.name':fields.displayName,'author.avatar':fields.avatarUrl}}),
        communityCommentsData.updateMany({'user.id':id},{$set:{'user.name':fields.displayName,'user.avatar':fields.avatarUrl}}),
        communityNotifications.updateMany({'actor.id':id},{$set:{'actor.name':fields.displayName,'actor.avatar':fields.avatarUrl}})
      ]);
      clearMetaCache(id);
      return profileFor(userId);
    },
    async toggleCommunityFollow(targetId,followerId,actor){
      if(targetId===followerId)throw Object.assign(Error('You cannot follow yourself.'),{status:400});
      if(await communityBlocks.findOne({$or:[{blockerId:followerId,blockedId:targetId},{blockerId:targetId,blockedId:followerId}]}))throw Object.assign(Error('Follow unavailable for this account.'),{status:403});
      const key={followerId,followingId:targetId},existing=await communityFollows.findOne(key);
      if(existing)await communityFollows.deleteOne({_id:existing._id});else{await communityFollows.insertOne({...key,createdAt:new Date()});await notify(targetId,actor,'follow');}
      return {following:!existing,followers:await communityFollows.countDocuments({followingId:targetId})};
    },
    async toggleCommunitySave(postId,userId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});if(!post)return null;
      const key={userId,postId},existing=await communitySaves.findOne(key);
      if(existing){await communitySaves.deleteOne({_id:existing._id});return {saved:false};}
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      await communitySaves.insertOne({...key,createdAt:new Date()});
      return {saved:true};
    },
    async savedCommunityPosts(userId,{cursor='',limit=20}={}){
      const excluded=await blockedUserIds(userId);
      const saves=await communitySaves.find({userId}).sort({createdAt:-1,_id:-1}).limit(Math.min(30,limit)).toArray();
      const ids=saves.map(s=>s.postId);
      const posts=await community.find({_id:{$in:ids},status:{$in:[null,'published']},userId:{$nin:excluded}}).toArray();
      const map=new Map(posts.map(p=>[p._id,p]));
      const ordered=ids.map(id=>map.get(id)).filter(Boolean);
      return {posts:await hydratePosts(ordered,userId),next:null};
    },
    async communityUnreadCount(userId){return communityNotifications.countDocuments({userId:String(userId),readAt:null});},
    async communityNotifications(userId){
      const id=String(userId);
      const [notifications,unreadCount]=await Promise.all([
        communityNotifications.find({userId:id}).sort({createdAt:-1}).limit(50).toArray(),
        communityNotifications.countDocuments({userId:id,readAt:null})
      ]);
      return {notifications,unreadCount};
    },
    async markCommunityNotificationsRead(userId){clearMetaCache(userId);await communityNotifications.updateMany({userId,readAt:null},{$set:{readAt:new Date()}});return {ok:true};},
    async toggleCommunityBlock(blockerId,blockedId){
      if(blockerId===blockedId)throw Object.assign(Error('You cannot block yourself.'),{status:400});
      const key={blockerId,blockedId},existing=await communityBlocks.findOne(key);
      if(existing)await communityBlocks.deleteOne({_id:existing._id});else{await communityBlocks.insertOne({...key,createdAt:new Date()});await communityFollows.deleteMany({$or:[{followerId:blockerId,followingId:blockedId},{followerId:blockedId,followingId:blockerId}]});}
      clearBlockCache(blockerId,blockedId);
      return {blocked:!existing};
    },
    async reportCommunityPost(postId,reporterId,reason,details){
      if(!await community.findOne({_id:postId}))return null;
      const existing=await communityReports.findOne({postId,reporterId,status:'open'});
      if(existing)return {reported:true,duplicate:true};
      try{await communityReports.insertOne({_id:randomUUID(),postId,reporterId,reason,details,status:'open',createdAt:new Date()});}
      catch(error){if(error.code===11000)return {reported:true,duplicate:true};throw error;}
      return {reported:true};
    },
    async communityModerationQueue(){
      const reports=await communityReports.find({status:'open'}).sort({createdAt:1}).limit(100).toArray();
      const postIds=[...new Set(reports.map(r=>r.postId).filter(Boolean))];
      const postDocs=postIds.length?await community.find({_id:{$in:postIds}},{projection:{_id:1,userId:1,author:1,caption:1,mediaUrl:1,mediaType:1,status:1,createdAt:1}}).toArray():[];
      const postMap=new Map(postDocs.map(p=>[p._id,p]));
      return {reports:reports.map(r=>({...r,post:postMap.get(r.postId)||null}))};
    },
    async moderateCommunityReport(reportId,adminId,action){
      const report=await communityReports.findOne({_id:reportId,status:'open'});if(!report)return null;
      const status=action==='hide'?'actioned':'dismissed';
      if(action==='hide')await community.updateOne({_id:report.postId},{$set:{status:'hidden',moderatedAt:new Date(),moderatedBy:adminId}});
      else if(action==='restore')await community.updateOne({_id:report.postId},{$set:{status:'published',moderatedAt:new Date(),moderatedBy:adminId}});
      await communityReports.updateOne({_id:reportId},{$set:{status,action,reviewedAt:new Date(),reviewedBy:adminId}});
      return {ok:true,status};
    },
    async hiddenCommunityPosts(){return {posts:await community.find({status:'hidden'}).sort({moderatedAt:-1}).limit(100).toArray()};},
    async restoreCommunityPost(postId,adminId){
      const result=await community.updateOne({_id:postId,status:'hidden'},{$set:{status:'published',moderatedAt:new Date(),moderatedBy:adminId}});
      if(result.matchedCount)await communityReports.updateMany({postId,status:'actioned'},{$set:{status:'restored',restoredAt:new Date()}});
      return result.matchedCount>0;
    },
    async removeCommunityPost(postId,userId,isAdmin=false){
      const filter=isAdmin?{_id:postId}:{_id:postId,userId};
      const result=await community.deleteOne(filter);
      if(result.deletedCount)await Promise.all([
        communityLikes.deleteMany({postId}),communityCommentsData.deleteMany({postId}),communityCommentLikes.deleteMany({postId}),communityPollVotes.deleteMany({postId}),communitySaves.deleteMany({postId}),
        communityNotifications.deleteMany({postId}),communityReports.updateMany({postId},{$set:{status:'dismissed',reviewedAt:new Date()}})
      ]);
      return result.deletedCount>0;
    },

    close:()=>client.close(),
    ping:()=>db.command({ping:1}),
    async saveFeedback(submission){
      const inbox=db.collection('feedback_submissions');
      try{
        await inbox.insertOne({...submission,createdAt:new Date(),status:'new'},{writeConcern:{w:'majority'}});
        return true;
      }catch(error){
        if(error.code!==11000)throw error;
        const previous=await inbox.findOne({_id:submission._id},{readConcern:{level:'majority'}});
        if(!previous)throw error;
        return Object.entries(submission).every(([key,value])=>previous[key]===value);
      }
    },
    // One shared record per fixed catalogue SKU. Never store customer quantities.
    async readLuluPacks(ids){
      return db.collection('lulu_catalogue').find({_id:{$in:ids}},{projection:{entry:1}}).toArray();
    },
    async readLuluPack(sku){
      const doc=await db.collection('lulu_catalogue').findOne({_id:sku});
      return doc?.entry;
    },
    async cacheLuluPack(sku,entry){
      await db.collection('lulu_catalogue').updateOne({_id:sku},{$set:{entry}},{upsert:true});
    },
    async reservePriceCredits(day,cost,limit,provider='reef'){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(cost)||cost<1||!Number.isInteger(limit)||limit<cost)return false;
      const usage=db.collection('price_api_usage'),id=provider+':'+day;
      try{await usage.updateOne({_id:id},{$setOnInsert:{spent:0}},{upsert:true});}catch(error){if(error.code!==11000)throw error;}
      return (await usage.updateOne({_id:id,spent:{$lte:limit-cost}},{$inc:{spent:cost}})).modifiedCount===1;
    },
    async reservePhotoCalories(userId,day,limit,perUserLimit=3){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(limit)||limit<1||limit>1000||
        !Number.isInteger(perUserLimit)||perUserLimit<1||perUserLimit>20)return false;
      const usage=db.collection('photo_calorie_usage');
      const consume=async(id,cap)=>{
        try{await usage.updateOne({_id:id},{$setOnInsert:{count:0}},{upsert:true});}catch(error){if(error.code!==11000)throw error;}
        return (await usage.updateOne({_id:id,count:{$lt:cap}},{$inc:{count:1}})).modifiedCount===1;
      };
      return await consume('user:'+day+':'+userId,perUserLimit)&&await consume('total:'+day,limit);
    },
    storePriceRecords:(shop,city,keys)=>db.collection('store_price_records').find({shop,city,ingredientId:{$in:keys}},{projection:{_id:0}}).limit(2001).toArray(),
    publishedRecipe:id=>db.collection('recipes').findOne({id,published:true},{projection:{_id:0,id:1,data:1,ingredients:1,photo:1,published:1}}),
    publishedRecipes:()=>db.collection('recipes').find({published:true},{projection:{_id:0,id:1,data:1,ingredients:1,photo:1,published:1}}).sort({id:1}).limit(2001).toArray(),
    userByEmail:email=>users.findOne({email}),
    async createUser(user){try{await users.insertOne(user);return true;}catch(e){if(e.code===11000)return false;throw e;}},
    // A hashed token also satisfies the earlier root app's unique token index.
    saveSession:record=>transactions?client.withSession(session=>session.withTransaction(async()=>{
      const owner=await users.updateOne({_id:record.userId},{$inc:{accountWriteVersion:1}},{session});
      if(!owner.matchedCount)throw Object.assign(Error('This account is no longer available.'),{status:401});
      await sessions.insertOne({...record,token:record._id},{session});
    })):sessions.insertOne({...record,token:record._id}),
    session:id=>sessions.findOne({_id:id,expiresAt:{$gt:new Date()}}),
    deleteSession:id=>sessions.deleteOne({_id:id}),
    issueGoogleChallenge:challenge=>googleChallenges.insertOne(challenge),
    consumeGoogleChallenge:(hash,at)=>googleChallenges.findOneAndDelete({_id:hash,expiresAt:{$gt:at}}),
    markGoogleReauthenticated:(id,at)=>sessions.updateOne({_id:id},{$set:{deleteVerifiedAt:at}}),
    async googleUser({sub,email,authoritative},{allowRegistration=true}={}){
      if(!transactions)throw Object.assign(Error('Google sign-in requires a MongoDB replica set.'),{status:503});
      return client.withSession(session=>session.withTransaction(async()=>{
        let user=await users.findOne({googleSub:sub},{session});
        if(user){
          if(user.email!==email){
            if(await users.findOne({email},{session}))throw Object.assign(Error('This Google email is already linked to another account.'),{status:409});
            await users.updateOne({_id:user._id},{$set:{email}},{session});user={...user,email};
          }
          return user;
        }
        user=await users.findOne({email},{session});
        if(user){
          if(user.googleSub||!authoritative)throw Object.assign(Error('This existing account cannot be linked automatically. Your saved data has been kept.'),{status:409});
          const version=(user.authVersion||0)+1;
          await users.updateOne({_id:user._id},{$set:{googleSub:sub,emailVerifiedAt:new Date().toISOString(),authVersion:version},$unset:{password:'',passwordHash:'',salt:'',verificationRequired:'',resetEmailHash:'',resetEmailExpiresAt:'',verifyEmailHash:'',verifyEmailExpiresAt:''}},{session});
          await sessions.deleteMany({userId:user._id},{session});
          return {...user,googleSub:sub,authVersion:version};
        }
        if(!allowRegistration)throw Object.assign(Error('New accounts are not enabled.'),{status:403});
        user={_id:randomUUID(),email,googleSub:sub,emailVerifiedAt:new Date().toISOString(),createdAt:new Date().toISOString(),authVersion:0};
        await users.insertOne(user,{session});return user;
      }));
    },
    kitchen:userId=>kitchens.findOne({_id:userId}),
    async deleteAccount(userId,authVersion){
      if(!transactions)throw Object.assign(Error('Account deletion requires a MongoDB replica set. Contact the service administrator.'),{status:503});
      return client.withSession(session=>session.withTransaction(async()=>{
        const user=await users.findOne({_id:userId},{session});
        if(!user||(user.authVersion||0)!==authVersion)return false;
        const id=String(userId);
        const userPosts=await community.find({userId:id},{projection:{_id:1},session}).toArray();
        const postIds=userPosts.map(p=>p._id);
        await users.deleteOne({_id:userId},{session});
        await kitchens.deleteMany({_id:userId},{session});
        await sessions.deleteMany({userId},{session});
        await db.collection('accounts').deleteMany({userId},{session});
        await db.collection('plan_history').deleteMany({userId},{session});
        await googleChallenges.deleteMany({userId},{session});
        await community.deleteMany({userId:id},{session});
        await communityProfiles.deleteMany({_id:id},{session});
        await communityFollows.deleteMany({$or:[{followerId:id},{followingId:id}]},{session});
        await communityLikes.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityCommentsData.deleteMany(postIds.length?{$or:[{'user.id':id},{postId:{$in:postIds}}]}:{'user.id':id},{session});
        await communitySaves.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityNotifications.deleteMany(postIds.length?{$or:[{userId:id},{'actor.id':id},{postId:{$in:postIds}}]}:{$or:[{userId:id},{'actor.id':id}]},{session});
        await communityReports.deleteMany(postIds.length?{$or:[{reporterId:id},{postId:{$in:postIds}}]}:{reporterId:id},{session});
        await communityCommentLikes.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityPollVotes.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityBlocks.deleteMany({$or:[{blockerId:id},{blockedId:id}]},{session});
        return true;
      }));
    },
    async saveKitchen(userId,revision,data){
      if(transactions)return client.withSession(session=>session.withTransaction(async()=>{
        const owner=await users.updateOne({_id:userId},{$inc:{accountWriteVersion:1}},{session});
        if(!owner.matchedCount)throw Object.assign(Error('This account is no longer available.'),{status:401});
        const old=await kitchens.findOne({_id:userId},{session});
        if((old?.revision||0)!==revision)return null;
        const value={data,revision:revision+1,updatedAt:new Date().toISOString()};
        if(!old)await kitchens.insertOne({_id:userId,...value},{session});
        else await kitchens.updateOne({_id:userId,revision},{$set:value},{session});
        return value;
      }));
      const value={data,revision:revision+1,updatedAt:new Date().toISOString()};
      if(revision===0){try{await kitchens.insertOne({_id:userId,...value});return value;}catch(e){if(e.code===11000)return null;throw e;}}
      const result=await kitchens.updateOne({_id:userId,revision},{$set:value});return result.matchedCount?value:null;
    }
  };
}
