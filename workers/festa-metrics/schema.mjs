const fields=s=>Object.fromEntries(s.split(' ').map(k=>[k,0]));
const seats=fields('applicants seats paid unpaid pending partial free review not_paid reception reception_paid reception_unknown');
const method=fields('count gross fee');
const shape={
  version:0, cutoff:0,
  people:{obog:seats,student:seats,all:seats,upgrade_review:0},
  stripe:{...fields('charges gross refunds fee afterChargeFees unclassified disputed invoiceCharges payouts payoutTotal otherFees adjustments cutoff'),
    byMethod:{card:method,link:method,customer_balance:method,other:method}},
  match:fields('matched matchedYen missingKey d1Only stripeOnly amountMismatch duplicate disputed fullyRefunded')
};
function check(x,model,key){
  if(model===0){
    if(!Number.isSafeInteger(x)||(x<0&&!['adjustments','afterChargeFees','otherFees'].includes(key)))throw Error('numeric field');
    return;
  }
  if(!x||Array.isArray(x)||Object.keys(x).length!==Object.keys(model).length)throw Error('shape');
  for(const k of Object.keys(model))check(x[k],model[k],k);
}
export function validate(x,now){
  check(x,shape);
  const {people:p,stripe:s,cutoff:t}=x;
  if(x.version!==1||t!==s.cutoff||t>now+30||now-t>7200)throw Error('stale');
  for(const k of Object.keys(seats))if(p.obog[k]+p.student[k]!==p.all[k])throw Error('groups');
  for(const g of [p.obog,p.student,p.all]){
    if(g.seats!==g.paid+g.not_paid+g.free+g.review||g.not_paid!==g.pending+g.partial+g.unpaid||
       g.reception_paid>Math.min(g.paid,g.reception)||g.reception+g.reception_unknown>g.seats)throw Error('seats');
  }
  if(s.afterChargeFees!==s.gross-s.fee-s.refunds||s.refunds>s.gross)throw Error('net');
  for(const k of Object.keys(method)){
    if(Object.values(s.byMethod).reduce((sum,m)=>sum+m[k],0)!==s[k==='count'?'charges':k])throw Error('methods');
  }
  return x;
}
