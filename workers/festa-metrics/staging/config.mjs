// Generates staging-only local configuration. No secrets are written to the config.
import {writeFileSync} from 'node:fs';
const [d1,kv,expires]=process.argv.slice(2);
if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(d1)||
 ['11995bb1-9261-4f1d-b020-d5947d87fee1','b7b6640d-a39f-49fc-b8e1-f4d286129911'].includes(d1)||
 !/^[a-f0-9]{32}$/.test(kv)||!/^\d{10}$/.test(expires)||Number(expires)<=Date.now()/1000||
 Number(expires)>Date.now()/1000+3600)throw Error('new isolated resources and expiry within one hour required');
const name='festa-metrics-api-staging';
const base={compatibility_date:'2025-10-01',workers_dev:false,preview_urls:false,
 vars:{MODE:'staging',AUTH_EXPIRES:expires},kv_namespaces:[{binding:'REPORTS',id:kv}]};
const dates=new Map();
for(let i=2;i<=27;i+=5){
 const t=new Date(Date.now()+60000*i);
 const group=[t.getUTCHours(),t.getUTCDate(),t.getUTCMonth()+1].join(' ');
 if(!dates.has(group))dates.set(group,[]);
 dates.get(group).push(t.getUTCMinutes());
}
const crons=[...dates].map(([k,v])=>v.join(',')+' '+k+' *');
for(const [kind,config] of Object.entries({api:{...base,name,main:'api.mjs'},
 collector:{...base,name:'festa-metrics-collector-staging',main:'staging/collector.mjs',triggers:{crons},
 d1_databases:[{binding:'DB',database_name:'festa-metrics-fixtures-staging',database_id:d1}],
 services:[{binding:'API',service:name}]}})){
 writeFileSync(kind+'.staging.local.jsonc',JSON.stringify(config,null,2)+'\n');
}
