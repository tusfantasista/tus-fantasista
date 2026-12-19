import {readFileSync,writeFileSync} from 'node:fs';
const [stage,kv,d1,expiry]=process.argv.slice(2);
if(stage==='staging')throw Error('Private staging requires staging/config.mjs');
if(stage!=='production'||!/^[0-9a-f]{32}$/.test(kv)||!/^\d{10}$/.test(expiry)||Number(expiry)<=Date.now()/1000)throw Error('stage, KV namespace, D1 UUID, future Unix expiry required');
const prod=stage==='production';
if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(d1)||prod!==(d1==='11995bb1-9261-4f1d-b020-d5947d87fee1'))throw Error('D1 environment mismatch');
for(const name of ['api','collector']){
 let s=readFileSync(name+'.toml','utf8').replace('REPLACE_STAGING_KV',kv).replace('REPLACE_STAGING_D1',d1).replace('AUTH_EXPIRES = "0"','AUTH_EXPIRES = "'+expiry+'"');
 if(prod)s=s.replace('-staging"','"').replace('festa60_staging','festa60_production').replace('MODE = "staging"','MODE = "production"');
 writeFileSync(name+'.'+stage+'.local.toml',s,{flag:'wx'});
}
