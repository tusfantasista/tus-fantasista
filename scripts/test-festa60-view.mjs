import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../public/_worker.js';
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE applications(id,full_name,email,phone,ticket_type,status,payment_status,payment_method,created_at,application_received_email_sent_at);
CREATE TABLE payments(id,application_id,status,amount_received_jpy,amount_remaining_jpy,payment_method,stripe_checkout_session_id,payment_confirmed_email_sent_at,created_at);
INSERT INTO applications VALUES(1,'例<甲>','private','private','obog','confirmed','paid','card','1',1),(2,'例乙','private','private','current_student','payment_pending','unpaid','bank_transfer','2',1),(3,'対象外','private','private','obog','cancelled','cancelled','card','3',1);`);
const env={FESTA_VIEW_ISSUER:'https://test-only.cloudflareaccess.com',FESTA_VIEW_AUD:'viewer',DB:{prepare(sql){return {all(){return {results:db.prepare(sql).all()}}}}}};
const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const pair=await crypto.subtle.generateKey({...alg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
async function token(fields={}){
 const data=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:env.FESTA_VIEW_ISSUER,exp:Date.now()/1000+60,type:'app',aud:['viewer'],email:'user@example.invalid',...fields});
 return data+'.'+Buffer.from(await crypto.subtle.sign(alg,pair.privateKey,Buffer.from(data))).toString('base64url')
}
globalThis.fetch=async ()=>Response.json({keys:[{...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test'}]});
const req=(jwt,method='GET',cfg=env)=>worker.fetch(new Request('https://test.invalid/festa60-view/',{method,headers:{'cf-access-jwt-assertion':jwt,'cf-access-authenticated-user-email':'example@example.invalid'}}),cfg,{});
const good=await token();
for(const bad of ['',good+'x',await token({aud:['admin']}),await token({exp:1}),await token({iss:'other'}),await token({email:''})])assert.equal((await req(bad)).status,403);
assert.equal((await req(good,'GET',{})).status,403);
for(const method of ['POST','PUT','PATCH','DELETE'])assert.equal((await req(good,method)).status,405);
const r=await req(good);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
const s=await r.text();assert.doesNotMatch(s,/private|対象外|CSV|example.invalid|<甲>/);assert.match(s,/例&lt;甲&gt;/);assert.match(s,/例乙/);assert.match(s,/入金済 1件/);console.log('PASS: scoped access, field minimization, read-only, live summary');
const preview=await worker.fetch(new Request("https://crm.fantasista-review-202605-staging.pages.dev/festa60-view/"),{ENVIRONMENT:'staging'},{});
assert.match(await preview.text(),/架空の申込例/);
const prod=await worker.fetch(new Request("https://tus-fantasista-festa60.pages.dev/festa60-view/"),{ENVIRONMENT:'production'},{});
assert.equal(prod.status,403);
