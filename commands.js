import crypto from 'node:crypto';

export const PREFIX = process.env.PREFIX || '!';
export const OWNER_NAME = process.env.OWNER_NAME || 'ICEBACK MASTER TECH';
export const OWNER_NUMBER = (process.env.OWNER_NUMBER || '263788377887').replace(/\\D/g, '');
const commands = new Map();
const definitions = [];
const add = (names, category, description, usage, run) => {
  const aliases = names.split(/\\s+/);
  const item = { name: aliases[0], aliases, category, description, usage, run };
  definitions.push(item);
  for (const alias of aliases) commands.set(alias.toLowerCase(), item);
};
const pick = list => list[crypto.randomInt(list.length)];
const mentioned = msg => msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
const senderOf = msg => msg.key.participant || msg.key.remoteJid;
const isOwner = msg => senderOf(msg).split('@')[0].replace(/\\D/g, '') === OWNER_NUMBER;

async function metadata(sock, chat) { return sock.groupMetadata(chat); }
async function adminContext(ctx) {
  if (!ctx.isGroup) { await ctx.reply('This command only works in groups.'); return false; }
  const g = await metadata(ctx.sock, ctx.chat);
  const sender = senderOf(ctx.msg);
  const actor = g.participants.find(p => p.id === sender);
  if (!actor?.admin && !isOwner(ctx.msg)) {
    await ctx.reply('⛔ Only group admins can use this command.');
    return false;
  }
  const botJid = ctx.sock.user?.id?.split(':')[0] + '@s.whatsapp.net';
  const bot = g.participants.find(p => p.id === botJid || p.id.split(':')[0] === ctx.sock.user?.id?.split(':')[0]);
  if (!bot?.admin) {
    await ctx.reply('⚠️ Please make the bot a group admin first.');
    return false;
  }
  return true;
}
function menuText() {
  const groups = new Map();
  for (const c of definitions) {
    if (!groups.has(c.category)) groups.set(c.category, []);
    groups.get(c.category).push(c);
  }
  const lines = [
    '╭━━〔 ❄️ ICEBACK WHATSAPP AI 〕━━╮',
    '┃ 2027 • PREMIUM AUTOMATION',
    '┃ Owner: ' + OWNER_NAME,
    '┃ Prefix: ' + PREFIX,
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    ''
  ];
  for (const [category, items] of groups) {
    lines.push('┏━━〔 ' + category + ' 〕');
    for (const c of items) lines.push('┃ ' + PREFIX + c.name + ' — ' + c.description);
    lines.push('┗━━━━━━━━━━━━━━━━━━━━');
    lines.push('');
  }
  lines.push('Commands: ' + definitions.length);
  lines.push('Support: wa.me/' + OWNER_NUMBER);
  lines.push('ICEBACK MASTER TECH © 2027');
  return lines.join('\\n');
}

