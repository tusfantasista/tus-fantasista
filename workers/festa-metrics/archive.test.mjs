import test from 'node:test';
import assert from 'node:assert/strict';
import {capture} from './archive.mjs';
import {test as verify,fixture,example} from './staging/archive-check.mjs';
import {checkHistory,TTL,dateJST} from './history.mjs';
function memory(){
  const m=new Map();
  return {m,get:async k=>JSON.parse(m.get(k)??'null'),put:async(k,v,o)=>m.set(k,v)};
}
test('hosted verification driver accepts only isolated fixtures',async()=>{
  const env={MODE:'synthetic',RUN_ID:'r1',REPORTS:memory()};
  assert.equal((await verify(env)).result,'passed');
  await assert.rejects(verify({...env,DB:{}}));
});
const at=Date.parse('2027-01-02T08:01:00+09:00')/1000,day=dateJST(at);
test('freeze valid aggregate even if public totals fail; retries preserve first capture',async()=>{
  const kv=memory();
  kv.m.set('latest',JSON.stringify(fixture(at-1200)));
  await assert.rejects(capture(kv,()=>at,async()=>null));
  assert.equal((await kv.get('daily/v1/'+day)).public,null);
  kv.m.delete('latest');
  assert.equal(await capture(kv,()=>at+900,async()=>example(at)),'saved');
  const item=await kv.get('daily/v1/'+day);
  assert.equal(item.at,at);
  assert.equal(item.public.checked,at+900);
  assert.throws(()=>checkHistory(item,day,at+TTL));
  assert.throws(()=>checkHistory({...item,extra:'reject'},day,at));
  assert.throws(()=>checkHistory(item,'2027-01-01',at+901));
});
test('never store stale or unfiltered records',async()=>{
  for(const raw of [null,fixture(at-7201),fixture(at+1),{...fixture(at-1),extra:'reject'}]){
    const kv=memory();kv.m.set('latest',JSON.stringify(raw));
    await assert.rejects(capture(kv,()=>at,async()=>example(at)));
    assert.equal(kv.m.size,1);
  }
});
import {readDay} from './archive-client.mjs';
import api from './api.mjs';
test('Mac recovers a past date with its original JST timestamps',async()=>{
  const kv=memory(),now=Math.floor(Date.now()/1000);
  const day=dateJST(now-86400),at=Date.parse(day+'T08:01:00+09:00')/1000;
  kv.m.set('latest',JSON.stringify(fixture(at-1200)));
  await capture(kv,()=>at,async()=>example(at));
  const key='7'.repeat(64), host='festa-metrics-api.example.workers.dev';
  const send=(url,opts)=>api.fetch(new Request(url,opts),{SUMMARY_KEY:key,REPORTS:kv,AUTH_EXPIRES:now+60});
  const out=await readDay(host,key,day,send);
  assert.equal(out.observed,day+'T08:01:00+09:00');
  assert.equal(out.f1.seats,3);
  assert.equal(await readDay(host,key,dateJST(now),send),null);
  await assert.rejects(readDay(host,'6'.repeat(64),day,send));
});
