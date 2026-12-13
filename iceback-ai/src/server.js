import 'dotenv/config';
import express from 'express';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import helmet from 'helmet';
import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import pg from 'pg';
import {answer} from './ai.js';
import {sendText,getMedia} from './meta.js';
import {activateSubscription} from './billing.js';
const {Pool}=pg;
const app=express();
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:false}:undefined});
const schemaPath=path.join(path.dirname(fileURLToPath(import.meta.url)),'schema.sql');
app.use(helmet({contentSecurityPolicy:false}));
app.get('/health',(_req,res)=>res.json({ok:true,service:'ICEBACK AI'}));
app.get('/webhook',(req,res)=>{
  const mode=req.query['hub.mode'],token=req.query['hub.verify_token'],challenge=req.query['hub.challenge'];
  if(mode==='subscribe' && token && token===process.env.WEBHOOK_VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.sendStatus(403);
});
app.post('/webhook',express.raw({type:'application/json',limit:'10mb'}),async(req,res)=>{
  const signature=req.get('x-hub-signature-256')||'';
  const secret=process.env.META_APP_SECRET||'';
  if(!secret) return res.sendStatus(503);
  const expected='sha256='+createHmac('sha256',secret).update(req.body).digest('hex');
  const a=Buffer.from(signature),b=Buffer.from(expected);
  if(a.length!==b.length || !timingSafeEqual(a,b)) return res.sendStatus(401);
  let payload; try{payload=JSON.parse(req.body.toString('utf8'));}catch{return res.sendStatus(400);}
  res.sendStatus(200);
  try{
    for(const entry of payload.entry||[]) for(const change of entry.changes||[]) for(const msg of change.value?.messages||[]){
      const waId=msg.from, eventId=msg.id||randomUUID();
      const contact=(change.value.contacts||[]).find(x=>x.wa_id===waId);
      await pool.query('INSERT INTO users(wa_id,display_name,updated_at) VALUES($1,$2,now()) ON CONFLICT(wa_id) DO UPDATE SET display_name=COALESCE(EXCLUDED.display_name,users.display_name),updated_at=now()',[waId,contact?.profile?.name||null]);
      const inserted=await pool.query('INSERT INTO inbound_events(event_id,wa_id,payload) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING event_id',[eventId,waId,JSON.stringify(msg)]);
      if(inserted.rowCount) processInbound(waId,msg).catch(err=>console.error('inbound processing error',err));
    }
  }catch(err){console.error('webhook processing error',err);}
});
async function processInbound(waId,msg){
  const text=msg.text?.body||msg.button?.text||msg.interactive?.button_reply?.title||msg.interactive?.list_reply?.title||'';
  const mediaId=msg.image?.id||null;
  const day=(await pool.query("SELECT COALESCE((SELECT s.plan_code FROM subscriptions s WHERE s.wa_id=$1 AND s.status='active' AND s.expires_at>now() ORDER BY s.expires_at DESC LIMIT 1),'free') AS plan",[waId])).rows[0].plan;
  const usage=(await pool.query('INSERT INTO usage_daily(wa_id,usage_date,messages) VALUES($1,CURRENT_DATE,1) ON CONFLICT(wa_id,usage_date) DO UPDATE SET messages=usage_daily.messages+1 RETURNING messages',[waId])).rows[0].messages;
  const plan=(await pool.query('SELECT daily_limit FROM plans WHERE code=$1',[day])).rows[0];
  if(usage>plan.daily_limit){await sendText(waId,'You have reached your daily '+day+' message allowance. Send PLANS to see available packages.');return;}
  if(/^plans$/i.test(text.trim())){
    const rows=(await pool.query("SELECT name,price_cents,daily_limit,duration_days FROM plans WHERE active=true ORDER BY price_cents")).rows;
    await sendText(waId,rows.map(p=>p.name+': '+(p.price_cents?'$'+(p.price_cents/100).toFixed(2)+' / '+p.duration_days+' days':'FREE')+' — '+p.daily_limit+' messages/day').join('\n')+'\n\nSend BUY starter, BUY pro or BUY ultimate to request payment instructions.');
    return;
  }
  if(/^buy\s+(starter|pro|ultimate)$/i.test(text.trim())){
    const code=text.trim().split(/\s+/)[1].toLowerCase();
    const p=(await pool.query('SELECT * FROM plans WHERE code=$1',[code])).rows[0];
    await pool.query("INSERT INTO payments(wa_id,plan_code,amount_cents,status) VALUES($1,$2,$3,'pending')",[waId,code,p.price_cents]);
    await sendText(waId,'Your '+p.name+' request is pending. EcoCash merchant checkout is not yet enabled on this deployment. An administrator will send verified payment instructions. Never send your PIN or OTP in WhatsApp.');
    return;
  }
  let image=null;
  if(mediaId && msg.type==='image'){image=await getMedia(mediaId);}
  const prompt=text|| (msg.type==='audio'?'The user sent a voice note. Voice transcription is not enabled yet. Ask them to send text for now.':'Please describe how you can help.');
  const response=await answer(prompt,image);
  await sendText(waId,response);
}
function admin(req,res,next){
  const token=(req.get('authorization')||'').replace(/^Bearer\s+/i,'');
  const expected=process.env.ADMIN_API_TOKEN||'';
  const adminPhone=(req.get('x-admin-phone')||'').replace(/\\D/g,'');
  const allowed=(process.env.ADMIN_NUMBERS||'').split(',').map(x=>x.replace(/\\D/g,'')).filter(Boolean);
  if(!expected || token.length!==expected.length || !timingSafeEqual(Buffer.from(token),Buffer.from(expected)) || !allowed.includes(adminPhone)) return res.status(401).json({error:'Unauthorized. Use the dashboard token and a registered admin phone number.'});
  req.adminPhone=adminPhone;
  next();
}
app.get('/admin',admin,async(_req,res)=>res.type('html').send(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>ICEBACK AI Admin</title><style>body{font:16px system-ui;background:#08111f;color:#eff6ff;margin:30px}main{max-width:900px;margin:auto}section{background:#132239;padding:20px;border-radius:16px;margin:15px 0}button,input{padding:12px;margin:5px;border-radius:8px}button{background:#4eddf5;border:0;font-weight:bold}pre{white-space:pre-wrap}</style></head><body><main><h1>ICEBACK AI — Admin</h1><p>Pass your ADMIN_API_TOKEN as a Bearer token in the Authorization header or use the protected API endpoints.</p><section><h2>Plans and pending payments</h2><p>GET /admin/api/overview</p><pre id="data">Load overview using authenticated API client.</pre></section><section><h2>Approve a verified payment</h2><p>POST /admin/api/payments/:id/approve with JSON { "actor": "admin-number" }</p></section></main></body></html>`));
app.get('/admin/api/overview',admin,async(_req,res)=>{
 const [users,subs,pays,plans]=await Promise.all([
  pool.query('SELECT count(*)::int AS total FROM users'),
  pool.query("SELECT count(*)::int AS active FROM subscriptions WHERE status='active' AND expires_at>now()"),
  pool.query("SELECT id,wa_id,plan_code,amount_cents,currency,provider_reference,status,created_at FROM payments WHERE status='pending' ORDER BY created_at DESC LIMIT 100"),
  pool.query('SELECT * FROM plans ORDER BY price_cents')
 ]);
 res.json({users:users.rows[0].total,activeSubscriptions:subs.rows[0].active,pendingPayments:pays.rows,plans:plans.rows});
});
app.post('/admin/api/payments/:id/approve',admin,express.json(),async(req,res)=>{
 try{const result=await activateSubscription(pool,{paymentId:Number(req.params.id),waId:req.body.waId,planCode:req.body.planCode,actor:req.adminPhone});res.json({ok:true,...result});}
 catch(e){res.status(400).json({error:e.message});}
});
app.post('/admin/api/payments/:id/reject',admin,async(req,res)=>{
 const r=await pool.query("UPDATE payments SET status='rejected',billed_by='admin' WHERE id=$1 AND status='pending' RETURNING id",[req.params.id]);
 if(!r.rowCount)return res.status(404).json({error:'Pending payment not found'});
 res.json({ok:true});
});
const port=Number(process.env.PORT||3000);
const schema=await readFile(schemaPath,'utf8');
await pool.query(schema);
app.listen(port,'0.0.0.0',()=>console.log('ICEBACK AI API listening on '+port));