add('menu help commands', 'MENU', 'Show all commands', '!menu', async ({ reply }) => reply(menuText()));
add('ping', 'GENERAL', 'Check response speed', '!ping', async ({ reply, started }) => reply('🏓 Pong • ' + (Date.now() - started) + ' ms'));
add('alive', 'GENERAL', 'Check bot connection', '!alive', async ({ reply, sock }) => reply('✅ ICEBACK is online. ' + (sock.user?.id ? 'WhatsApp connected.' : 'Connecting…')));
add('about', 'GENERAL', 'About this bot', '!about', async ({ reply }) => reply('❄️ ICEBACK WHATSAPP AI\\nA modular WhatsApp assistant by ' + OWNER_NAME + '.'));
add('owner', 'GENERAL', 'Show owner contact', '!owner', async ({ reply }) => reply('👑 ' + OWNER_NAME + '\\n☎️ wa.me/' + OWNER_NUMBER));
add('uptime', 'GENERAL', 'Show running time', '!uptime', async ({ reply }) => {
  const s = Math.floor(process.uptime());
  reply('⏱️ ' + Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm ' + s % 60 + 's');
});
add('time', 'GENERAL', 'Show current time', '!time', async ({ reply }) => reply('🕒 ' + new Date().toLocaleString()));
add('joke', 'FUN', 'Get a programmer joke', '!joke', async ({ reply }) => reply(pick([
  'Why do programmers prefer dark mode? Because light attracts bugs.',
  'There are 10 types of people: those who understand binary and those who do not.',
  'A SQL query walks into a bar and asks: can I join you?'
])));
add('quote', 'FUN', 'Get motivation', '!quote', async ({ reply }) => reply(pick([
  'Great things are done by a series of small things brought together. — Van Gogh',
  'It always seems impossible until it is done. — Nelson Mandela',
  'The secret of getting ahead is getting started. — Mark Twain'
])));
add('dice', 'FUN', 'Roll a dice', '!dice', async ({ reply }) => reply('🎲 ' + crypto.randomInt(1, 7)));
add('flip', 'FUN', 'Flip a coin', '!flip', async ({ reply }) => reply(crypto.randomInt(2) ? '🪙 Heads' : '🪙 Tails'));
add('ai ask', 'AI', 'Ask AMANDA AI (requires AI_API_KEY and AI_MODEL)', '!ai explain JavaScript', async ({ reply, text }) => {
  if (!text) return reply('Usage: ' + PREFIX + 'ai your question');
  if (!process.env.AI_API_KEY || !process.env.AI_MODEL) return reply('AMANDA AI is not configured. Add AI_API_KEY and AI_MODEL to Render environment variables.');
  const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\\/+$/, '');
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.AI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_MODEL, messages: [
      { role: 'system', content: 'You are AMANDA, a helpful, concise WhatsApp assistant. Respect privacy and be honest about uncertainty.' },
      { role: 'user', content: text.slice(0, 6000) }
    ], temperature: 0.7 })
  });
  if (!response.ok) throw new Error('AI provider returned HTTP ' + response.status);
  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content;
  await reply(typeof answer === 'string' && answer.trim() ? answer.trim().slice(0, 4000) : 'The AI service returned an empty response.');
});
add('song play music', 'MUSIC', 'Find songs using legal music services', '!song artist - title', async ({ reply, text }) => {
  if (!text) return reply('Usage: ' + PREFIX + 'song artist - title');
  const q = encodeURIComponent(text);
  await reply('🎵 Music search for: ' + text + '\\nYouTube: https://www.youtube.com/results?search_query=' + q + '\\nSpotify: https://open.spotify.com/search/' + q + '\\nUse the provider’s official download/offline options where licensed. I cannot provide unauthorized copyrighted downloads.');
});
add('groupinfo', 'GROUP', 'Show group details', '!groupinfo', async ({ sock, chat, isGroup, reply }) => {
  if (!isGroup) return reply('This command only works in groups.');
  const g = await metadata(sock, chat);
  await reply('👥 ' + g.subject + '\\nMembers: ' + g.participants.length + '\\nDescription: ' + (g.desc || 'Not set'));
});
add('admins', 'GROUP', 'List group admins', '!admins', async ({ sock, chat, isGroup }) => {
  if (!isGroup) return;
  const g = await metadata(sock, chat);
  const admins = g.participants.filter(p => p.admin);
  await sock.sendMessage(chat, { text: '👑 GROUP ADMINS\\n' + admins.map(p => '• @' + p.id.split('@')[0]).join('\\n'), mentions: admins.map(p => p.id) });
});
add('tagall', 'GROUP', 'Mention all members (admin only)', '!tagall announcement', async ctx => {
  if (!(await adminContext(ctx))) return;
  const g = await metadata(ctx.sock, ctx.chat);
  const ids = g.participants.map(p => p.id);
  await ctx.sock.sendMessage(ctx.chat, { text: (ctx.text || '📢 Attention everyone') + '\\n\\n' + ids.map(id => '• @' + id.split('@')[0]).join('\\n'), mentions: ids });
});
for (const [name, action] of [['kick', 'remove'], ['promote', 'promote'], ['demote', 'demote']]) {
  add(name, 'GROUP', action + ' a mentioned member (admin only)', PREFIX + name + ' @member', async ctx => {
    if (!(await adminContext(ctx))) return;
    const targets = mentioned(ctx.msg);
    if (!targets.length) return ctx.reply('Please mention the member.');
    await ctx.sock.groupParticipantsUpdate(ctx.chat, targets, action);
    await ctx.reply('✅ Group ' + action + ' request completed.');
  });
}
add('sticker', 'MEDIA', 'How to create a sticker', '!sticker (reply to an image)', async ({ reply }) => reply('🖼️ Sticker conversion is planned for the next media module. This command is not enabled yet.'));
add('uuid', 'TOOLS', 'Generate a UUID', '!uuid', async ({ reply }) => reply(crypto.randomUUID()));
add('random', 'TOOLS', 'Generate a random number', '!random 1 100', async ({ reply, args }) => {
  const min = Number(args[0] ?? 1), max = Number(args[1] ?? 100);
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min || max - min > 1000000000) return reply('Usage: !random 1 100');
  await reply(String(crypto.randomInt(min, max + 1)));
});
add('upper', 'TEXT', 'Uppercase text', '!upper hello', async ({ reply, text }) => reply(text ? text.toUpperCase() : 'Add some text.'));
add('lower', 'TEXT', 'Lowercase text', '!lower HELLO', async ({ reply, text }) => reply(text ? text.toLowerCase() : 'Add some text.'));
add('reverse', 'TEXT', 'Reverse text', '!reverse hello', async ({ reply, text }) => reply([...text].reverse().join('')));
add('wordcount', 'TEXT', 'Count words', '!wordcount hello world', async ({ reply, text }) => reply('Words: ' + (text.trim() ? text.trim().split(/\\s+/).length : 0)));

export function getCommand(name) { return commands.get(String(name).toLowerCase()); }
export function getCommandList() { return definitions; }
export function getMenuText() { return menuText(); }
export function isOwnerMessage(msg) { return isOwner(msg); }
