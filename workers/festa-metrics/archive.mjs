import {TTL,dateJST,keyFor,checkInternal,checkHistory,pickPublic} from './history.mjs';

const time=()=>Math.floor(Date.now()/1000);
async function readPublic(){
  const res=await fetch('https://tus-fantasista-festa60.pages.dev/api/festa60/public-summary',
    {redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
  if(!res.ok||!res.body)throw Error('public unavailable');
  const reader=res.body.getReader(),decoder=new TextDecoder();
  let n=0,s='';
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if((n+=value.byteLength)>65536){await reader.cancel();throw Error('size')}
    s+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(s+decoder.decode());
}
export async function capture(kv,clock=time,publicRead=readPublic){
  const at=clock(),day=dateJST(at),key=keyFor(day);
  const existing=await kv.get(key,'json');
  let row;
  if(existing!==null){
    row=checkHistory(existing,day,at);
    if(row.public!==null)return 'present';
  }else{
    const report=checkInternal(await kv.get('latest','json'),at,day);
    row={v:1,at,report,public:null};
  }
  try{row.public=pickPublic(await publicRead(),clock())}catch{
    if(!existing)await kv.put(key,JSON.stringify(row),{expiration:row.at+TTL});
    throw Error('public pending');
  }
  checkHistory(row,day,clock());
  await kv.put(key,JSON.stringify(row),{expiration:row.at+TTL});
  return 'saved';
}
export default {
  async scheduled(event,env){
    if(dateJST(event.scheduledTime/1000)!==dateJST(time()))throw Error('schedule date');
    const result=await capture(env.REPORTS);
    console.log(JSON.stringify({event:'festa_archive',result}));
  }
};
