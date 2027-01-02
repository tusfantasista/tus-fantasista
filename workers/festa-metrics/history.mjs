import {validate} from './schema.mjs';

export const TTL=30*86400;
export const dateJST=t=>new Date((t+32400)*1000).toISOString().slice(0,10);
export const keyFor=day=>'daily/v1/'+day;
const exact=(obj,fields)=>{
  if(!obj||Array.isArray(obj)||Object.keys(obj).sort().join(',')!==[...fields].sort().join(','))throw Error('invalid fields');
};
const fields=['obog_participant_count','companion_count','participant_target_count','supporter_count','donation_equivalent_jpy'];
const numeric=v=>{if(!Number.isSafeInteger(v)||v<0)throw Error('invalid total');return v};
export function pickPublic(data,checked){
  const s=data?.summary;
  if(data?.ok!==true||s?.participant_count_visible!==true)throw Error('not published');
  const f=Object.fromEntries(fields.map(k=>[k,numeric(s[k])]));
  if(!/(Z|[+-]\d\d:\d\d)$/.test(s.last_updated_at))throw Error('no offset');
  f.updated=numeric(Math.floor(Date.parse(s.last_updated_at)/1000));
  f.checked=checked;
  if(f.updated>checked||Math.max(f.participant_target_count-f.obog_participant_count-f.companion_count,0)!==s.participant_target_remaining_count)throw Error('public mismatch');
  return f;
}
export function checkInternal(report,at,day){
  validate(report,numeric(at));
  const clock=(report.cutoff+32400)%86400;
  if(dateJST(report.cutoff)!==day||dateJST(at)!==day||clock<27600||report.cutoff>at||(at+32400)%86400<28800)throw Error('collection time');
  return report;
}
export function checkHistory(entry,day,now){
  exact(entry,['v','at','report','public']);
  const {v,at,report,public:f}=entry;
  if(v!==1||at>now||now>=at+TTL)throw Error('expired');
  checkInternal(report,at,day);
  if(f!==null){
    exact(f,[...fields,'checked','updated']);
    Object.values(f).forEach(numeric);
    if(f.checked<at||f.updated>f.checked||f.checked>now||dateJST(f.checked)!==day)throw Error('invalid public time');
  }
  return entry;
}
