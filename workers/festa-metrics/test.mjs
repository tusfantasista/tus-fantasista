import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {query} from './query.mjs';
import {snapshot,stripeReader} from './collector.mjs';
import api from './api.mjs';
import {reconcile} from './stripe.mjs';
import {requestSummary} from './client.mjs';
const db=new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE applications(id,ticket_type,reception_attendance,payment_status,total_amount_jpy,external_payment_id,status,cancelled_at,refunded_at,payment_method,application_received_email_sent_at);
CREATE TABLE companions(application_id,reception_attendance);
CREATE TABLE payments(application_id,status,payment_provider,stripe_payment_intent_id,created_at);
CREATE TABLE application_plan_upgrades(application_id,status,stripe_payment_intent_id,amount_jpy,refunded_amount_jpy,applied_at);
INSERT INTO applications VALUES (1,'obog','attending','paid',15000,'pi_1','confirmed',null,null,'bank',1),
(2,'obog','attending','pending',1000,null,null,null,null,'bank',1),
(3,'current_student','without_reception','unpaid',0,null,null,null,null,'bank',1),
(4,'obog','attending','unpaid',1000,null,null,null,null,'stripe_checkout',null),
(5,'absent_donation_5000','without_reception','paid',5000,'pi_3',null,null,null,'bank',1),
(6,'obog','attending','refunded',12000,null,null,null,null,'bank',1),
(7,'obog','attending','partially_funded',10000,null,null,null,null,'bank',1);
INSERT INTO companions VALUES(1,'without_reception'),(1,'attending');
INSERT INTO payments VALUES(1,'paid','stripe','pi_1',1);
INSERT INTO application_plan_upgrades VALUES(1,'applied','pi_2',5000,0,1);
PRAGMA query_only=ON;`);
const now=Math.floor(Date.now()/1000),host='festa-metrics-api.example.workers.dev';
const key=randomBytes(32).toString('hex');
const env={MODE:'staging',DB:{prepare(sql){assert.equal(sql,query);return {first:()=>db.prepare(sql).get()}}}};
const charges=[10000,5000,5000].map((amount,i)=>({amount_captured:amount,id:'c'+i,payment_intent:'pi_'+(i+1),balance_transaction:'b'+i,paid:true,captured:true,status:'succeeded',livemode:false,currency:'jpy',amount_refunded:0,payment_method_details:{type:'card'},metadata:i===2?{}:{application_code:'FESTA-test'}}));
const fixture={GetCharges:charges,GetInvoices:[{id:'test',lines:{data:[{description:'60周年FESTA'}]}}],
 GetInvoicePayments:[{id:'inv-payment',status:'paid',payment:{payment_intent:'pi_3'}}],
 GetBalanceTransactions:charges.map((c,i)=>({id:'b'+i,amount:c.amount_captured,fee:10,net:c.amount_captured-10})),GetPayouts:[]};
async function read(op,p){
 if(op==='GetCharges')return p.starting_after?{data:charges.slice(1),has_more:false}:{data:charges.slice(0,1),has_more:true};
 return {data:fixture[op],has_more:false};
}
const report=await snapshot(env,now,read);
let reads=0;
const server={AUTH_EXPIRES:now+3600,SUMMARY_KEY:key,REPORTS:{get(){reads++;return report}}};
const send=(u,opt)=>api.fetch(new Request(u,opt),server);
test('paid, pending, partial, companion, student, refund and upgrade',()=>{
 const a=report.people.all;
 assert.deepEqual([a.seats,a.paid,a.not_paid,a.free,a.reception,a.reception_paid],[6,3,2,1,4,2]);
 assert.equal(report.match.matched,3);assert.equal(report.match.matchedYen,20000);
 assert.equal(report.stripe.afterChargeFees,19970);
 assert(!JSON.stringify(report).includes('pi_'));
});
test('reject before KV read',async()=>{
 const before=reads;
 for(const req of [new Request('https://'+host+'/v1/summary'),new Request('https://'+host+'/v1/summary?sql=select'),new Request('https://'+host+'/v1/summary',{method:'POST'})])
   assert((await api.fetch(req,server)).status>=400);
 await assert.rejects(requestSummary(host,'0'.repeat(64),send));
 await assert.rejects(requestSummary(host,key,(u,o)=>api.fetch(new Request(u,o),{...server,AUTH_EXPIRES:now-1})));
 assert.equal(reads,before);
});
test('authenticated summary, no cache, reject stale or extra fields',async()=>{
 const x=await requestSummary(host,key,async(u,o)=>{const r=await send(u,o);assert.equal(r.headers.get('Cache-Control'),'no-store');return r});
 assert.deepEqual(x,report);
 for(const bad of [{...report,email:'x'},{...report,cutoff:now-86400,stripe:{...report.stripe,cutoff:now-86400}}])
   await assert.rejects(requestSummary(host,key,(u,o)=>api.fetch(new Request(u,o),{...server,REPORTS:{get:()=>bad}})));
});
test('reconciliation exceptions',()=>{
 const x=reconcile([['pi_a',1],['pi_b',1],['pi_c',1],['pi_c',1],[null,3]],[['pi_a',2],['pi_d',3],['pi_e',0],['pi_f',4,true]]);
 for(const k of ['amountMismatch','duplicate','missingKey','d1Only','stripeOnly','fullyRefunded','disputed'])assert.equal(x[k],1);
});
test('fixed GET, no redirects, fail closed on incomplete Stripe or wrong mode',async()=>{
 assert.throws(()=>stripeReader({...env,STRIPE_READ_KEY:'rk_live_'+'dummy'}));
 const get=stripeReader({...env,STRIPE_READ_KEY:'rk_test_'+'dummy'},async(u,o)=>{
   assert.equal(u.origin,'https://api.stripe.com');assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');
   return Response.json({data:[],has_more:false});
 });
 await get('GetCharges',{});await assert.rejects(get('Other',{}));
 await assert.rejects(snapshot(env,now,async()=>({data:[]})));
});
