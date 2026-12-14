// This endpoint has its own Access application. Never accept the admin cookie or an email header alone.
const decode = v => Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
const parse = v => JSON.parse(new TextDecoder().decode(decode(v)));
let cache;
async function verify(request,env) {
  const issuer=env.FESTA_VIEW_ISSUER, aud=env.FESTA_VIEW_AUD;
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !aud) return false;
  const token=request.headers.get("Cf-Access-Jwt-Assertion")||"";
  if (token.length>16000 || token.split('.').length!==3) return false;
  const [h,b,s]=token.split('.');
  const {kid,alg}=parse(h), claim=parse(b), now=Date.now()/1000;
  if (!kid || alg!=="RS256" || claim.iss!==issuer || !Array.isArray(claim.aud) ||
      !claim.aud.includes(aud) || !claim.email || claim.type!=="app" ||
      !Number.isFinite(claim.exp) || claim.exp<=now || claim.nbf>now) return false;
  if (cache?.issuer!==issuer || now>=cache.until) {
    const response=await fetch(issuer+"/cdn-cgi/access/certs",{redirect:"error"});
    if(!response.ok) return false;
    cache={issuer,until:now+300,keys:(await response.json()).keys};
  }
  const jwk=cache.keys.find(k=>k.kid===kid && k.kty==="RSA");
  if (!jwk) return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(s),new TextEncoder().encode(h+"."+b));
}
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export async function view(request,env) {
  if(request.method!=="GET")return new Response(null,{status:405,headers});
  const host=new URL(request.url).hostname;
  const demo=env.ENVIRONMENT==='staging' && host.endsWith('.fantasista-review-202605-staging.pages.dev');
  const config=host==='tus-fantasista-festa60.pages.dev' ? {
    FESTA_VIEW_ISSUER:'https://fantasista-review-202605-staging-pages.cloudflareaccess.com',
    FESTA_VIEW_AUD:'833cdf41eaa58e7397e8059821a179783404c3f9fe9293234a7b22c5d95782ad'
  } : host==='test.invalid' ? env : {};
  if(!demo && !await verify(request,config).catch(()=>false))return new Response("閲覧権限を確認できません。",{status:403,headers});
  const {results}=demo ? {results:[
    {full_name:'見本 一郎',category:'一般',payment:'入金済'},
    {full_name:'見本 花子',category:'現役',payment:'未入金'}
  ]} : await env.DB.prepare(`SELECT a.full_name,
    CASE WHEN a.ticket_type LIKE 'absent_donation_%' THEN '欠席寄付'
         WHEN a.ticket_type='current_student' THEN '現役'
         WHEN a.ticket_type LIKE 'obog_staff%' THEN '役員・手伝い' ELSE '一般' END AS category,
    CASE WHEN a.payment_status='paid' THEN '入金済'
         WHEN p.status='partially_funded' OR (p.amount_received_jpy>0 AND p.amount_remaining_jpy>0) THEN '一部入金'
         ELSE '未入金' END AS payment
    FROM applications a LEFT JOIN payments p ON p.id=(SELECT id FROM payments WHERE application_id=a.id ORDER BY created_at DESC LIMIT 1)
    WHERE a.status NOT IN ('cancelled','refunded') AND a.payment_status NOT IN ('cancelled','refunded')
    AND NOT (COALESCE(p.payment_method,a.payment_method,'')='stripe_checkout' AND COALESCE(p.stripe_checkout_session_id,'')<>''
    AND a.payment_status<>'paid' AND COALESCE(a.application_received_email_sent_at,'')='' AND COALESCE(p.payment_confirmed_email_sent_at,'')='')
    ORDER BY a.created_at DESC`).all();
  const stamp=new Date().toLocaleTimeString("ja-JP",{timeZone:"Asia/Tokyo"});
  return new Response(`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>申込状況｜FESTA 60</title>
<style>body{font:16px/1.6 system-ui;color:#17283f;background:#f6f5ef;max-width:800px;margin:3em auto;padding:0 4%}small{color:#735421;letter-spacing:.12em}h1{font:600 28px serif}table{border-collapse:collapse;width:100%;background:white}th,td{padding:.8em .5em;border-bottom:1px solid #ddd;text-align:left}th{background:#17283f;color:white}td:last-child{white-space:nowrap}a{color:#194574}p{font-size:14px}@media(max-width:500px){body{font-size:14px}}</style>
${demo?"<p>テスト環境・架空の申込例です</p>":""}<small>FESTA 60　／　関係者限定・閲覧専用</small><h1>申込状況</h1>
<p>有効な申込 ${results.length}件　入金済 ${results.filter(a=>a.payment==='入金済').length}件</p>
<p>${stamp} 更新（日本時間）・60秒ごとに自動更新　<a href="./">今すぐ更新</a></p>
<table><thead><tr><th>申込者名</th><th>参加区分</th><th>入金状況</th></tr></thead><tbody>${results.map(r=>'<tr><td>'+esc(r.full_name)+'</td><td>'+esc(r.category)+'</td><td>'+esc(r.payment)+'</td></tr>').join('')}</tbody></table></html>`,{headers});
}
