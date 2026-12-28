import {createCareem} from './careem-quik.mjs';
import {createPinPrices} from './pin-prices.mjs';
import {createBranchPricing} from './branch-prices.mjs';
import {marketGuides} from './market-guides.mjs';
import {createPhotoCalories} from './photo-calories.mjs';
import {createSupermarketComparison} from './supermarket-comparison.mjs';
import {createLuluPrices} from './lulu-prices.mjs';
import {createGoogleAuth} from './google-auth.mjs';
import {createServer} from 'node:http';
import {connectStore} from './mongo-store.mjs';
import {createApp} from './app.mjs';
import {serverConfig} from './config.mjs';
try{
 const config=serverConfig();
 const store=await connectStore(config.uri,config.dbName);
 const creditLimit=Number(process.env.REEF_DAILY_CREDITS||20);
 if(!Number.isInteger(creditLimit)||creditLimit<0||creditLimit>1000)throw Error('Set REEF_DAILY_CREDITS to an integer from 0 to 1000.');
 const luluPrices=createLuluPrices({key:process.env.REEF_API_KEY||'',reserve:(cost,day)=>store.reservePriceCredits(day,cost,creditLimit)});
 const comparison=createSupermarketComparison({key:process.env.AZLABS_API_KEY||'',reserve:day=>store.reservePriceCredits(day,1,8,'azlabs')});
 const maxPinChecks=Number(process.env.QUICKCOMMERCE_DAILY_LIMIT||20);
 const pinPrices=createPinPrices({key:Number.isSafeInteger(maxPinChecks)&&maxPinChecks>0?(process.env.QUICKCOMMERCE_API_KEY||''):'',
   reserve:day=>store.reservePriceCredits(day,1,maxPinChecks,'quickcommerce')});
 const careem=createCareem({clientId:process.env.CAREEM_CLIENT_ID,origin:config.origin});
 const provider=process.env.MEALDAY_PHOTO_PROVIDER||'openai';
 const photoCalories=createPhotoCalories({provider,key:provider==='cloudflare'?process.env.CLOUDFLARE_API_TOKEN:process.env.MEALDAY_PHOTO_OPENAI_KEY,
   accountId:process.env.CLOUDFLARE_ACCOUNT_ID,pilotEmail:process.env.MEALDAY_PHOTO_PILOT_EMAIL,
   limit:Number(process.env.MEALDAY_PHOTO_DAILY_LIMIT||0),reserve:(userId,day,limit,perUserLimit)=>store.reservePhotoCalories(userId,day,limit,perUserLimit)});
 const server=createServer(createApp({...config,store,branchPrices:createBranchPricing(),marketGuides,luluPrices,comparison,pinPrices,careem,photoCalories,googleAuth:createGoogleAuth()}));
 server.requestTimeout=30000;server.headersTimeout=15000;
 server.listen(config.port,config.host,()=>console.log('Mealday ready at '+config.origin+' · Latest phone UI · MongoDB connected'));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await store.close();process.exit(0);}));
}catch(error){console.error('Mealday could not start. '+(/^(Set |APP_ORIGIN|A cloud service|PORT |MEALDAY_PROXY_SECRET)/.test(error.message)?error.message:'Check MongoDB credentials, network access and database availability.'));process.exitCode=1;}
