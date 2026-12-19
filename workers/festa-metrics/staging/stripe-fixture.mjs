// Synthetic transactions. No outgoing requests.
const charges=[10000,5000,5000].map((amount,i)=>({amount_captured:amount,id:'c'+i,payment_intent:'pi_'+(i+1),balance_transaction:'b'+i,paid:true,captured:true,status:'succeeded',livemode:false,currency:'jpy',amount_refunded:0,payment_method_details:{type:'card'},metadata:i===2?{}:{application_code:'FESTA-test'}}));
const fixture={GetCharges:charges,GetInvoices:[{id:'test',lines:{data:[{description:'60周年FESTA'}]}}],
 GetInvoicePayments:[{id:'inv-payment',status:'paid',payment:{payment_intent:'pi_3'}}],
 GetBalanceTransactions:charges.map((c,i)=>({id:'b'+i,amount:c.amount_captured,fee:10,net:c.amount_captured-10})),GetPayouts:[]};
export async function read(op,p){
 if(op==='GetCharges')return p.starting_after?{data:charges.slice(1),has_more:false}:{data:charges.slice(0,1),has_more:true};
 return {data:fixture[op],has_more:false};
}
