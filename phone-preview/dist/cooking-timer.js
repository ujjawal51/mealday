// One wall-clock timer follows the cook across steps.
export function createCookingTimer({now=()=>Date.now(),schedule=setInterval,unschedule=clearInterval,onTick=()=>{},onComplete=()=>{}}={}){
  let deadline=null,interval=null,label='',pausedMs=null;
  const remainingMs=()=>pausedMs??Math.max(0,(deadline??0)-now());
  const snapshot=()=>({active:deadline!==null&&remainingMs()>0,started:deadline!==null,paused:pausedMs!==null,remaining:Math.ceil(remainingMs()/1000),label});
  function stop(){if(interval!==null)unschedule(interval);interval=null;}
  function tick(){
    const value=snapshot();
    onTick(value);
    if(deadline!==null&&!value.active&&interval!==null){stop();onComplete(value);}
  }
  function run(ms){stop();pausedMs=null;deadline=now()+ms;interval=schedule(tick,1000);tick();}
  return {
    snapshot,
    start(durationMs=300000,recipeLabel=''){
      if(snapshot().active)return false;
      if(!Number.isFinite(durationMs)||durationMs<=0)throw new RangeError('Timer duration must be positive.');
      label=recipeLabel;run(durationMs);return true;
    },
    pause(){if(!snapshot().active)return;pausedMs=remainingMs();stop();onTick(snapshot());},
    resume(){if(pausedMs!==null)run(pausedMs);},
    extend(){if(!snapshot().active)return;if(pausedMs!==null)pausedMs+=60000;else deadline+=60000;onTick(snapshot());},
    cancel(){stop();pausedMs=deadline=null;label='';onTick(snapshot());}
  };
}
export function timerText(value){return !value.started?'':value.remaining?Math.floor(value.remaining/60)+':'+String(value.remaining%60).padStart(2,'0'):'Time’s up';}
