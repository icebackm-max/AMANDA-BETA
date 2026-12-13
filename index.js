import 'dotenv/config';
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import makeWASocket, { DisconnectReason, useMultiFileAuthState, downloadMediaMessage } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { PREFIX, getCommand, getGroupSettings, isOwnerMessage } from './commands.js';
import { answerWithAI } from './amanda-ai.js';


let activeSocket = null;
let connectionState = 'starting';
let lastPairingCode = '';
let lastQr = '';
let lastError = '';
let connectedUser = '';
let pairingBusy = false;
const dashboardToken = process.env.DASHBOARD_TOKEN || '';
const safeEqual = (a, b) => {
  const aa = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return aa.length === bb.length && timingSafeEqual(aa, bb);
};
const dashboard = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#080d18"><title>AMANDA • ICEBACK MASTER TECH</title>
<style>
:root{color-scheme:dark;--bg:#080d18;--panel:#101a2b;--line:#26364e;--cyan:#66e3ff;--muted:#9aabc1;--green:#4ade80}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 15% 0%,#16324a 0,transparent 42%),var(--bg);color:#f4f8ff;font:15px Inter,system-ui,Segoe UI,sans-serif;min-height:100vh}
.wrap{max-width:960px;margin:auto;padding:28px 18px 60px}.top{display:flex;align-items:center;gap:14px;margin:10px 0 26px}.logo{width:54px;height:54px;border-radius:17px;background:linear-gradient(135deg,#65e5ff,#4777ff);display:grid;place-items:center;color:#07111f;font-weight:1000;font-size:25px;box-shadow:0 8px 35px #36bce544}
h1{font-size:clamp(23px,5vw,34px);margin:0;letter-spacing:.4px}.sub{color:var(--muted);margin-top:5px}.pill{margin-left:auto;border:1px solid var(--line);border-radius:99px;padding:8px 12px;color:var(--muted);font-size:12px}
.hero{padding:28px;border:1px solid #29415d;border-radius:26px;background:linear-gradient(135deg,#12243aee,#101827ee);box-shadow:0 24px 80px #0005}.eyebrow{color:var(--cyan);font-weight:800;letter-spacing:2px;font-size:11px}.hero h2{font-size:clamp(24px,5vw,39px);margin:12px 0}.hero p{color:var(--muted);max-width:650px;line-height:1.7}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:18px}.card{border:1px solid var(--line);background:#0e1726;border-radius:20px;padding:22px}.card h3{margin:0 0 14px;font-size:17px}.status{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:800}.dot{width:10px;height:10px;border-radius:50%;background:#fbbf24;box-shadow:0 0 14px currentColor}.muted{color:var(--muted);font-size:13px;line-height:1.6}
input,button{width:100%;padding:14px 15px;border-radius:12px;border:1px solid var(--line);background:#080f1c;color:white;font:inherit;margin-top:10px}button{background:linear-gradient(100deg,#5ee7ff,#7390ff);border:0;color:#06111e;font-weight:900;cursor:pointer}button:disabled{opacity:.5;cursor:wait}.code{font-size:26px;letter-spacing:5px;font-weight:900;color:var(--cyan);padding:18px 8px;text-align:center;border:1px dashed #41617f;border-radius:14px;margin-top:12px;min-height:64px}.qr{display:block;width:min(100%,250px);margin:14px auto;background:white;border-radius:14px;padding:10px}.hidden{display:none}.foot{text-align:center;color:#71839b;font-size:12px;margin-top:28px}a{color:var(--cyan)}
</style></head><body><main class="wrap"><header class="top"><div class="logo">A</div><div><h1>AMANDA <span style="color:#66e3ff">AI</span></h1><div class="sub">ICEBACK MASTER TECH • WhatsApp Control Center</div></div><div class="pill">2027 EDITION</div></header>
<section class="hero"><div class="eyebrow">OFFICIAL BOT CONTROL PANEL</div><h2>Connect your WhatsApp.<br><span style="color:#66e3ff">Run it smarter.</span></h2><p>Pair your device, monitor the connection and manage your assistant from one clean dashboard. Keep your dashboard token private.</p><div class="status"><i class="dot" id="dot"></i><span id="state">Checking connection…</span></div><div class="muted" id="detail">Waiting for the WhatsApp worker.</div></section>
<section class="grid"><article class="card"><h3>① Secure dashboard access</h3><div class="muted">Enter the DASHBOARD_TOKEN configured in your Render environment. This protects pairing actions.</div><input id="token" type="password" placeholder="Dashboard access token" autocomplete="off"></article>
<article class="card"><h3>② Link by phone number</h3><div class="muted">Enter your WhatsApp number with country code, digits only. Example: 2637XXXXXXXX.</div><input id="phone" inputmode="numeric" placeholder="2637XXXXXXXX" maxlength="15"><button id="pair" onclick="pair()">Generate pairing code</button><div class="code" id="code">•••• ••••</div><div class="muted" id="pairmsg">On your phone: WhatsApp → Linked devices → Link with phone number instead.</div></article>
<article class="card"><h3>③ Link with QR code</h3><div class="muted">If a QR code is available, scan it from WhatsApp → Linked devices → Link a device.</div><img id="qr" class="qr hidden" alt="WhatsApp linking QR code"><div class="muted" id="qrmsg">QR will appear when WhatsApp requests it.</div></article></section>
<div class="foot">AMANDA AI • Built by ICEBACK MASTER TECH • Keep your pairing code and access token secret.</div></main>
<script>
const $=id=>document.getElementById(id);
async function refresh(){try{const r=await fetch('/api/status',{headers:{'authorization':'Bearer '+$('token').value}});const d=await r.json();$('state').textContent=d.state==='open'?'WhatsApp Connected':d.state==='close'?'Disconnected':'Waiting for WhatsApp';$('dot').style.background=d.state==='open'?'#4ade80':d.state==='close'?'#fb7185':'#fbbf24';$('detail').textContent=d.user?'Linked as '+d.user:(d.error||'Worker is online. Generate a pairing code to link your device.');if(d.qr){$('qr').src=d.qr;$('qr').classList.remove('hidden');$('qrmsg').textContent='Scan this QR from WhatsApp linked devices.';}if(d.code)$('code').textContent=d.code;}catch(e){$('state').textContent='Dashboard connection unavailable';}}
async function pair(){const btn=$('pair');btn.disabled=true;$('pairmsg').textContent='Requesting a secure pairing code…';$('code').textContent='•••• ••••';try{const r=await fetch('/api/pair',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+$('token').value},body:JSON.stringify({phone:$('phone').value})});const d=await r.json();if(!r.ok)throw Error(d.error||'Pairing request failed');$('code').textContent=d.code;$('pairmsg').textContent='Enter this code on your phone under Linked devices → Link with phone number instead.';}catch(e){$('pairmsg').textContent=e.message;}finally{btn.disabled=false;refresh();}}
refresh();setInterval(refresh,4000);
</script></body></html>`;
const healthServer = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const send = (status, data, type='application/json; charset=utf-8') => { res.writeHead(status, {'content-type':type,'cache-control':'no-store'}); res.end(type.startsWith('text/html') ? data : JSON.stringify(data)); };
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/dashboard')) return send(200, dashboard, 'text/html; charset=utf-8');
  if (req.method === 'GET' && url.pathname === '/health') return send(200,{ok:true,service:'AMANDA-BETA',status:'running'});
  if (req.method === 'GET' && url.pathname === '/api/status') {
    const authorized = dashboardToken && safeEqual((req.headers.authorization || '').replace(/^Bearer\\s+/i,''), dashboardToken);
    return send(200,{ok:true,state:connectionState,user:connectedUser,code:authorized?lastPairingCode:'',qr:authorized?lastQr:'',error:lastError});
  }
  if (req.method === 'POST' && url.pathname === '/api/pair') {
    if (!dashboardToken || !safeEqual((req.headers.authorization || '').replace(/^Bearer\s+/i,''), dashboardToken)) return send(401,{error:'Dashboard token is missing or incorrect.'});
    let raw=''; for await (const chunk of req) { raw+=chunk; if(raw.length>2048) return send(413,{error:'Request too large.'}); }
    let phone=''; try { phone=String(JSON.parse(raw).phone||'').replace(/\D/g,''); } catch { return send(400,{error:'Invalid request.'}); }
    if(!/^\d{8,15}$/.test(phone)) return send(400,{error:'Enter a valid international phone number using digits only.'});
    if(!activeSocket || connectionState==='close') return send(503,{error:'WhatsApp is not ready yet. Wait for the worker to connect.'});
    if(activeSocket.user) return send(409,{error:'WhatsApp is already linked. Disconnect the session before pairing another number.'});
    if(pairingBusy) return send(429,{error:'A pairing request is already in progress.'});
    pairingBusy=true;
    try { const code=await activeSocket.requestPairingCode(phone); lastPairingCode=code; return send(200,{ok:true,code}); }
    catch(e) { lastError=e.message; return send(502,{error:'WhatsApp could not create a pairing code. Check the number and try again.'}); }
    finally { pairingBusy=false; }
  }
  return send(404,{error:'Not found'});
});
healthServer.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('AMANDA dashboard ready on port ' + (process.env.PORT || 3000)));

const logger = pino({ level: process.env.LOG_LEVEL || 'silent' });
const authDir = process.env.AUTH_DIR || './auth';
const pairingNumber = ''; // Pairing is started from the secured dashboard.
let retryTimer;
let stopping = false;
let pairingRequested = false;
let reconnecting = false;

function messageText(message = {}) {
  const m = message.ephemeralMessage?.message || message.viewOnceMessage?.message || message.viewOnceMessageV2?.message || message;
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || m.documentMessage?.caption || m.buttonsResponseMessage?.selectedButtonId || m.listResponseMessage?.singleSelectReply?.selectedRowId || '';
}
function isLink(text) { return /(?:https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/)/i.test(text); }

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const sock = makeWASocket({
    auth: state, logger, printQRInTerminal: false,
    browser: ['ICEBACK WHATSAPP AI', 'Chrome', '2.0.0'],
    markOnlineOnConnect: false, syncFullHistory: false,
    generateHighQualityLinkPreview: false
  });
  activeSocket = sock;
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (connection) connectionState = connection;
    if (qr) { try { lastQr = await QRCode.toDataURL(qr); } catch {} }
    if (connection === 'open') { lastQr = ''; lastPairingCode = ''; lastError = ''; connectedUser = sock.user?.id?.split(':')[0] || ''; }
    if (qr && !pairingNumber) {
      console.log('\nScan QR: WhatsApp → Linked devices → Link a device\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      reconnecting = false;
      console.log('✅ ICEBACK WHATSAPP AI connected.');
    }
    if (connection === 'close' && !stopping) {
      connectedUser = '';
      const code = lastDisconnect?.error?.output?.statusCode;
      lastError = lastDisconnect?.error?.message || 'WhatsApp connection closed';
      if (code === DisconnectReason.loggedOut) {
        console.error('WhatsApp session logged out. Remove the saved auth folder only if you intend to pair again.');
        return;
      }
      if (reconnecting) return;
      reconnecting = true;
      pairingRequested = false;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        reconnecting = false;
        start().catch(err => console.error('Reconnect failed:', err));
      }, 4000);
    }
  });

  sock.ev.on('group-participants.update', async update => {
    try {
      const settings = getGroupSettings(update.id);
      if (!settings.welcome || update.action !== 'add') return;
      const metadata = await sock.groupMetadata(update.id);
      for (const participant of update.participants) {
        await sock.sendMessage(update.id, {
          text: '👋 Welcome @' + participant.split('@')[0] + '!\nYou are now part of *' + metadata.subject + '*.',
          mentions: [participant]
        });
      }
    } catch (error) { console.error('Welcome handler failed:', error.message); }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const chat = msg.key.remoteJid;
      if (!chat || chat === 'status@broadcast' || chat.endsWith('@newsletter')) continue;
      const body = messageText(msg.message).trim();
      const isGroup = chat.endsWith('@g.us');

      if (isGroup && body && isLink(body) && getGroupSettings(chat).antilink && !isOwnerMessage(msg)) {
        try {
          const metadata = await sock.groupMetadata(chat);
          const sender = msg.key.participant;
          const member = metadata.participants.find(p => p.id === sender);
          const botNumber = sock.user?.id?.split(':')[0];
          const bot = metadata.participants.find(p => p.id.split(':')[0] === botNumber);
          if (!member?.admin && bot?.admin) {
            await sock.sendMessage(chat, { delete: msg.key });
            await sock.sendMessage(chat, { text: '🛡️ Link removed by ICEBACK anti-link protection.' });
            continue;
          }
        } catch (error) { console.error('Anti-link handler failed:', error.message); }
      }

      if (!body.startsWith(PREFIX)) {
        // Public AMANDA CARE auto-replies are enabled for direct chats only.
        // Groups stay command-only to avoid unsolicited AI messages.
        const rootMessage = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message;
        const imageMessage = rootMessage?.imageMessage;
        if (!isGroup && process.env.AI_AUTO_REPLY !== 'false' && (body || imageMessage)) {
          try {
            let imageBuffer = null;
            if (imageMessage) {
              imageBuffer = await downloadMediaMessage(msg, 'buffer', {}, {
                logger,
                reuploadRequest: sock.updateMediaMessage
              });
            }
            const answer = await answerWithAI({
              text: body,
              imageBuffer,
              mimeType: imageMessage?.mimetype || 'image/jpeg'
            });
            await sock.sendMessage(chat, { text: answer.slice(0, 4000) }, { quoted: msg });
          } catch (error) {
            console.error('AMANDA CARE auto-reply failed:', error.message);
            await sock.sendMessage(chat, {
              text: 'I am having trouble answering right now. Please try again shortly.'
            }, { quoted: msg });
          }
        }
        continue;
      }
      const [rawName, ...args] = body.slice(PREFIX.length).trim().split(/\s+/);
      if (!rawName) continue;
      const command = getCommand(rawName);
      const reply = value => sock.sendMessage(chat, { text: String(value) }, { quoted: msg });
      if (!command) { await reply('Unknown command. Send ' + PREFIX + 'menu.'); continue; }
      try {
        await command.run({ sock, msg, chat, args, text: args.join(' '), reply, started: Date.now(), isGroup });
      } catch (error) {
        console.error('Command ' + rawName + ' failed:', error);
        await reply('⚠️ Command failed. Please try again later.');
      }
    }
  });
}

process.on('unhandledRejection', error => console.error('Unhandled rejection:', error));
process.on('uncaughtException', error => { console.error('Uncaught exception:', error); });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
  stopping = true;
  clearTimeout(retryTimer);
  process.exit(0);
});
start().catch(error => { console.error('Startup failed:', error); process.exit(1); });
