// This endpoint has its own Access application. Never accept the admin cookie or an email header alone.
const decode = v => Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(v.length/4)*4,'=')), c=>c.charCodeAt(0));
const parse = v => JSON.parse(new TextDecoder().decode(decode(v)));
let cache;
async function verify(request,env) {
  const issuer=env.FESTA_VIEW_ISSUER, aud=env.FESTA_VIEW_AUD;
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !aud) return 'config';
  const header=request.headers.get("Cf-Access-Jwt-Assertion");
  // Pages can forward the signed Access cookie without the assertion header.
  const tokens=header ? [header] : (request.headers.get('Cookie')||'').split(';')
    .map(x=>x.trim()).filter(x=>x.startsWith('CF_Authorization=')).map(x=>x.slice(17)).slice(0,4);
  let error='missing';
  for(const token of tokens){
    try{
      error=await checkToken(token,issuer,aud);
      if(!error)return null;
    }catch{error='format'}
  }
  return error;
}
async function checkToken(token,issuer,aud){
  if(token.length>16000 || token.split('.').length!==3)return 'format';
  const [h,b,s]=token.split('.');
  const {kid,alg}=parse(h), claim=parse(b), now=Date.now()/1000;
  if(!kid || alg!=="RS256")return 'algorithm';
  if(claim.iss!==issuer)return 'issuer';
  if(![claim.aud].flat().includes(aud))return 'audience';
  if(!claim.email || claim.type!=="app")return 'identity';
  if(!Number.isFinite(claim.exp) || claim.exp<=now || claim.nbf>now)return 'expired';
  if(cache?.issuer!==issuer || now>=cache.until){
    try{
      const response=await fetch(issuer+"/cdn-cgi/access/certs",{redirect:"manual"});
      if(response.status!==200)return 'certs';
      cache={issuer,until:now+300,keys:(await response.json()).keys};
    }catch{return 'fetch'}
  }
  const jwk=cache.keys.find(k=>k.kid===kid && k.kty==="RSA");
  if(!jwk)return 'key';
  try{
    const key=await crypto.subtle.importKey("jwk",{kty:'RSA',n:jwk.n,e:jwk.e,alg:'RS256'},{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(s),new TextEncoder().encode(h+"."+b)) ? null : 'signature';
  }catch{return 'crypto'}
}
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export async function view(request,env,participation) {
  if(request.method!=="GET")return new Response(null,{status:405,headers});
  const host=new URL(request.url).hostname;
  const demo=env.ENVIRONMENT==='staging' && host.endsWith('.fantasista-review-202605-staging.pages.dev');
  const config=host==='tus-fantasista-festa60.pages.dev' ? {
    FESTA_VIEW_ISSUER:'https://fantasista-review-202605-staging-pages.cloudflareaccess.com',
    FESTA_VIEW_AUD:'833cdf41eaa58e7397e8059821a179783404c3f9fe9293234a7b22c5d95782ad'
  } : demo ? {
    FESTA_VIEW_ISSUER:'https://fantasista-review-202605-staging-pages.cloudflareaccess.com',
    FESTA_VIEW_AUD:'9fa379a2c0ad4cc653d920afe3eb845ace2b5f2b63fb8796a8447d5de4005847'
  } : host==='test.invalid' ? env : {};
  const error=await verify(request,config);
  if(error)return new Response("閲覧権限を確認できません。"+(demo?' ['+error+']':''),{status:403,headers});
  const [summary,rows]=demo ? sample() : await Promise.all([participation(env.DB),readRows(env.DB)]);
  return new Response(render(summary,rows,demo),{headers});
}

async function readRows(db){
  // Match the administrator's payment calculation without selecting contact or transaction IDs.
  const {results}=await db.prepare(`WITH upgrades AS (
    SELECT application_id, SUM(amount_jpy-refunded_amount_jpy) paid_jpy
    FROM application_plan_upgrades WHERE applied_at IS NOT NULL GROUP BY application_id)
    SELECT a.full_name,a.graduation_year,a.ticket_type,a.reception_attendance,a.payment_status,a.payment_method,
      a.total_amount_jpy,a.donation_equivalent_jpy,a.paid_at,a.application_received_email_sent_at,
      p.status latest_payment_status,p.payment_method latest_payment_method,
      COALESCE(p.stripe_checkout_session_id,'')<>'' stripe_checkout_session_id,
      p.payment_confirmed_email_sent_at,p.amount_remaining_jpy,
      CASE WHEN u.application_id IS NOT NULL THEN a.total_amount_jpy ELSE p.amount_total END amount_total,
      CASE WHEN u.paid_jpy>0 THEN COALESCE(NULLIF(p.amount_received_jpy,0),
        CASE WHEN p.status='paid' THEN p.amount_total END,0)+u.paid_jpy
        ELSE p.amount_received_jpy END amount_received_jpy
    FROM applications a LEFT JOIN upgrades u ON u.application_id=a.id
    LEFT JOIN payments p ON p.id=(SELECT id FROM payments WHERE application_id=a.id ORDER BY created_at DESC LIMIT 1)
    ORDER BY a.created_at DESC`).all();
  return results;
}
function sample(){
  return [{festa_attendee_count:3,confirmed_festa_attendee_count:2,reception_attendee_count:2,
    confirmed_reception_attendee_count:2,reception_non_attendee_count:1,application_count:2,companion_count:1,
    obog_applicant_count:1,current_student_applicant_count:1,adult_companion_count:1,obog_reception_count:1,
    adult_companion_reception_count:1,cohort_eleven_over_count:1,cohort_current_student_count:1},[
    {full_name:'見本 一郎',graduation_year:2008,ticket_type:'obog',reception_attendance:'attending',payment_status:'paid',amount_total:20000},
    {full_name:'見本 花子',ticket_type:'current_student',reception_attendance:'without_reception',payment_status:'unpaid',amount_total:5000},
    {full_name:'見本 次郎',ticket_type:'absent_donation_5000',payment_status:'paid',amount_total:5000,donation_equivalent_jpy:5000}
  ]];
}
// Pure plan and accounting rules from festa60-admin.js, checked for parity in tests.
function planKey(ticketType) {
  const value = String(ticketType || "");
  if (value.includes("__platinum")) return "platinum";
  if (value.includes("__gold")) return "gold";
  if (value.includes("__silver")) return "silver";
  if (value.includes("__bronze")) return "bronze";
  if (value.startsWith("absent_donation_")) return "absent_donation";
  if (value.startsWith("obog_staff")) return "staff";
  if (value === "current_student") return "current_student";
  return "standard";
}

function planLabel(ticketType) {
  const value = String(ticketType || "");
  const key = planKey(value);
  if (value.startsWith("obog_staff__")) {
    const tier = value.includes("__platinum") ? "プラチナ" : value.includes("__gold") ? "ゴールド" : value.includes("__silver") ? "シルバー" : "ブロンズ";
    return `役員・お手伝い／${tier}`;
  }
  const labels = {
    platinum: "プラチナ",
    gold: "ゴールド",
    silver: "シルバー",
    bronze: "ブロンズ",
    staff: "役員・お手伝い",
    current_student: "現役",
    absent_donation: value.endsWith("30000") ? "欠席寄付 プレミアム" : value.endsWith("10000") ? "欠席寄付 アドバンス" : "欠席寄付 スタンダード",
    standard: value === "obog_6_10" ? "通常参加（卒部6〜10年目）" : value === "obog_5_under" ? "通常参加（卒部1〜5年目）" : "通常参加"
  };
  return labels[key];
}

function effectivePaymentStatus(application) {
  const recordedAmount = Number(application.amount_received_jpy || 0);
  const remainingAmount = Number(application.amount_remaining_jpy || 0);
  const applicationStatus = application.payment_status || application.paymentStatus || "";
  if (["cancelled", "refunded"].includes(applicationStatus)) return applicationStatus;
  if (applicationStatus !== "paid" && recordedAmount > 0 && remainingAmount > 0) {
    return "partially_funded";
  }
  if (application.latest_payment_status === "partially_funded") return "partially_funded";
  const paymentMethod = application.latest_payment_method || application.payment_method;
  const isIncompleteCheckout = paymentMethod === "stripe_checkout"
    && Boolean(application.stripe_checkout_session_id)
    && applicationStatus !== "paid"
    && !application.application_received_email_sent_at
    && !application.payment_confirmed_email_sent_at;
  if (isIncompleteCheckout) return "checkout_incomplete";
  if (["failed", "expired"].includes(application.latest_payment_status)) return application.latest_payment_status;
  return applicationStatus || application.latest_payment_status || "unpaid";
}

function receivedAmount(application) {
  const status = effectivePaymentStatus(application);
  const recordedAmount = Number(application.amount_received_jpy || 0);
  if (status === "refunded") return 0;
  if (status === "partially_funded") return recordedAmount;
  if (status === "paid") return recordedAmount || expectedAmount(application);
  if (status === "cancelled" && (recordedAmount > 0 || application.paid_at)) {
    return recordedAmount || expectedAmount(application);
  }
  return 0;
}

function expectedAmount(application) {
  return Number(application.amount_total ?? application.total_amount_jpy ?? application.amount ?? 0);
}

function outstandingAmount(application) {
  const status = effectivePaymentStatus(application);
  if (["cancelled", "refunded", "checkout_incomplete"].includes(status)) return 0;
  return Math.max(0, expectedAmount(application) - receivedAmount(application));
}

function countedApplicationAmount(application) {
  const status = effectivePaymentStatus(application);
  if (["refunded", "checkout_incomplete"].includes(status)) return 0;
  if (status === "cancelled") return receivedAmount(application);
  return expectedAmount(application);
}

const metric=(name,value,note='',tone='')=>`<article class="admin-metric admin-metric--${tone}"><span>${name}</span><strong>${value}</strong><small>${note}</small></article>`;
function bars(title,values,tone=''){
  const max=Math.max(1,...Object.values(values));
  return `<div class="admin-panel"><h3>${title}</h3><div class="admin-bar-chart">${Object.entries(values).filter(([,n])=>n>0).map(([label,n])=>
    `<div class="admin-bar-row"><span>${esc(label)}</span><span class="admin-bar-row__track"><span class="admin-bar-row__fill admin-bar-row__fill--${tone}" style="width:${Math.round(n*100/max)}%"></span></span><strong>${n}</strong></div>`).join('')||'該当なし'}</div></div>`;
}
const yen=n=>'¥'+n.toLocaleString('ja-JP');
const sum=(rows,fn)=>rows.reduce((total,r)=>total+fn(r),0);
const labels={paid:'入金済み',partially_funded:'不足入金',pending:'手続中',unpaid:'未入金',failed:'未入金',expired:'未入金'};
function render(s,rows,demo){
  const formal=rows.filter(r=>effectivePaymentStatus(r)!=='checkout_incomplete');
  const active=formal.filter(r=>!['cancelled','refunded'].includes(effectivePaymentStatus(r)));
  const paid=active.filter(r=>effectivePaymentStatus(r)==='paid');
  const partial=active.filter(r=>effectivePaymentStatus(r)==='partially_funded');
  const pending=active.length-paid.length-partial.length;
  const supporters=paid.filter(r=>r.donation_equivalent_jpy>0);
  const received=sum(formal,receivedAmount), expected=sum(formal,countedApplicationAmount);
  const plans={};
  for(const r of active){
    const name=planLabel(r.ticket_type).split('（')[0].split('／').pop();
    plans[name]=(plans[name]||0)+1;
  }
  const breakdown=prefix=>({'OBOG本人':s['obog_'+prefix+'_count'],'現役本人':s['current_student_'+prefix+'_count'],
    '大人同伴':s[prefix==='applicant'?'adult_companion_count':'adult_companion_reception_count'],
    '子供同伴':s[prefix==='applicant'?'child_companion_count':'child_companion_reception_count']});
  const stamp=new Date().toLocaleTimeString("ja-JP",{timeZone:"Asia/Tokyo"});
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>申込・参加・入金状況｜FESTA 60</title><link rel="stylesheet" href="/assets/css/festa60-admin.css?v=20260830-1">
<script defer src="/assets/js/festa60-view.js?v=1"></script></head><body class="admin-page">
${demo?'<div class="admin-environment">テスト環境・架空の申込例です</div>':''}
<header class="admin-header"><div><p class="admin-eyebrow">FANTASISTA 60TH FESTA</p><h1>申込・参加・入金状況</h1></div>
<div class="admin-header__meta"><span class="admin-access">閲覧専用</span><a class="admin-button" href="#list">申込一覧へ</a></div></header>
<main class="admin-main"><section id="dashboard"><div class="admin-section-heading"><div><p class="admin-section-label">Summary</p><h2>参加状況</h2></div>
<p class="admin-updated">${stamp} 更新（日本時間）・60秒ごとに自動更新</p></div>
<p class="admin-definition">参加予定は同伴者を含み、取消・返金・欠席寄付を除きます。入金済みの方を参加確定として集計します。</p>
<div class="admin-metrics admin-metrics--participation">
${metric('FESTA参加予定',s.festa_attendee_count+'名','入金済み・参加確定 '+s.confirmed_festa_attendee_count+'名','accent')}
${metric('懇親会参加予定',s.reception_attendee_count+'名','入金済み・参加確定 '+s.confirmed_reception_attendee_count+'名','success')}
${metric('懇親会不参加',s.reception_non_attendee_count+'名','FESTA第一部のみ参加')}
${metric('本人・同伴者',s.application_count+'名 / '+s.companion_count+'名','参加申込 '+s.application_count+'件')}</div>
<div class="admin-summary-grid admin-summary-grid--three">
${bars('FESTA参加者の内訳',breakdown('applicant'))}${bars('懇親会参加者の内訳',breakdown('reception'),'paid')}
${bars('卒部年次構成（申込者本人）',{'卒部11年以上':s.cohort_eleven_over_count,'卒部6〜10年':s.cohort_six_ten_count,'卒部1〜5年':s.cohort_five_under_count,'学習院桜友会':s.cohort_gakushuin_count,'現役':s.cohort_current_student_count,'年次未確認':s.cohort_unknown_count})}</div>
<div class="admin-subsection-heading"><div><p class="admin-section-label">Payments</p><h2>入金・プラン状況</h2></div></div>
<div class="admin-metrics">
${metric('全申込件数',formal.length+'件','欠席寄付・取消・返金を含む')}
${metric('入金済み',paid.length+'件',yen(sum(paid,receivedAmount)),'success')}
${metric('不足入金',partial.length+'件','不足 '+yen(sum(partial,outstandingAmount)),'warning')}
${metric('未入金・手続中',pending+'件','未収 '+yen(sum(active,outstandingAmount)),'danger')}
${metric('申込総額',yen(expected),'未入金取消・返金済みは0円')}
${metric('確認済み入金額',yen(received),'入金率 '+(expected?Math.round(received*100/expected):0)+'%','accent')}
${metric('入金済み寄付相当額',yen(sum(supporters,r=>Number(r.donation_equivalent_jpy))),'参加費・チケット額面を除外','success')}
${metric('入金済みサポーター',supporters.length+'名','匿名を含む','success')}</div>
<div class="admin-summary-grid">${bars('入金状況',{'入金済み':paid.length,'不足入金':partial.length,'未入金等':pending,'決済未完了':rows.length-formal.length,'取消・返金':formal.length-active.length})}
${bars('参加プラン（取消・返金を除く）',plans)}</div></section>
<section id="list"><div class="admin-section-heading"><div><p class="admin-section-label">Applications</p><h2>申込一覧</h2></div>
<button type="button" class="admin-button" id="refresh">更新</button></div>
<div class="admin-filters"><label class="admin-field">検索<input type="search" id="query" placeholder="申込者名・卒部年度" autocomplete="off"></label>
<label class="admin-field">入金状態<select id="payment"><option value="">すべて</option></select></label>
<label class="admin-field">プラン<select id="plan"><option value="">すべて</option></select></label>
<label class="admin-field">並び順<select id="order"><option>申込が新しい順</option><option>申込が古い順</option><option>氏名順</option></select></label></div>
<p id="count" aria-live="polite">有効な申込 ${active.length}件</p><div class="admin-table-wrapper"><table class="admin-table"><thead><tr><th>申込者・卒部年度</th><th>プラン</th><th>懇親会（本人）</th><th>入金状態</th></tr></thead>
<tbody>${active.map(r=>{
    const status=effectivePaymentStatus(r);
    const reception=r.ticket_type.startsWith('absent_donation_')?'対象外':r.reception_attendance==='attending'?'参加':r.reception_attendance==='without_reception'?'不参加':'未確認';
    const cohort=r.ticket_type==='current_student'?'現役':
      /^\d{4}$/.test(String(r.graduation_year))?r.graduation_year+'年度卒':'卒部年度未登録';
    return `<tr><td data-label="申込者"><div><strong>${esc(r.full_name)}</strong><small>${cohort}</small></div></td><td data-label="プラン">${esc(planLabel(r.ticket_type))}</td><td data-label="懇親会（本人）">${reception}</td><td data-label="入金状態"><span class="admin-status admin-status--${status==='paid'?'paid':status==='partially_funded'?'partial':'pending'}">${labels[status]||'未確認'}</span></td></tr>`;
  }).join('')}</tbody></table></div><a href="#dashboard">参加状況へ戻る</a></section></main></body></html>`;
}
