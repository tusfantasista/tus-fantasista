// Private, scheduled-only self-test with synthetic counts. No production bindings.
import {capture} from '../archive.mjs';
import api from '../api.mjs';
import {dateJST,keyFor,TTL,checkHistory} from '../history.mjs';
const zero=fields=>Object.fromEntries(fields.split(' ').map(f=>[f,0]));
export function fixture(t){
  const g=zero('applicants seats paid unpaid pending partial free review not_paid reception reception_paid reception_unknown');
  const a={...g,applicants:2,seats:3,unpaid:3,not_paid:3};
  const method=zero('count gross fee');
  const m=zero('matched matchedYen missingKey d1Only stripeOnly amountMismatch duplicate disputed fullyRefunded');
  return {version:1,cutoff:t,people:{obog:a,all:a,student:g,upgrade_review:0},match:m,
    stripe:{...zero('charges gross refunds fee afterChargeFees unclassified disputed invoiceCharges payouts payoutTotal otherFees adjustments'),cutoff:t,
            byMethod:{card:method,link:method,customer_balance:method,other:method}}};
}
export function example(t){
  return {ok:true,summary:{participant_count_visible:true,obog_participant_count:2,companion_count:1,
    participant_target_count:100,supporter_count:0,donation_equivalent_jpy:0,participant_target_remaining_count:97,
    last_updated_at:new Date(t*1000).toISOString(),ignored:'must-not-store'}};
}
const require=condition=>{if(!condition)throw Error('archive test failed')};
export async function test(env){
  if(env.MODE!=='synthetic'||env.DB||env.STRIPE_READ_KEY||env.SUMMARY_KEY)throw Error('staging only');
  const now=Math.floor(Date.now()/1000),day=dateJST(now-86400);
  const at=Date.parse(day+'T08:01:00+09:00')/1000;
  const source=fixture(at-1250),dest=keyFor(day),prefix='synthetic/'+env.RUN_ID+'/';
  const kv={get:async k=>k==='latest'?source:env.REPORTS.get(prefix+k,'json'),
    put:async(k,v,opt)=>{
      require(k===dest&&opt.expiration===at+TTL&&!v.includes('must-not-store'));
      await env.REPORTS.put(prefix+k,v,{expirationTtl:3600});
    }};
  const saved=await capture(kv,()=>at,async()=>example(at));
  const check=await kv.get(dest);
  require(checkHistory(check,day,now).report.people.all.seats===3);
  require(await capture(kv,()=>at+1,async()=>example(at))==='present');
  let expired=false;
  try{checkHistory(check,day,at+TTL)}catch{expired=true}
  require(expired);
  const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const cfg={SUMMARY_KEY:key,AUTH_EXPIRES:now+300,REPORTS:kv};
  const path='/v1/archive/'+day,host='fixture.invalid',url='https://'+host+path;
  const encoder=new TextEncoder();
  const secret=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac=await crypto.subtle.sign('HMAC',secret,encoder.encode(['GET',host,path,now].join('\n')));
  const headers={'X-Festa-Time':String(now),'X-Festa-Signature':Array.from(new Uint8Array(mac),b=>b.toString(16).padStart(2,'0')).join('')};
  const ok=await api.fetch(new Request(url,{headers}),cfg);
  require(ok.status===200&&(await ok.json()).report.people.all.seats===3);
  require((await api.fetch(new Request(url),cfg)).status===401);
  require((await api.fetch(new Request(url.replace(day,dateJST(now)),{headers}),cfg)).status===401);
  return {result:'passed',saved,ttlDays:TTL/86400,archiveRead:200,replayOtherDay:401,unsigned:401,duplicate:'skipped',expired:'rejected',time:now};
}
export default {
  async scheduled(event,env){
    if(env.MODE!=='synthetic'||!/^r\d+$/.test(env.RUN_ID)||Date.now()/1000>Number(env.STOP))throw Error('disabled');
    const resultKey='verification/'+env.RUN_ID;
    try{
      const result=await test(env);
      await env.REPORTS.put(resultKey,JSON.stringify(result),{expirationTtl:3600});
    }catch{
      await env.REPORTS.put(resultKey,JSON.stringify({result:'incomplete'}),{expirationTtl:600});
      throw Error('verification incomplete');
    }
  }
};
