// Only deploy with the synthetic staging DB. No HTTP handler and no Stripe API.
import {snapshot} from '../collector.mjs';
import {read} from './stripe-fixture.mjs';
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder();
export async function verify(env){
  const now=Math.floor(Date.now()/1000);
  if(env.MODE!=='staging'||env.STRIPE_READ_KEY||now>=Number(env.AUTH_EXPIRES))throw Error('staging only');
  const data=await snapshot(env,now,read);
  const p=data.people.all;
  if(p.seats!==6||p.paid!==3||p.not_paid!==2||p.free!==1||p.reception!==4||p.reception_paid!==2||
     data.match.matched!==3||data.match.matchedYen!==20000||data.stripe.afterChargeFees!==19970)throw Error('fixture mismatch');
  await env.REPORTS.put('latest',JSON.stringify(data),{expirationTtl:7200});
  const key=await crypto.subtle.importKey('raw',enc.encode(env.SUMMARY_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  async function call(offset=0,mode='valid'){
    const time=String(now+offset);
    const path='/v1/summary',host='festa-metrics-api-staging.internal';
    const sig=hex(await crypto.subtle.sign('HMAC',key,enc.encode(['GET',host,path,time].join('\n'))));
    const headers=mode==='unsigned'?{}:{'X-Festa-Time':time,'X-Festa-Signature':mode==='invalid'?'0'.repeat(64):sig};
    const response=await env.API.fetch('https://'+host+path+(mode==='query'?'?extra=1':''),{headers,method:mode==='post'?'POST':'GET'});
    if(response.headers.get('Cache-Control')!=='no-store')throw Error('caching');
    const result=await response.json();
    if(response.status===200){
      if(mode!=='valid'||offset||JSON.stringify(result)!==JSON.stringify(data))throw Error('unexpected report');
    }else if(Object.keys(result).length)throw Error('error disclosure');
    return response.status;
  }
  const checks={unsigned:await call(0,'unsigned'),invalid:await call(0,'invalid'),expired:await call(-180),
    post:await call(0,'post'),query:await call(0,'query'),valid:await call()};
  if(Object.values(checks).join(',')!=='401,401,401,404,404,200')throw Error('policy');
  return {status:'passed',now,checks,people:p,matched:data.match.matched,net:data.stripe.afterChargeFees};
}
export default {async scheduled(event,env){
  if(env.MODE!=='staging'||!(Date.now()/1000<Number(env.AUTH_EXPIRES)))return;
  const result=await verify(env);
  await env.REPORTS.put('verification',JSON.stringify(result),{expirationTtl:86400});
}};
