import {test} from 'node:test';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import handler,{verify} from './collector.mjs';
import api from '../api.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('fixture.sql',import.meta.url),'utf8')+'\nPRAGMA query_only=ON;');
const kv=new Map();
const env={DB:{prepare(sql){return {first:()=>db.prepare(sql).get()}}},MODE:'staging',REPORTS:{
  put(k,v){kv.set(k,v)},get(k){return JSON.parse(kv.get(k))}},
  AUTH_EXPIRES:String(Math.floor(Date.now()/1000)+1800),SUMMARY_KEY:randomBytes(32).toString('hex')};
env.API={fetch:(url,init)=>api.fetch(new Request(url,init),{AUTH_EXPIRES:env.AUTH_EXPIRES,SUMMARY_KEY:env.SUMMARY_KEY,REPORTS:env.REPORTS})};
test('private staging service binding and D1 fixture',async()=>{
  await handler.scheduled({},env);
  const result=JSON.parse(kv.get('verification'));
  assert.equal(result.status,'passed');
  assert(!JSON.stringify([...kv.values()]).includes('pi_'));
});
test('no production or external payment key',async()=>{
  await assert.rejects(verify({...env,MODE:'production'}));
  await assert.rejects(verify({...env,STRIPE_READ_KEY:'not-allowed'}));
  await assert.rejects(verify({...env,AUTH_EXPIRES:'0'}));
});
