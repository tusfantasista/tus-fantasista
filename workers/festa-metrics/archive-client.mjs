import {createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {checkHistory,dateJST} from './history.mjs';

const jst=t=>new Date((t+32400)*1000).toISOString().slice(0,19)+'+09:00';
export async function readDay(host,key,day,send=fetch){
  if(!/^festa-metrics-api\.[a-z0-9-]+\.workers\.dev$/.test(host)||!/^[a-f0-9]{64}$/.test(key)||!/^20\d\d-\d\d-\d\d$/.test(day))throw Error('configuration');
  const path='/v1/archive/'+day,ts=String(Math.floor(Date.now()/1000));
  const signature=createHmac('sha256',key).update(['GET',host,path,ts].join('\n')).digest('hex');
  const res=await send('https://'+host+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'X-Festa-Time':ts,'X-Festa-Signature':signature}});
  if(res.status===404)return null;
  if(!res.ok)throw Error('unavailable');
  const row=checkHistory(await res.json(),day,Math.floor(Date.now()/1000));
  if(row.public===null)return null;
  const {updated,checked,...f1}=row.public;
  f1.checked_jst=jst(checked);
  f1.last_update_jst=jst(updated);
  f1.seats=f1.obog_participant_count+f1.companion_count;
  return {archived:true,observed:jst(row.at),report:row.report,f1};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const root=new URL('../../outputs/festa-ontology/',import.meta.url);
    const host=readFileSync(new URL('scripts/metrics.host',root),'utf8').trim();
    const start=readFileSync(new URL('archive.enabled',import.meta.url),'utf8').trim();
    if(!/^festa-metrics-api\.[a-z0-9-]+\.workers\.dev$/.test(host)||!/^20\d\d-\d\d-\d\d$/.test(start))throw Error('configuration');
    const latest=readFileSync(new URL('references/LIVE.md',root),'utf8').split('\n');
    const now=Math.floor(Date.now()/1000);
    const dates=Array.from({length:31},(_,i)=>dateJST(now-i*86400)).filter(day=>day>=start&&
      !(latest.some(l=>l.startsWith(day+'|'))&&latest.some(l=>l.startsWith(day+' '))));
    const key=dates.length?execFileSync('/usr/bin/security',['find-generic-password','-s','FESTA60-Metrics-Read','-a',host,'-w'],
       {timeout:15000,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim():'';
    const result=[];
    for(const day of dates){
      const row=await readDay(host,key,day);
      if(row)result.push(row);
    }
    process.stdout.write(JSON.stringify(result));
  }catch{console.error('履歴の検証未完了。前回値を維持します。');process.exitCode=1}
}
