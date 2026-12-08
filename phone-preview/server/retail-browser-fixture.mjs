// Deterministic store for browser tests whose subject is the plan flow.
import {createHash} from 'node:crypto';
export async function fixturePacks(name) {
  const id=String(parseInt(createHash('sha256').update(name).digest('hex').slice(0,12),16)+1);
  return {options:[{id,name,available:true,cents:199,kind:'plant',
    packAmounts:{g:500,ml:500,each:6,slice:12,cloves:8}}]};
}
