import {sendText} from './meta.js';
export async function activateSubscription(db,{waId,planCode,actor,providerReference=null}) {
  const client=await db.connect();
  try {
    await client.query('BEGIN');
    const plan=(await client.query('SELECT * FROM plans WHERE code=$1 AND active=true',[planCode])).rows[0];
    if(!plan || plan.code==='free') throw new Error('Unknown or non-paid plan');
    const payment=(await client.query("SELECT * FROM payments WHERE wa_id=$1 AND plan_code=$2 AND status='pending' AND ($3::text IS NULL OR provider_reference=$3) ORDER BY id DESC LIMIT 1 FOR UPDATE",[waId,planCode,providerReference])).rows[0];
    if(!payment) throw new Error('No matching pending payment. Create a pending payment record first.');
    const now=new Date();
    const expires=new Date(now.getTime()+plan.duration_days*86400000);
    await client.query("UPDATE payments SET status='verified',billed_by=$2,verified_at=now() WHERE id=$1",[payment.id,actor]);
    await client.query("UPDATE subscriptions SET status='expired' WHERE wa_id=$1 AND status='active'",[waId]);
    const sub=(await client.query("INSERT INTO subscriptions(wa_id,plan_code,starts_at,expires_at,status,billed_by) VALUES($1,$2,$3,$4,'active',$5) RETURNING id,starts_at,expires_at",[waId,planCode,now,expires,actor])).rows[0];
    await client.query("INSERT INTO audit_log(actor,action,target,details) VALUES($1,'subscription.activated',$2,$3)",[actor,waId,JSON.stringify({paymentId:payment.id,planCode,subscriptionId:sub.id})]);
    await client.query('COMMIT');
    const amount='$'+(plan.price_cents/100).toFixed(2);
    const receipt='ICEBACK AI — PAYMENT RECEIPT\nCustomer: '+waId+'\nPackage: '+plan.name+'\nAmount: '+amount+' USD\nPayment reference: '+(payment.provider_reference||('PAY-'+payment.id))+'\nDate billed: '+now.toISOString()+'\nActivated: '+now.toISOString()+'\nExpires: '+expires.toISOString()+'\nBilled by: '+actor+'\nStatus: PAID — ACTIVATED';
    await sendText(waId,receipt);
    return {subscriptionId:sub.id,expiresAt:expires.toISOString(),paymentId:payment.id};
  } catch(error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
