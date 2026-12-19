import {query} from './query.mjs';
import {stripeSummary,reconcile} from './stripe.mjs';
import {validate} from './schema.mjs';

const paths={GetCharges:'charges',GetBalanceTransactions:'balance_transactions',
  GetInvoices:'invoices',GetInvoicePayments:'invoice_payments',GetPayouts:'payouts'};
export function stripeReader(env,send=fetch){
  const live=env.MODE==='production';
  if(!['production','staging'].includes(env.MODE)||!env.STRIPE_READ_KEY?.startsWith(live?'rk_live_':'rk_test_'))throw Error('restricted key required');
  return async(op,params)=>{
    if(!Object.hasOwn(paths,op))throw Error('operation');
    const url=new URL('https://api.stripe.com/v1/'+paths[op]);
    for(const [k,v] of Object.entries(params)){
      if(k==='created'){
        url.searchParams.set('created[gte]',v.gte);
        url.searchParams.set('created[lt]',v.lt);
      }else url.searchParams.set(k,v);
    }
    const res=await send(url,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+env.STRIPE_READ_KEY,'Stripe-Version':'2025-09-30.clover'}});
    if(!res.ok)throw Error('stripe unavailable');
    return res.json();
  };
}
function empty(){return {applicants:0,seats:0,paid:0,unpaid:0,pending:0,partial:0,free:0,
  review:0,not_paid:0,reception:0,reception_paid:0,reception_unknown:0}}
export function people(row){
  const p={obog:empty(),student:empty(),all:empty(),upgrade_review:row.reviews};
  for(const [student,pay,free,rec,main,n] of JSON.parse(row.counts)){
    const state=free?'free':pay==='partially_funded'?'partial':['paid','pending','unpaid'].includes(pay)?pay:'review';
    for(const g of [student?p.student:p.obog,p.all]){
      g.applicants+=main*n;g.seats+=n;g[state]+=n;
      if(['unpaid','pending','partial'].includes(state))g.not_paid+=n;
      if(rec==='attending'){g.reception+=n;if(state==='paid')g.reception_paid+=n}
      else if(rec!=='without_reception')g.reception_unknown+=n;
    }
  }
  return p;
}
export async function snapshot(env,cutoff,read){
  const row=await env.DB.prepare(query).first();
  const items=[];
  const stripe=await stripeSummary(read,cutoff,items,env.MODE==='production');
  for(const key of ['card','customer_balance','link','other']){
    stripe.byMethod[key]??={count:0,gross:0,fee:0};
  }
  const match=reconcile(JSON.parse(row.payments),items);
  return validate({version:1,cutoff,people:people(row),stripe,match},Math.floor(Date.now()/1000));
}
export default {
  async scheduled(event,env){
    try{
      const data=await snapshot(env,Math.floor(Date.now()/1000),stripeReader(env));
      await env.REPORTS.put('latest',JSON.stringify(data),{expirationTtl:7200});
      console.log('summary ready');
    }catch{throw Error('summary failed')}
  }
};
