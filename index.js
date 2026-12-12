import 'dotenv/config';
import { createServer } from 'node:http';
import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { PREFIX, getCommand, getGroupSettings, isOwnerMessage } from './commands.js';


const healthServer = createServer((req, res) => {
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'AMANDA-BETA', status: 'running' }));
    return;
  }
  res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, error: 'not_found' }));
});
healthServer.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('AMANDA-BETA health endpoint ready.');
});

const logger = pino({ level: process.env.LOG_LEVEL || 'silent' });
const authDir = process.env.AUTH_DIR || './auth';
const pairingNumber = (process.env.PAIRING_NUMBER || '').replace(/\D/g, '');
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
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && !pairingNumber) {
      console.log('\nScan QR: WhatsApp → Linked devices → Link a device\n');
      qrcode.generate(qr, { small: true });
    }
    if (pairingNumber && !state.creds.registered && !pairingRequested && connection !== 'close') {
      pairingRequested = true;
      try {
        const code = await sock.requestPairingCode(pairingNumber);
        console.log('WhatsApp pairing code: ' + code);
        console.log('Enter it on your phone: Linked devices → Link with phone number instead.');
      } catch (error) {
        pairingRequested = false;
        console.error('Pairing code request failed:', error.message);
      }
    }
    if (connection === 'open') {
      reconnecting = false;
      console.log('✅ ICEBACK WHATSAPP AI connected.');
    }
    if (connection === 'close' && !stopping) {
      const code = lastDisconnect?.error?.output?.statusCode;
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

      if (!body.startsWith(PREFIX)) continue;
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
