import {keyFor,checkHistory} from './history.mjs';
import {validate} from './schema.mjs';
const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(status,value={})=>new Response(JSON.stringify(value),{status,headers});
const enc=new TextEncoder();
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const now=Math.floor(Date.now()/1000);
    const archive=/^\/v1\/archive\/(20\d\d-\d\d-\d\d)$/.exec(url.pathname);
    if(request.method!=='GET'||(!archive&&url.pathname!=='/v1/summary')||url.search||request.body)return reply(404);
    const ts=request.headers.get('X-Festa-Time')||'';
    const sig=request.headers.get('X-Festa-Signature')||'';
    const expiry=Number(env.AUTH_EXPIRES);
    if(url.protocol!=='https:'||!Number.isSafeInteger(expiry)||expiry<=now||
       !/^[a-f0-9]{64}$/.test(env.SUMMARY_KEY||'')||!/^\d{10}$/.test(ts)||
       Math.abs(now-Number(ts))>45||!/^[a-f0-9]{64}$/.test(sig))return reply(401);
    try{
      const key=await crypto.subtle.importKey('raw',enc.encode(env.SUMMARY_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
      const ok=await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),v=>parseInt(v,16)),
        enc.encode(['GET',url.host,url.pathname,ts].join('\n')));
      if(!ok)return reply(401);
      if(archive){
        const row=await env.REPORTS.get(keyFor(archive[1]),'json');
        if(row===null)return reply(404);
        return reply(200,checkHistory(row,archive[1],now));
      }
      const data=await env.REPORTS.get('latest','json');
      return reply(200,validate(data,now));
    }catch{return reply(503)}
  }
};
