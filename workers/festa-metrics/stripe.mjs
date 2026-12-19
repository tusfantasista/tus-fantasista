export async function stripeSummary(read,cutoff,items=[],live=true) {
  const created={gte:1788015600,lt:cutoff};
  async function all(op,params){
    const out=[],seen=new Set();
    let after;
    for(let page=0;page<100;page++){
      const r=await read(op,{...params,limit:60,...(after?{starting_after:after}:{})});
      if(!Array.isArray(r?.data)||typeof r.has_more!=='boolean') throw Error(op+' incomplete');
      for(const x of r.data){
        if(!x.id||seen.has(x.id)||(x.livemode!==undefined&&x.livemode!==live))throw Error(op+' invalid page');
        seen.add(x.id);out.push(x);
      }
      if(!r.has_more)return out;
      if(!r.data.length)break;
      after=r.data.at(-1).id;
    }
    throw Error('pagination incomplete');
  }
  const charges=await all('GetCharges',{created});
  const invoices=await all('GetInvoices',{created,status:'paid'});
  const linked=new Set();
  for(const i of invoices){
    if(!i.lines?.data?.some(x=>/FESTA/i.test(x.description||'')))continue;
    if(i.lines.has_more||!i.lines.data.every(x=>/FESTA/i.test(x.description||'')))throw Error('check mixed invoice');
    for(const p of await all('GetInvoicePayments',{invoice:i.id})){
      if(p.status==='paid'&&p.payment?.payment_intent)linked.add(p.payment.payment_intent);
    }
  }
  const tx=await all('GetBalanceTransactions',{created,currency:'jpy'});
  const ledger=new Map(tx.map(x=>[x.id,x]));
  const payouts=await all('GetPayouts',{created});
  const a={cutoff,charges:0,gross:0,refunds:0,fee:0,byMethod:{},unclassified:0,disputed:0,invoiceCharges:0,payouts:0,payoutTotal:0};
  for(const c of charges){
    if(c.status!=='succeeded'||!c.paid||!c.captured)continue;
    const m=c.metadata||{},invoice=linked.has(c.payment_intent);
    if(!invoice&&!m.festa60_bank_preview_id&&!m.festa60_plan_upgrade_id&&!/^FESTA-/i.test(m.application_code||'')&&!/FESTA/i.test(c.description||'')){a.unclassified++;continue}
    const t=ledger.get(c.balance_transaction);
    if(c.currency!=='jpy'||!t||t.amount!==c.amount_captured||t.net!==t.amount-t.fee||![t.amount,t.fee,c.amount_refunded].every(Number.isSafeInteger))throw Error('unmatched charge');
    items.push([c.payment_intent,c.amount_captured-c.amount_refunded,!!c.disputed]);
    if(c.disputed)a.disputed++;
    if(invoice)a.invoiceCharges++;
    const method=c.payment_method_details.type;
    const key=['card','link','customer_balance'].includes(method)?method:'other';
    const g=a.byMethod[key]??={count:0,gross:0,fee:0};
    g.count++;g.gross+=t.amount;g.fee+=t.fee;
    a.charges++;a.gross+=t.amount;a.fee+=t.fee;a.refunds+=c.amount_refunded;
  }
  a.afterChargeFees=a.gross-a.refunds-a.fee;
  for(const p of payouts)if(p.currency==='jpy'&&p.status==='paid'){a.payouts++;a.payoutTotal+=p.amount}
  a.otherFees=tx.filter(t=>t.type==='stripe_fee').reduce((s,x)=>s-x.net,0);
  a.adjustments=tx.filter(t=>t.type==='adjustment').reduce((s,x)=>s+x.net,0);
  return a;
}

export function reconcile(expected,actual) {
  const out={matched:0,matchedYen:0,missingKey:0,d1Only:0,stripeOnly:0,amountMismatch:0,duplicate:0,disputed:0,fullyRefunded:0};
  const index=new Map();
  for(const [side,rows] of [['d',expected],['s',actual]]){
    for(const [id,amount,flag] of rows){
      if(!Number.isSafeInteger(amount)||amount<0)throw Error('invalid amount');
      if(!id||!/^pi_[A-Za-z0-9]+$/.test(id)){out.missingKey++;continue}
      if(!index.has(id))index.set(id,{d:[],s:[]});
      index.get(id)[side].push([amount,flag]);
    }
  }
  for(const {d,s} of index.values()){
    if(d.length>1||s.length>1)out.duplicate++;
    else if(s.length&&s[0][1])out.disputed++;
    else if(!s.length)out.d1Only++;
    else if(!d.length&&s[0][0]===0)out.fullyRefunded++;
    else if(!d.length)out.stripeOnly++;
    else if(d[0][0]!==s[0][0])out.amountMismatch++;
    else{out.matched++;out.matchedYen+=d[0][0]}
  }
  return out;
}
