import {randomUUID} from 'node:crypto';
import {seedRecipes} from './recipe-catalogue.mjs';
import {installDinnerCoverage} from './dinner-coverage.mjs';
import {liveCatalogue} from './live-catalogue.mjs';
import {defaultDisplayNameFromEmail} from './community.mjs';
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
  const communityCommentReports=db.collection('community_comment_reports');
  const communityMutes=db.collection('community_mutes'),communityAudit=db.collection('community_audit');
  await Promise.all([
    community.createIndex({status:1,createdAt:-1,_id:-1}),community.createIndex({groupId:1,status:1,createdAt:-1,_id:-1}),community.createIndex({userId:1,createdAt:-1}),
    communityLikes.createIndex({postId:1,userId:1},{unique:true}),communityLikes.createIndex({postId:1}),
    communityCommentsData.createIndex({postId:1,createdAt:-1}),
    communityCommentsData.createIndex({'user.id':1}),
    communityCommentLikes.createIndex({commentId:1,userId:1},{unique:true}),communityCommentLikes.createIndex({postId:1}),
    communityCommentReports.createIndex({status:1,createdAt:1}),communityCommentReports.createIndex({commentId:1,reporterId:1},{unique:true,partialFilterExpression:{status:'open'}}),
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
    communityBlocks.createIndex({blockedId:1}),
    communityMutes.createIndex({userId:1},{unique:true}),
    communityAudit.createIndex({createdAt:-1})
  ]);
  const recordAudit=async(adminId,action,targetType,targetId,detail='')=>{
    try{await communityAudit.insertOne({_id:randomUUID(),adminId:String(adminId||''),action:String(action),targetType:String(targetType),targetId:String(targetId||''),detail:String(detail||'').slice(0,200),createdAt:new Date()});}catch{}
  };
  const activeMuteFor=async(userId)=>{
    const id=String(userId||'');if(!id)return null;
    const m=await communityMutes.findOne({userId:id});
    if(!m)return null;
    if(!m.permanent&&m.mutedUntil&&new Date(m.mutedUntil).getTime()<=Date.now()){
      await communityMutes.deleteOne({userId:id});return null;
    }
    return m;
  };
  const formatPoll=(rawPoll,votesForPost,viewerId)=>{
    if(!rawPoll||!Array.isArray(rawPoll.options)||!rawPoll.options.length)return undefined;
    const counts=new Map();let userVote=null;
    for(const v of votesForPost){
      counts.set(v.optionId,(counts.get(v.optionId)||0)+1);
      if(v.userId===viewerId)userVote=v.optionId;
    }
    return {
      question:rawPoll.question,
      closed:!!rawPoll.closed,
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
    const needNames=[];
    for(const p of page){if(isDefaultName(p.author?.name)&&p.userId)needNames.push(p.userId);const tc=topComments.get(p._id);if(tc&&isDefaultName(tc.user?.name)&&tc.user?.id)needNames.push(tc.user.id);}
    const fallbackNames=await resolveDefaultNames(needNames);
    return page.map(p=>{
      const tc=topComments.get(p._id);
      const poll=p.poll?formatPoll(p.poll,votesByPost.get(p._id)||[],viewerId):undefined;
      const author=isDefaultName(p.author?.name)?{...p.author,name:fallbackNames.get(String(p.userId))||'Mealday cook'}:p.author;
      const topComment=tc?{...tc,user:isDefaultName(tc.user?.name)?{...tc.user,name:fallbackNames.get(String(tc.user?.id))||'Mealday cook'}:tc.user,likeCount:cLikeCounts.get(tc._id)||0,liked:cLikedSet.has(tc._id)}:null;
      return {
        ...p,
        author,
        groupId:p.groupId||'general',
        viewCount:Number(p.viewCount)||0,
        commentsLocked:!!p.commentsLocked,
        pinned:!!p.pinned,
        ...(poll?{poll}:{}),
        topComment,
        liked:likedSet.has(p._id),
        saved:savedSet.has(p._id),
        likeCount:likeCounts.get(p._id)||0,
        commentCount:commentCounts.get(p._id)||0,
        likes:undefined,
        comments:undefined
      };
    });
  };
  const isDefaultName=name=>!String(name||'').trim()||String(name||'').trim()==='Mealday cook';
  const resolveDefaultNames=async(ids)=>{
    const unique=[...new Set(ids.filter(Boolean).map(String))];
    if(!unique.length)return new Map();
    const rows=await users.find({_id:{$in:unique}},{projection:{_id:1,email:1}}).toArray();
    return new Map(rows.map(u=>[String(u._id),defaultDisplayNameFromEmail(u.email)]));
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
    const [user,profile,ownPostDocs,comments,votes]=await Promise.all([
      users.findOne({_id:userId},{projection:{_id:1,email:1}}),
      communityProfiles.findOne({_id:id}),
      community.find({userId:id,status:{$in:[null,'published']}},{projection:{_id:1}}).toArray(),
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
      displayName:isDefaultName(profile?.displayName)?defaultDisplayNameFromEmail(user.email):profile.displayName,
      bio:profile?.bio||'',
      avatarUrl:profile?.avatarUrl||'',
      posts,commentsCount:comments,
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
        communityNotifications.countDocuments({userId:id,readAt:null,type:{$ne:'follow'}})
      ]);
      const displayName=isDefaultName(profile?.displayName)?defaultDisplayNameFromEmail((await users.findOne({_id:id},{projection:{email:1}}))?.email):profile.displayName;
      const value={unreadCount,me:{displayName,avatarUrl:profile?.avatarUrl||''}};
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
    async communityFeed({userId,cursor='',limit=20,groupId='',q='',sort='latest'}){
      const excluded=await blockedUserIds(userId);
      const filter={status:{$in:[null,'published']},userId:{$nin:excluded}};
      if(groupId&&groupId!=='all'){
        filter.groupId=groupId==='general'?{$in:[null,'','general']}:groupId;
      }
      const query=String(q||'').trim().slice(0,80);
      const andClauses=[];
      if(query){
        const rx=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
        andClauses.push({$or:[{caption:rx},{'author.name':rx},{'recipe.name':rx}]});
      }
      const take=Math.min(30,limit);
      if(sort==='popular'){
        if(andClauses.length)filter.$and=andClauses;
        const skip=Math.max(0,Number.parseInt(cursor,10)||0);
        const rows=await community.aggregate([
          {$match:filter},
          {$lookup:{from:'community_likes',localField:'_id',foreignField:'postId',as:'_lk'}},
          {$addFields:{_likeCount:{$size:'$_lk'},_isPinned:{$cond:[{$eq:['$pinned',true]},1,0]}}},
          {$sort:{_isPinned:-1,_likeCount:-1,createdAt:-1,_id:-1}},
          {$skip:skip},
          {$limit:take+1},
          {$project:{_lk:0,_likeCount:0,_isPinned:0}}
        ]).toArray();
        const page=rows.slice(0,take);
        return {posts:await hydratePosts(page,userId),next:rows.length>page.length?String(skip+page.length):null};
      }
      if(cursor){try{const [stamp,id]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(id&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))andClauses.push({$or:[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:id}}]});}catch{}}
      if(andClauses.length)filter.$and=andClauses;
      const rows=await community.find(filter).sort({pinned:-1,createdAt:-1,_id:-1}).limit(take+1).toArray();
      const page=rows.slice(0,take);
      return {posts:await hydratePosts(page,userId),next:rows.length>page.length?Buffer.from(String(page.at(-1).createdAt.getTime())+'|'+page.at(-1)._id).toString('base64url'):null};
    },
    async searchCommunityUsers(q,viewerId){
      const query=String(q||'').trim().slice(0,60);
      if(!query)return {users:[]};
      const rx=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
      const excluded=await blockedUserIds(viewerId);
      const userDocs=await users.find({_id:{$nin:excluded}},{projection:{_id:1,email:1}}).limit(200).toArray();
      const ids=userDocs.map(u=>String(u._id));
      const profiles=ids.length?await communityProfiles.find({_id:{$in:ids}}).toArray():[];
      const pMap=new Map(profiles.map(p=>[String(p._id),p]));
      const results=[];
      for(const u of userDocs){
        const id=String(u._id),p=pMap.get(id);
        const displayName=isDefaultName(p?.displayName)?defaultDisplayNameFromEmail(u.email):p.displayName;
        const username=p?.username||'cook_'+id.slice(0,7);
        if(rx.test(displayName)||rx.test(username))results.push({_id:id,displayName,username,avatarUrl:p?.avatarUrl||''});
        if(results.length>=20)break;
      }
      return {users:results};
    },
    async communityBlockedUsers(userId){
      const id=String(userId);
      const rows=await communityBlocks.find({blockerId:id}).sort({createdAt:-1}).limit(100).toArray();
      const ids=rows.map(r=>r.blockedId);
      if(!ids.length)return {users:[]};
      const profiles=await communityProfiles.find({_id:{$in:ids}}).toArray();
      const pMap=new Map(profiles.map(p=>[p._id,p]));
      const fallbackNames=await resolveDefaultNames(ids.filter(uid=>isDefaultName(pMap.get(uid)?.displayName)));
      return {users:ids.map(uid=>{const p=pMap.get(uid);return {_id:uid,displayName:isDefaultName(p?.displayName)?(fallbackNames.get(String(uid))||'Mealday cook'):p.displayName,username:p?.username||'cook_'+uid.slice(0,7),avatarUrl:p?.avatarUrl||''};})};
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
      if(post.poll.closed)throw Object.assign(Error('This poll is closed.'),{status:400});
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      if(!post.poll.options.some(o=>o.id===optionId))throw Object.assign(Error('Choose a valid poll option.'),{status:400});
      await communityPollVotes.updateOne({postId,userId:String(userId)},{$set:{optionId,updatedAt:new Date()},$setOnInsert:{createdAt:new Date()}},{upsert:true});
      const votes=await communityPollVotes.find({postId},{projection:{userId:1,optionId:1}}).toArray();
      return {poll:formatPoll(post.poll,votes,String(userId))};
    },
    async toggleCommunityPollClosed(postId,userId,isAdmin=false){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post||!post.poll)return null;
      if(!isAdmin&&String(post.userId)!==String(userId))throw Object.assign(Error('Only the author or a moderator can close this poll.'),{status:403});
      const nextClosed=!post.poll.closed;
      await community.updateOne({_id:postId},{$set:{'poll.closed':nextClosed}});
      const votes=await communityPollVotes.find({postId},{projection:{userId:1,optionId:1}}).toArray();
      return {closed:nextClosed,poll:formatPoll({...post.poll,closed:nextClosed},votes,String(userId))};
    },
    async toggleCommunityPin(postId,adminId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return null;
      const nextPinned=!post.pinned;
      await community.updateOne({_id:postId},{$set:{pinned:nextPinned,pinnedAt:nextPinned?new Date():null,pinnedBy:nextPinned?String(adminId):null}});
      await recordAudit(adminId,nextPinned?'pin_post':'unpin_post','post',postId,String(post.caption||'').slice(0,80));
      return {pinned:nextPinned};
    },
    async toggleCommunityCommentsLock(postId,adminId){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return null;
      const nextLocked=!post.commentsLocked;
      await community.updateOne({_id:postId},{$set:{commentsLocked:nextLocked}});
      await recordAudit(adminId,nextLocked?'lock_comments':'unlock_comments','post',postId,String(post.caption||'').slice(0,80));
      return {commentsLocked:nextLocked};
    },
    async isCommunityUserMuted(userId){
      const m=await activeMuteFor(userId);
      if(!m)return null;
      return {permanent:!!m.permanent,mutedUntil:m.mutedUntil||null,reason:m.reason||''};
    },
    async communityOpenReportsCount(){
      const [a,b]=await Promise.all([communityReports.countDocuments({status:'open'}),communityCommentReports.countDocuments({status:'open'})]);
      return a+b;
    },
    async communityAdminOverview(){
      const weekAgo=new Date(Date.now()-7*86400000);
      const [posts,comments,likes,usersCount,openPostReports,openCommentReports,hiddenPosts,mutedRows,activePostUsers,activeCommentUsers,groupRows]=await Promise.all([
        community.countDocuments({status:{$in:[null,'published']}}),
        communityCommentsData.countDocuments({}),
        communityLikes.countDocuments({}),
        communityProfiles.countDocuments({}),
        communityReports.countDocuments({status:'open'}),
        communityCommentReports.countDocuments({status:'open'}),
        community.countDocuments({status:'hidden'}),
        communityMutes.find({$or:[{permanent:true},{mutedUntil:{$gt:new Date()}}]}).toArray(),
        community.distinct('userId',{createdAt:{$gte:weekAgo},status:{$in:[null,'published']}}),
        communityCommentsData.distinct('user.id',{createdAt:{$gte:weekAgo}}),
        community.aggregate([{$match:{status:{$in:[null,'published']}}},{$group:{_id:{$ifNull:['$groupId','general']},count:{$sum:1}}},{$sort:{count:-1}},{$limit:5}]).toArray()
      ]);
      const active7d=new Set([...activePostUsers,...activeCommentUsers].map(String)).size;
      return {posts,comments,likes,users:usersCount,active7d,openReports:openPostReports+openCommentReports,hiddenPosts,mutedUsers:mutedRows.length,topGroups:groupRows.map(g=>({id:g._id,count:g.count}))};
    },
    async communityModerationHistory(){
      const [reports,cReports]=await Promise.all([
        communityReports.find({status:{$ne:'open'}}).sort({reviewedAt:-1,restoredAt:-1,createdAt:-1}).limit(50).toArray(),
        communityCommentReports.find({status:{$ne:'open'}}).sort({reviewedAt:-1,createdAt:-1}).limit(50).toArray()
      ]);
      const all=[
        ...reports.map(r=>({...r,type:'post'})),
        ...cReports.map(r=>({...r,type:'comment'}))
      ].sort((a,b)=>new Date(b.reviewedAt||b.createdAt)-new Date(a.reviewedAt||a.createdAt)).slice(0,60);
      return {reports:all};
    },
    async communityAdminUsers({q='',limit=50}={}){
      const query=String(q||'').trim().slice(0,60);
      const rx=query?new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'):null;
      const userDocs=await users.find({},{projection:{_id:1,email:1}}).limit(250).toArray();
      const allIds=userDocs.map(u=>String(u._id));
      if(!allIds.length)return {users:[]};
      const [profiles,postCounts,commentCounts,mutes]=await Promise.all([
        communityProfiles.find({_id:{$in:allIds}}).toArray(),
        community.aggregate([{$match:{userId:{$in:allIds},status:{$in:[null,'published']}}},{$group:{_id:'$userId',count:{$sum:1}}}]).toArray(),
        communityCommentsData.aggregate([{$match:{'user.id':{$in:allIds}}},{$group:{_id:'$user.id',count:{$sum:1}}}]).toArray(),
        communityMutes.find({userId:{$in:allIds}}).toArray()
      ]);
      const profMap=new Map(profiles.map(p=>[String(p._id),p]));
      const pMap=new Map(postCounts.map(x=>[String(x._id),x.count]));
      const cMap=new Map(commentCounts.map(x=>[String(x._id),x.count]));
      const mMap=new Map();
      const now=Date.now();
      for(const m of mutes)if(m.permanent||(m.mutedUntil&&new Date(m.mutedUntil).getTime()>now))mMap.set(String(m.userId),m);
      const list=[];
      for(const u of userDocs){
        const id=String(u._id),p=profMap.get(id),m=mMap.get(id);
        const displayName=isDefaultName(p?.displayName)?defaultDisplayNameFromEmail(u.email):p.displayName;
        const username=p?.username||'cook_'+id.slice(0,7);
        if(rx&&!rx.test(displayName)&&!rx.test(username))continue;
        list.push({_id:id,displayName,username,avatarUrl:p?.avatarUrl||'',posts:pMap.get(id)||0,comments:cMap.get(id)||0,muted:!!m,permanent:!!m?.permanent,mutedUntil:m?.mutedUntil||null,muteReason:m?.reason||''});
      }
      list.sort((a,b)=>(b.muted-a.muted)||(b.posts-a.posts)||(b.comments-a.comments)||a.displayName.localeCompare(b.displayName));
      return {users:list.slice(0,Math.min(100,limit))};
    },
    async communityMuteUser(targetId,adminId,{duration='24h',reason=''}={}){
      const id=String(targetId||'');
      if(!id||id===String(adminId))throw Object.assign(Error('You cannot mute yourself.'),{status:400});
      const permanent=duration==='permanent';
      const ms=duration==='7d'?7*86400000:24*3600000;
      const mutedUntil=permanent?null:new Date(Date.now()+ms);
      const cleanReason=String(reason||'').trim().slice(0,180);
      await communityMutes.updateOne({userId:id},{$set:{userId:id,permanent,mutedUntil,reason:cleanReason,mutedBy:String(adminId),createdAt:new Date()}},{upsert:true});
      await recordAudit(adminId,permanent?'ban_user':'mute_user','user',id,`${duration}${cleanReason?' · '+cleanReason:''}`);
      return {ok:true,muted:true,permanent,mutedUntil};
    },
    async communityUnmuteUser(targetId,adminId){
      const id=String(targetId||'');
      await communityMutes.deleteOne({userId:id});
      await recordAudit(adminId,'unmute_user','user',id,'');
      return {ok:true,muted:false};
    },
    async communityAuditLog(limit=100){
      const rows=await communityAudit.find({}).sort({createdAt:-1}).limit(Math.min(100,limit)).toArray();
      return {logs:rows};
    },
    async toggleCommunityCommentLike(postId,commentId,userId,actor=null){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return null;
      if(await isBlocked(userId,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const comment=await communityCommentsData.findOne({_id:commentId,postId});
      if(!comment)return null;
      if(await isBlocked(userId,comment.user?.id))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const existing=await communityCommentLikes.deleteOne({commentId,userId:String(userId)});
      let liked=false;
      if(!existing.deletedCount){try{await communityCommentLikes.insertOne({commentId,postId,userId:String(userId),createdAt:new Date()});liked=true;}catch(err){if(err.code!==11000)throw err;liked=true;}}
      if(liked&&actor&&comment.user?.id&&String(comment.user.id)!==String(userId))await notify(comment.user.id,actor,'comment_like',postId);
      return {liked,likeCount:await communityCommentLikes.countDocuments({commentId})};
    },
    async communityUserComments(userId,viewerId){
      if(await isBlocked(viewerId,userId))return {comments:[]};
      const rows=await communityCommentsData.find({'user.id':String(userId)}).sort({createdAt:-1}).limit(30).toArray();
      const postIds=[...new Set(rows.map(r=>r.postId).filter(Boolean))];
      const posts=postIds.length?await community.find({_id:{$in:postIds},status:{$in:[null,'published']}},{projection:{_id:1,userId:1,caption:1,author:1,groupId:1}}).toArray():[];
      const map=new Map(posts.map(p=>[p._id,p]));
      const fallbackNames=await resolveDefaultNames(posts.filter(p=>isDefaultName(p.author?.name)).map(p=>p.userId));
      return {comments:rows.filter(r=>map.has(r.postId)).map(r=>{const p=map.get(r.postId);const pa=isDefaultName(p.author?.name)?(fallbackNames.get(String(p.userId))||'Mealday cook'):p.author.name;return {...r,postCaption:String(p.caption||'').slice(0,90),postAuthor:pa,groupId:p.groupId||'general'};})};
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
    async communityComments(postId,viewerId='',{cursor='',limit=50}={}){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});
      if(!post)return {comments:[],next:null};
      if(viewerId&&await isBlocked(viewerId,post.userId))return {comments:[],next:null};
      const excluded=viewerId?new Set(await blockedUserIds(viewerId)):new Set();
      const filter={postId};
      if(cursor){try{const [stamp,id]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(id&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))filter.$or=[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:id}}] ;}catch{}}
      const take=Math.min(100,limit);
      const raw=await communityCommentsData.find(filter).sort({createdAt:-1,_id:-1}).limit(take+1).toArray();
      const page=raw.slice(0,take);
      const next=raw.length>page.length?Buffer.from(String(page.at(-1).createdAt.getTime())+'|'+page.at(-1)._id).toString('base64url'):null;
      const comments=page.reverse().filter(c=>!excluded.has(String(c.user?.id||'')));
      const cIds=comments.map(c=>c._id);
      const likes=cIds.length?await communityCommentLikes.find({commentId:{$in:cIds}},{projection:{commentId:1,userId:1}}).toArray():[];
      const counts=new Map(),likedSet=new Set();
      for(const l of likes){counts.set(l.commentId,(counts.get(l.commentId)||0)+1);if(viewerId&&l.userId===String(viewerId))likedSet.add(l.commentId);}
      const fallbackNames=await resolveDefaultNames(comments.filter(c=>isDefaultName(c.user?.name)).map(c=>c.user?.id));
      return {comments:comments.map(c=>({...c,user:isDefaultName(c.user?.name)?{...c.user,name:fallbackNames.get(String(c.user?.id))||'Mealday cook'}:c.user,likeCount:counts.get(c._id)||0,liked:likedSet.has(c._id)})),next};
    },
    async addCommunityComment(postId,comment){
      const post=await community.findOne({_id:postId,status:{$in:[null,'published']}});if(!post)return null;
      if(post.commentsLocked)throw Object.assign(Error('Comments are locked on this post.'),{status:403});
      if(await isBlocked(comment.user.id,post.userId))throw Object.assign(Error('Action unavailable for this account.'),{status:403});
      const profile=await communityProfiles.findOne({_id:String(comment.user.id)});
      const publicUser={...comment.user,...(profile?.displayName?{name:profile.displayName}:{}),...(profile?.avatarUrl?{avatar:profile.avatarUrl}:{})};
      const record={_id:comment._id,postId,user:publicUser,text:comment.text,...(comment.parentId?{parentId:String(comment.parentId),replyToName:String(comment.replyToName||'').slice(0,60)}:{}),createdAt:comment.createdAt};
      await communityCommentsData.insertOne(record);
      let parentOwner='';
      if(comment.parentId){
        const parent=await communityCommentsData.findOne({_id:String(comment.parentId),postId},{projection:{'user.id':1}});
        parentOwner=parent?.user?.id?String(parent.user.id):'';
        if(parentOwner&&parentOwner!==String(comment.user.id))await notify(parentOwner,comment.user,'reply',postId);
      }
      if(!parentOwner||String(post.userId)!==parentOwner)await notify(post.userId,comment.user,'comment',postId);
      return {comment:record,commentCount:await communityCommentsData.countDocuments({postId})};
    },
    async updateCommunityComment(postId,commentId,userId,text){
      const cleanText=String(text||'').trim().slice(0,500);
      if(!cleanText)throw Object.assign(Error('Write a comment up to 500 characters.'),{status:400});
      const editedAt=new Date();
      const result=await communityCommentsData.findOneAndUpdate(
        {_id:commentId,postId,'user.id':String(userId)},
        {$set:{text:cleanText,editedAt}},
        {returnDocument:'after'}
      );
      const doc=result?.value!==undefined?result.value:result;
      return doc?{comment:doc}:null;
    },
    async removeCommunityComment(postId,commentId,userId,isAdmin=false){
      const filter=isAdmin?{_id:commentId,postId}:{_id:commentId,postId,'user.id':String(userId)};
      const result=await communityCommentsData.deleteOne(filter);
      if(!result.deletedCount)return null;
      await Promise.all([
        communityCommentLikes.deleteMany({commentId}),
        communityCommentReports.updateMany({commentId},{$set:{status:'dismissed',reviewedAt:new Date()}})
      ]);
      return {ok:true,commentCount:await communityCommentsData.countDocuments({postId})};
    },
    async reportCommunityComment(postId,commentId,reporterId,reason,details){
      const comment=await communityCommentsData.findOne({_id:commentId,postId});
      if(!comment)return null;
      const existing=await communityCommentReports.findOne({commentId,reporterId,status:'open'});
      if(existing)return {reported:true,duplicate:true};
      try{await communityCommentReports.insertOne({_id:randomUUID(),type:'comment',postId,commentId,reporterId,reason,details,status:'open',createdAt:new Date()});}
      catch(err){if(err.code===11000)return {reported:true,duplicate:true};throw err;}
      return {reported:true};
    },
    async communityProfile(userId,viewerId){const profile=await profileFor(userId);if(!profile)return null;return {...profile,blocked:!!(await communityBlocks.findOne({blockerId:viewerId,blockedId:userId}))};},
    async communityUserPosts(userId,viewerId,{cursor='',limit=20}={}){
      if(await communityBlocks.findOne({$or:[{blockerId:viewerId,blockedId:userId},{blockerId:userId,blockedId:viewerId}]}))return {posts:[],next:null};
      const filter={userId,status:{$in:[null,'published']}};
      if(cursor){try{const [stamp,id]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(id&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))filter.$or=[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:id}}];}catch{}}
      const take=Math.min(30,limit);
      const rows=await community.find(filter).sort({createdAt:-1,_id:-1}).limit(take+1).toArray();
      const page=rows.slice(0,take);
      return {posts:await hydratePosts(page,viewerId),next:rows.length>page.length?Buffer.from(String(page.at(-1).createdAt.getTime())+'|'+page.at(-1)._id).toString('base64url'):null};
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
      const filter={userId};
      if(cursor){try{const [stamp,id]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(id&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))filter.$or=[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:id}}];}catch{}}
      const take=Math.min(30,limit);
      const rows=await communitySaves.find(filter).sort({createdAt:-1,_id:-1}).limit(take+1).toArray();
      const saves=rows.slice(0,take);
      const ids=saves.map(s=>s.postId);
      const posts=ids.length?await community.find({_id:{$in:ids},status:{$in:[null,'published']},userId:{$nin:excluded}}).toArray():[];
      const map=new Map(posts.map(p=>[p._id,p]));
      const ordered=ids.map(id=>map.get(id)).filter(Boolean);
      return {posts:await hydratePosts(ordered,userId),next:rows.length>saves.length?Buffer.from(String(saves.at(-1).createdAt.getTime())+'|'+saves.at(-1)._id).toString('base64url'):null};
    },
    async communityUnreadCount(userId){return communityNotifications.countDocuments({userId:String(userId),readAt:null,type:{$ne:'follow'}});},
    async communityNotifications(userId,{cursor='',limit=30}={}){
      const id=String(userId);
      const filter={userId:id,type:{$ne:'follow'}};
      if(cursor){try{const [stamp,nid]=Buffer.from(cursor,'base64url').toString().split('|');const ts=Number(stamp);const date=new Date(ts);if(nid&&Number.isFinite(ts)&&!Number.isNaN(date.getTime()))filter.$or=[{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:nid}}];}catch{}}
      const take=Math.min(50,limit);
      const [rows,unreadCount]=await Promise.all([
        communityNotifications.find(filter).sort({createdAt:-1,_id:-1}).limit(take+1).toArray(),
        communityNotifications.countDocuments({userId:id,readAt:null,type:{$ne:'follow'}})
      ]);
      const page=rows.slice(0,take);
      const fallbackNames=await resolveDefaultNames(page.filter(n=>isDefaultName(n.actor?.name)).map(n=>n.actor?.id));
      const hydrated=page.map(n=>isDefaultName(n.actor?.name)?{...n,actor:{...n.actor,name:fallbackNames.get(String(n.actor?.id))||'Mealday cook'}}:n);
      return {notifications:hydrated,unreadCount,next:rows.length>page.length?Buffer.from(String(page.at(-1).createdAt.getTime())+'|'+page.at(-1)._id).toString('base64url'):null};
    },
    async markCommunityNotificationsRead(userId){clearMetaCache(userId);await communityNotifications.updateMany({userId,readAt:null},{$set:{readAt:new Date()}});return {ok:true};},
    async markCommunityNotificationRead(userId,notificationId){
      const id=String(userId),nid=String(notificationId||'');
      if(!nid)return {ok:false};
      await communityNotifications.updateOne({_id:nid,userId:id,readAt:null},{$set:{readAt:new Date()}});
      clearMetaCache(id);
      return {ok:true,unreadCount:await communityNotifications.countDocuments({userId:id,readAt:null,type:{$ne:'follow'}})};
    },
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
      const [reports,cReports]=await Promise.all([
        communityReports.find({status:'open'}).sort({createdAt:1}).limit(100).toArray(),
        communityCommentReports.find({status:'open'}).sort({createdAt:1}).limit(100).toArray()
      ]);
      const postIds=[...new Set([...reports.map(r=>r.postId),...cReports.map(r=>r.postId)].filter(Boolean))];
      const commentIds=[...new Set(cReports.map(r=>r.commentId).filter(Boolean))];
      const [postDocs,commentDocs]=await Promise.all([
        postIds.length?community.find({_id:{$in:postIds}},{projection:{_id:1,userId:1,author:1,caption:1,mediaUrl:1,mediaType:1,status:1,createdAt:1}}).toArray():[],
        commentIds.length?communityCommentsData.find({_id:{$in:commentIds}}).toArray():[]
      ]);
      const needNames=[
        ...postDocs.filter(p=>isDefaultName(p.author?.name)).map(p=>p.userId),
        ...commentDocs.filter(c=>isDefaultName(c.user?.name)).map(c=>c.user?.id)
      ];
      const fallbackNames=await resolveDefaultNames(needNames);
      const postMap=new Map(postDocs.map(p=>[p._id,isDefaultName(p.author?.name)?{...p,author:{...p.author,name:fallbackNames.get(String(p.userId))||'Mealday cook'}}:p]));
      const commentMap=new Map(commentDocs.map(c=>[c._id,isDefaultName(c.user?.name)?{...c,user:{...c.user,name:fallbackNames.get(String(c.user?.id))||'Mealday cook'}}:c]));
      const all=[
        ...reports.map(r=>({...r,type:'post',post:postMap.get(r.postId)||null})),
        ...cReports.map(r=>({...r,type:'comment',post:postMap.get(r.postId)||null,comment:commentMap.get(r.commentId)||null}))
      ].sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
      return {reports:all};
    },
    async moderateCommunityReport(reportId,adminId,action){
      const report=await communityReports.findOne({_id:reportId,status:'open'});
      if(report){
        const status=action==='hide'?'actioned':'dismissed';
        if(action==='hide')await community.updateOne({_id:report.postId},{$set:{status:'hidden',moderatedAt:new Date(),moderatedBy:adminId}});
        else if(action==='restore')await community.updateOne({_id:report.postId},{$set:{status:'published',moderatedAt:new Date(),moderatedBy:adminId}});
        await communityReports.updateOne({_id:reportId},{$set:{status,action,reviewedAt:new Date(),reviewedBy:adminId}});
        await recordAudit(adminId,`report_${action}`,'post',report.postId,report.reason||'');
        return {ok:true,status};
      }
      const cReport=await communityCommentReports.findOne({_id:reportId,status:'open'});
      if(!cReport)return null;
      const status=action==='hide'?'actioned':'dismissed';
      if(action==='hide'){
        await communityCommentsData.deleteOne({_id:cReport.commentId,postId:cReport.postId});
        await communityCommentLikes.deleteMany({commentId:cReport.commentId});
      }
      await communityCommentReports.updateOne({_id:reportId},{$set:{status,action,reviewedAt:new Date(),reviewedBy:adminId}});
      await recordAudit(adminId,`comment_report_${action}`,'comment',cReport.commentId,cReport.reason||'');
      return {ok:true,status};
    },
    async hiddenCommunityPosts(){
      const posts=await community.find({status:'hidden'}).sort({moderatedAt:-1}).limit(100).toArray();
      const fallbackNames=await resolveDefaultNames(posts.filter(p=>isDefaultName(p.author?.name)).map(p=>p.userId));
      return {posts:posts.map(p=>isDefaultName(p.author?.name)?{...p,author:{...p.author,name:fallbackNames.get(String(p.userId))||'Mealday cook'}}:p)};
    },
    async restoreCommunityPost(postId,adminId){
      const result=await community.updateOne({_id:postId,status:'hidden'},{$set:{status:'published',moderatedAt:new Date(),moderatedBy:adminId}});
      if(result.matchedCount){
        await communityReports.updateMany({postId,status:'actioned'},{$set:{status:'restored',restoredAt:new Date()}});
        await recordAudit(adminId,'restore_post','post',postId,'');
      }
      return result.matchedCount>0;
    },
    async communityMediaForPost(postId,userId,isAdmin=false){
      const filter=isAdmin?{_id:postId}:{_id:postId,userId};
      const doc=await community.findOne(filter,{projection:{mediaUrl:1,mediaType:1,mediaItems:1}});
      if(!doc)return [];
      if(Array.isArray(doc.mediaItems)&&doc.mediaItems.length)return doc.mediaItems.map(m=>({url:m.url,type:m.type||'image'}));
      return doc.mediaUrl?[{url:doc.mediaUrl,type:doc.mediaType||'image'}]:[];
    },
    async communityMediaForUser(userId){
      const id=String(userId);
      const [docs,profile]=await Promise.all([
        community.find({userId:id},{projection:{mediaUrl:1,mediaType:1,mediaItems:1}}).toArray(),
        communityProfiles.findOne({_id:id},{projection:{avatarUrl:1}})
      ]);
      const items=[];
      for(const d of docs){
        if(Array.isArray(d.mediaItems)&&d.mediaItems.length){
          for(const m of d.mediaItems)if(m?.url)items.push({url:m.url,type:m.type||'image'});
        }else if(d.mediaUrl){
          items.push({url:d.mediaUrl,type:d.mediaType||'image'});
        }
      }
      if(profile?.avatarUrl)items.push({url:profile.avatarUrl,type:'image'});
      return items;
    },
    async removeCommunityPost(postId,userId,isAdmin=false){
      const filter=isAdmin?{_id:postId}:{_id:postId,userId};
      const existing=isAdmin?await community.findOne(filter,{projection:{userId:1,caption:1}}):null;
      const result=await community.deleteOne(filter);
      if(result.deletedCount){
        await Promise.all([
          communityLikes.deleteMany({postId}),communityCommentsData.deleteMany({postId}),communityCommentLikes.deleteMany({postId}),communityCommentReports.updateMany({postId},{$set:{status:'dismissed',reviewedAt:new Date()}}),communityPollVotes.deleteMany({postId}),communitySaves.deleteMany({postId}),
          communityNotifications.deleteMany({postId}),communityReports.updateMany({postId},{$set:{status:'dismissed',reviewedAt:new Date()}})
        ]);
        if(isAdmin&&existing&&String(existing.userId)!==String(userId)){
          await recordAudit(userId,'delete_post','post',postId,String(existing.caption||'').slice(0,80));
        }
      }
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
        await communityCommentReports.deleteMany(postIds.length?{$or:[{reporterId:id},{postId:{$in:postIds}}]}:{reporterId:id},{session});
        await communityCommentLikes.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityPollVotes.deleteMany(postIds.length?{$or:[{userId:id},{postId:{$in:postIds}}]}:{userId:id},{session});
        await communityBlocks.deleteMany({$or:[{blockerId:id},{blockedId:id}]},{session});
        await communityMutes.deleteMany({userId:id},{session});
        clearBlockCache(id);clearMetaCache(id);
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
