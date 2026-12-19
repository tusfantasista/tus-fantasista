import {createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validate} from './schema.mjs';
export async function requestSummary(host,key,send=fetch){
  if(!/^festa-metrics-api(-staging)?\.[a-z0-9-]+\.workers\.dev$/.test(host)||!/^[a-f0-9]{64}$/.test(key))throw Error('configuration');
  const path='/v1/summary',time=String(Math.floor(Date.now()/1000));
  const signature=createHmac('sha256',key).update(['GET',host,path,time].join('\n')).digest('hex');
  const res=await send('https://'+host+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'X-Festa-Time':time,'X-Festa-Signature':signature}});
  if(!res.ok)throw Error('unavailable');
  return validate(await res.json(),Math.floor(Date.now()/1000));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const host=readFileSync(new URL('metrics.host',import.meta.url),'utf8').trim();
    if(!/^festa-metrics-api\.[a-z0-9-]+\.workers\.dev$/.test(host))throw Error('host');
    const key=execFileSync('/usr/bin/security',['find-generic-password','-s','FESTA60-Metrics-Read','-a',host,'-w'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    console.log(JSON.stringify(await requestSummary(host,key)));
  }catch{console.error('集計API未設定・認証失敗・期限切れ・取得失敗。前回値を保持してください。');process.exitCode=1}
}
