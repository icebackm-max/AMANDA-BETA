import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

export const PREFIX = process.env.PREFIX || '!';
export const OWNER_NAME = process.env.OWNER_NAME || 'ICEBACK MASTER TECH';
export const OWNER_NUMBER = (process.env.OWNER_NUMBER || '263788377887').replace(/\\D/g, '');
const registry = new Map();
const definitions = [];
const dataFile = process.env.DATA_FILE || path.join(process.env.AUTH_DIR || './auth', 'iceback-data.json');
let store = { groups: {}, warnings: {} };
try { store = { ...store, ...JSON.parse(fs.readFileSync(dataFile, 'utf8')) }; } catch {}
function persist() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tmp = dataFile + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, dataFile);
}
const add = (names, category, description, usage, run) => {
  const aliases = names.split(/\\s+/);
  const item = { name: aliases[0], aliases, category, description, usage, run };
  definitions.push(item);
  for (const alias of aliases) registry.set(alias.toLowerCase(), item);
};
const pick = values => values[crypto.randomInt(values.length)];
const senderOf = msg => msg.key.participant || msg.key.remoteJid;
const numberOf = jid => String(jid || '').split('@')[0].split(':')[0].replace(/\\D/g, '');
const isOwner = msg => numberOf(senderOf(msg)) === OWNER_NUMBER;
const mentions = msg => msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
const quoted = msg => {
  const c = msg.message?.extendedTextMessage?.contextInfo;
  if (!c?.quotedMessage) return null;
  return { key: { remoteJid: msg.key.remoteJid, id: c.stanzaId, participant: c.participant }, message: c.quotedMessage };
};
const groupKey = chat => chat;
function settings(chat) { return store.groups[groupKey(chat)] ||= { antilink: false, welcome: false, warnings: {} }; }
async function groupMeta(sock, chat) { return sock.groupMetadata(chat); }
async function adminContext(ctx) {
  if (!ctx.isGroup) { await ctx.reply('This command only works in groups.'); return false; }
  const g = await groupMeta(ctx.sock, ctx.chat);
  const actor = g.participants.find(p => p.id === senderOf(ctx.msg) || numberOf(p.id) === numberOf(senderOf(ctx.msg)));
  if (!actor?.admin && !isOwner(ctx.msg)) { await ctx.reply('⛔ Only group admins can use this command.'); return false; }
  const botNo = numberOf(ctx.sock.user?.id);
  const bot = g.participants.find(p => numberOf(p.id) === botNo);
  if (!bot?.admin) { await ctx.reply('⚠️ Make the bot a group admin first.'); return false; }
  return true;
}
function menuText() {
  const groups = new Map();
  for (const c of definitions) { if (!groups.has(c.category)) groups.set(c.category, []); groups.get(c.category).push(c); }
  const lines = ['╭━━〔 ❄️ ICEBACK WHATSAPP AI 〕━━╮','┃ 2027–2028 • PREMIUM EDITION','┃ Owner: ' + OWNER_NAME,'┃ Prefix: ' + PREFIX,'╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯',''];
  for (const [category, items] of groups) {
    lines.push('┏━━〔 ' + category + ' 〕');
    for (const c of items) lines.push('┃ ' + PREFIX + c.name + ' — ' + c.description);
    lines.push('┗━━━━━━━━━━━━━━━━━━━━━━','');
  }
  lines.push('Total commands: ' + definitions.length, 'Support: https://wa.me/' + OWNER_NUMBER, 'ICEBACK MASTER TECH © 2027');
  return lines.join('\\n');
}
const textReply = (ctx, value) => ctx.reply(value);
function targetFrom(ctx) { return mentions(ctx.msg).length ? mentions(ctx.msg) : quoted(ctx.msg)?.key?.participant ? [quoted(ctx.msg).key.participant] : []; }
function mediaSource(ctx) { return quoted(ctx.msg) || ctx.msg; }
async function getMedia(ctx) {
  const source = mediaSource(ctx);
  if (!source.message) throw new Error('Reply to an image or video first.');
  return downloadMediaMessage(source, 'buffer', {}, { logger: ctx.sock.logger, reuploadRequest: ctx.sock.updateMediaMessage });
}
add('menu help commands', 'MENU', 'Show all commands', '!menu', async ctx => textReply(ctx, menuText()));
add('ping', 'GENERAL', 'Check bot response', '!ping', async ctx => textReply(ctx, '🏓 Pong • ' + (Date.now() - ctx.started) + ' ms'));
add('alive', 'GENERAL', 'Check connection status', '!alive', async ctx => textReply(ctx, '✅ ICEBACK is online. WhatsApp connected.'));
add('about', 'GENERAL', 'About this bot', '!about', async ctx => textReply(ctx, '❄️ ICEBACK WHATSAPP AI\\nA modular assistant for AMANDA-BETA.\\nOwner: ' + OWNER_NAME));
add('owner', 'GENERAL', 'Show owner contact', '!owner', async ctx => textReply(ctx, '👑 ' + OWNER_NAME + '\\n☎️ https://wa.me/' + OWNER_NUMBER));
add('uptime', 'GENERAL', 'Show running time', '!uptime', async ctx => { const s=Math.floor(process.uptime()); await textReply(ctx, '⏱️ ' + Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m '+s%60+'s'); });
add('time date', 'GENERAL', 'Show current date and time', '!time', async ctx => textReply(ctx, '🕒 ' + new Date().toLocaleString()));
add('status', 'GENERAL', 'Show bot system status', '!status', async ctx => textReply(ctx, '🟢 Online\\nNode: ' + process.version + '\\nMemory: ' + Math.round(process.memoryUsage().rss/1024/1024) + ' MB'));
add('joke', 'FUN', 'Get a joke', '!joke', async ctx => textReply(ctx, pick(['Why do programmers prefer dark mode? Because light attracts bugs.','There are 10 types of people: binary people and the rest.','A SQL query walks into a bar and asks: can I join you?'])));
add('quote', 'FUN', 'Get motivation', '!quote', async ctx => textReply(ctx, pick(['Great things are done by a series of small things brought together. — Van Gogh','It always seems impossible until it is done. — Nelson Mandela','The secret of getting ahead is getting started. — Mark Twain'])));
add('dice', 'FUN', 'Roll a dice', '!dice', async ctx => textReply(ctx, '🎲 ' + crypto.randomInt(1,7)));
add('flip coin', 'FUN', 'Flip a coin', '!flip', async ctx => textReply(ctx, crypto.randomInt(2) ? '🪙 Heads' : '🪙 Tails'));
add('8ball', 'FUN', 'Ask the magic 8-ball', '!8ball will I win?', async ctx => textReply(ctx, ctx.text ? pick(['It is certain.','Ask again later.','Without a doubt.','Very doubtful.','Signs point to yes.','Cannot predict now.']) : 'Ask a question first.'));
add('ai ask', 'AI', 'Ask AMANDA AI', '!ai explain JavaScript', async ctx => {
  if (!ctx.text) return textReply(ctx, 'Usage: ' + PREFIX + 'ai your question');
  if (!process.env.AI_API_KEY || !process.env.AI_MODEL) return textReply(ctx, 'AMANDA AI is not configured. Add AI_API_KEY and AI_MODEL in Render Environment.');
  const base=(process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\\/+$/,'');
  const response=await fetch(base+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.AI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(45000),body:JSON.stringify({model:process.env.AI_MODEL,messages:[{role:'system',content:'You are AMANDA, a helpful and concise WhatsApp assistant. Respect privacy and be honest about uncertainty.'},{role:'user',content:ctx.text.slice(0,6000)}],temperature:0.7})});
  if(!response.ok) throw new Error('AI provider HTTP '+response.status);
  const data=await response.json(); const answer=data.choices?.[0]?.message?.content;
  await textReply(ctx, typeof answer==='string'&&answer.trim()?answer.trim().slice(0,4000):'AI returned an empty response.');
});
add('song play music', 'MUSIC', 'Search songs on licensed platforms', '!song artist - title', async ctx => {
  if(!ctx.text) return textReply(ctx,'Usage: '+PREFIX+'song artist - title');
  const q=encodeURIComponent(ctx.text);
  await textReply(ctx,'🎵 '+ctx.text+'\\nYouTube: https://www.youtube.com/results?search_query='+q+'\\nSpotify: https://open.spotify.com/search/'+q+'\\nUse official offline/download options for tracks you are licensed to download.');
});
add('lyrics', 'MUSIC', 'Search for song lyrics', '!lyrics artist title', async ctx => { if(!ctx.text)return textReply(ctx,'Usage: '+PREFIX+'lyrics artist title'); await textReply(ctx,'Find licensed lyrics for '+ctx.text+': https://www.google.com/search?q='+encodeURIComponent(ctx.text+' lyrics')); });
add('weather', 'TOOLS', 'Get weather for a location', '!weather Harare', async ctx => {
  if(!ctx.text)return textReply(ctx,'Usage: '+PREFIX+'weather Harare');
  const r=await fetch('https://wttr.in/'+encodeURIComponent(ctx.text)+'?format=j1',{signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw new Error('Weather service unavailable');
  const d=await r.json(), c=d.current_condition?.[0];
  if(!c)return textReply(ctx,'No weather data found.');
  await textReply(ctx,'🌤️ '+ctx.text+'\\n'+c.weatherDesc?.[0]?.value+'\\nTemperature: '+c.temp_C+'°C (feels '+c.FeelsLikeC+'°C)\\nHumidity: '+c.humidity+'%\\nWind: '+c.windspeedKmph+' km/h');
});
add('define', 'TOOLS', 'Look up a word', '!define serendipity', async ctx => {
  if(!ctx.text)return textReply(ctx,'Usage: '+PREFIX+'define word');
  const r=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(ctx.text),{signal:AbortSignal.timeout(12000)});
  if(!r.ok)return textReply(ctx,'No definition found for '+ctx.text);
  const d=await r.json(); const meaning=d[0]?.meanings?.[0]; const def=meaning?.definitions?.[0]?.definition;
  await textReply(ctx,'📖 '+d[0]?.word+' ('+meaning?.partOfSpeech+')\\n'+(def||'No definition available.'));
});
add('uuid', 'TOOLS', 'Generate a UUID', '!uuid', async ctx => textReply(ctx,crypto.randomUUID()));
add('random', 'TOOLS', 'Generate a random number', '!random 1 100', async ctx => { const min=Number(ctx.args[0]??1),max=Number(ctx.args[1]??100); if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||max<min||max-min>1e9)return textReply(ctx,'Usage: !random 1 100'); await textReply(ctx,String(crypto.randomInt(min,max+1))); });
add('calc calculate', 'TOOLS', 'Basic arithmetic calculator', '!calc (12+4)*3', async ctx => {
  const expr=ctx.text.replace(/\\s/g,'');
  if(!expr||expr.length>80||!/^[0-9+*/().% -]+$/.test(expr))return textReply(ctx,'Only basic arithmetic is supported. Example: !calc (12+4)*3');
  try { const tokens=expr.match(/(?:\\d+(?:\\.\\d*)?|\\.\\d+)|[()+*/%-]/g)||[]; if(tokens.join('')!==expr)throw Error(); const vals=[]; const ops=[]; const prec={'+':1,'-':1,'*':2,'/':2,'%':2}; const apply=()=>{const op=ops.pop(),b=vals.pop(),a=vals.pop(); if(a===undefined||b===undefined)throw Error(); vals.push(op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:op==='/'?a/b:a%b);}; let expect=true; for(const t of tokens){if(/^\\d/.test(t)||t[0]==='.') {if(!expect)throw Error();vals.push(Number(t));expect=false;} else if(t==='('){ops.push(t);expect=true;} else if(t===')'){while(ops.length&&ops.at(-1)!=='(')apply();if(ops.pop()!=='(')throw Error();expect=false;} else {if(expect&&t==='-'){vals.push(0);} else if(expect)throw Error();while(ops.length&&prec[ops.at(-1)]>=prec[t])apply();ops.push(t);expect=true;}} while(ops.length){if(ops.at(-1)==='(')throw Error();apply();} if(expect||vals.length!==1||!Number.isFinite(vals[0]))throw Error(); await textReply(ctx,'🧮 '+vals[0]); } catch { await textReply(ctx,'Invalid calculation. Example: !calc (12+4)*3'); }
});
add('upper', 'TEXT', 'Uppercase text', '!upper hello', async ctx => textReply(ctx,ctx.text?ctx.text.toUpperCase():'Add text.'));
add('lower', 'TEXT', 'Lowercase text', '!lower HELLO', async ctx => textReply(ctx,ctx.text?ctx.text.toLowerCase():'Add text.'));
add('reverse', 'TEXT', 'Reverse text', '!reverse hello', async ctx => textReply(ctx,[...ctx.text].reverse().join('')));
add('wordcount', 'TEXT', 'Count words and characters', '!wordcount hello world', async ctx => textReply(ctx,'Words: '+(ctx.text.trim()?ctx.text.trim().split(/\\s+/).length:0)+'\\nCharacters: '+ctx.text.length));
add('fancy', 'TEXT', 'Decorate text', '!fancy hello', async ctx => textReply(ctx,ctx.text? '『 '+ctx.text+' 』\\n꧁ '+ctx.text+' ꧂\\n✦ '+ctx.text+' ✦':'Add text.'));
add('groupinfo', 'GROUP', 'Show group details', '!groupinfo', async ctx => { if(!ctx.isGroup)return textReply(ctx,'Group only.'); const g=await groupMeta(ctx.sock,ctx.chat); await textReply(ctx,'👥 '+g.subject+'\\nMembers: '+g.participants.length+'\\nDescription: '+(g.desc||'Not set')); });
add('admins', 'GROUP', 'List group admins', '!admins', async ctx => { if(!ctx.isGroup)return textReply(ctx,'Group only.'); const g=await groupMeta(ctx.sock,ctx.chat),a=g.participants.filter(p=>p.admin); await ctx.sock.sendMessage(ctx.chat,{text:'👑 GROUP ADMINS\\n'+a.map(p=>'• @'+p.id.split('@')[0]).join('\\n'),mentions:a.map(p=>p.id)}); });
add('tagall', 'GROUP', 'Mention all group members (admin)', '!tagall announcement', async ctx => { if(!(await adminContext(ctx)))return; const g=await groupMeta(ctx.sock,ctx.chat),ids=g.participants.map(p=>p.id); await ctx.sock.sendMessage(ctx.chat,{text:(ctx.text||'📢 Attention everyone')+'\\n\\n'+ids.map(id=>'• @'+id.split('@')[0]).join('\\n'),mentions:ids}); });
for(const [name,action] of [['kick','remove'],['promote','promote'],['demote','demote']]) add(name,'GROUP',action+' a mentioned/replied member (admin)',PREFIX+name+' @member',async ctx=>{if(!(await adminContext(ctx)))return;const targets=targetFrom(ctx);if(!targets.length)return textReply(ctx,'Mention or reply to a member.');await ctx.sock.groupParticipantsUpdate(ctx.chat,targets,action);await textReply(ctx,'✅ '+action+' action completed.');});
add('antilink', 'GROUP', 'Toggle group link protection (admin)', '!antilink on/off', async ctx => { if(!(await adminContext(ctx)))return; const v=ctx.args[0]?.toLowerCase(); if(!['on','off'].includes(v))return textReply(ctx,'Usage: !antilink on/off'); settings(ctx.chat).antilink=v==='on';persist();await textReply(ctx,'🛡️ Anti-link '+v+'.'); });
add('welcome', 'GROUP', 'Toggle welcome messages (admin)', '!welcome on/off', async ctx => { if(!(await adminContext(ctx)))return; const v=ctx.args[0]?.toLowerCase();if(!['on','off'].includes(v))return textReply(ctx,'Usage: !welcome on/off');settings(ctx.chat).welcome=v==='on';persist();await textReply(ctx,'👋 Welcome messages '+v+'.'); });
add('close', 'GROUP', 'Only admins can send messages (admin)', '!close', async ctx => { if(!(await adminContext(ctx)))return;await ctx.sock.groupSettingUpdate(ctx.chat,'announcement');await textReply(ctx,'🔒 Group closed to members.'); });
add('open', 'GROUP', 'Allow all members to send messages (admin)', '!open', async ctx => { if(!(await adminContext(ctx)))return;await ctx.sock.groupSettingUpdate(ctx.chat,'not_announcement');await textReply(ctx,'🔓 Group opened.'); });
add('setname', 'GROUP', 'Change group name (admin)', '!setname New name', async ctx => {if(!(await adminContext(ctx)))return;if(!ctx.text)return textReply(ctx,'Provide a group name.');await ctx.sock.groupUpdateSubject(ctx.chat,ctx.text.slice(0,100));await textReply(ctx,'✅ Group name updated.');});
add('setdesc', 'GROUP', 'Change group description (admin)', '!setdesc Description', async ctx => {if(!(await adminContext(ctx)))return;if(!ctx.text)return textReply(ctx,'Provide a description.');await ctx.sock.groupUpdateDescription(ctx.chat,ctx.text.slice(0,500));await textReply(ctx,'✅ Group description updated.');});
add('invite', 'GROUP', 'Get group invite link', '!invite', async ctx => {if(!ctx.isGroup)return textReply(ctx,'Group only.');if(!(await adminContext(ctx)))return;const code=await ctx.sock.groupInviteCode(ctx.chat);await textReply(ctx,'🔗 https://chat.whatsapp.com/'+code);});
add('revoke', 'GROUP', 'Reset group invite link (admin)', '!revoke', async ctx => {if(!(await adminContext(ctx)))return;await ctx.sock.groupRevokeInvite(ctx.chat);await textReply(ctx,'🔐 Group invite link reset.');});
add('warn', 'GROUP', 'Warn a member (admin)', '!warn @member reason', async ctx => {if(!(await adminContext(ctx)))return;const ids=targetFrom(ctx);if(!ids.length)return textReply(ctx,'Mention or reply to a member.');const s=settings(ctx.chat);const n=(s.warnings[ids[0]]||0)+1;s.warnings[ids[0]]=n;persist();await textReply(ctx,'⚠️ Warning '+n+'/3 for @'+numberOf(ids[0])+(ctx.text?'\\nReason: '+ctx.text.replace(/@\\S+/g,'').trim():''));if(n>=3){await ctx.sock.groupParticipantsUpdate(ctx.chat,ids,'remove');delete s.warnings[ids[0]];persist();await textReply(ctx,'Member removed after 3 warnings.');}});
add('warnings', 'GROUP', 'Show warnings for a member', '!warnings @member', async ctx => {if(!ctx.isGroup)return textReply(ctx,'Group only.');const ids=targetFrom(ctx);if(!ids.length)return textReply(ctx,'Mention or reply to a member.');await textReply(ctx,'⚠️ Warnings: '+(settings(ctx.chat).warnings[ids[0]]||0)+'/3');});
add('resetwarn', 'GROUP', 'Clear member warnings (admin)', '!resetwarn @member', async ctx => {if(!(await adminContext(ctx)))return;const ids=targetFrom(ctx);if(!ids.length)return textReply(ctx,'Mention or reply to a member.');delete settings(ctx.chat).warnings[ids[0]];persist();await textReply(ctx,'✅ Warnings cleared.');});
add('sticker s', 'MEDIA', 'Create a sticker from an image', '!sticker (reply to image)', async ctx => {try{const source=mediaSource(ctx),m=source.message;const image=m.imageMessage;if(!image)return textReply(ctx,'Reply to an image to create a sticker.');const buf=await getMedia(ctx);const webp=await sharp(buf).resize(512,512,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:82}).toBuffer();await ctx.sock.sendMessage(ctx.chat,{sticker:webp},{quoted:ctx.msg});}catch(e){await textReply(ctx,'Sticker creation failed: '+e.message);}});
add('toimage', 'MEDIA', 'Convert a replied sticker to PNG', '!toimage (reply to sticker)', async ctx => {try{const q=quoted(ctx.msg);if(!q?.message?.stickerMessage)return textReply(ctx,'Reply to a sticker.');const b=await getMedia(ctx);const png=await sharp(b).png().toBuffer();await ctx.sock.sendMessage(ctx.chat,{image:png,caption:'Converted by ICEBACK AI'},{quoted:ctx.msg});}catch(e){await textReply(ctx,'Conversion failed: '+e.message);}});
add('delete del', 'MEDIA', 'Delete a bot message or admin-eligible message', '!delete (reply)', async ctx => {const q=quoted(ctx.msg);if(!q)return textReply(ctx,'Reply to a message.');if(ctx.isGroup&&!(await adminContext(ctx)))return;await ctx.sock.sendMessage(ctx.chat,{delete:q.key});});
add('poll', 'GROUP', 'Create a group poll', '!poll Question | option 1 | option 2', async ctx => {if(!ctx.isGroup)return textReply(ctx,'Group only.');const p=ctx.text.split('|').map(x=>x.trim()).filter(Boolean);if(p.length<3)return textReply(ctx,'Usage: !poll Question | option 1 | option 2');await ctx.sock.sendMessage(ctx.chat,{poll:{name:p[0].slice(0,250),values:p.slice(1,12),selectableCount:1}});});
add('react', 'FUN', 'React to a replied message', '!react ❤️ (reply)', async ctx => {const q=quoted(ctx.msg);if(!q)return textReply(ctx,'Reply to a message first.');const emoji=ctx.args[0]||'❤️';await ctx.sock.sendMessage(ctx.chat,{react:{text:emoji,key:q.key}});});
add('read', 'GENERAL', 'Mark chat as read', '!read', async ctx => {await ctx.sock.readMessages([ctx.msg.key]);await textReply(ctx,'✓ Chat marked as read.');});
add('block', 'OWNER', 'Block a user (owner only)', '!block @member', async ctx => {if(!isOwner(ctx.msg))return textReply(ctx,'Owner only.');const ids=targetFrom(ctx);if(!ids.length)return textReply(ctx,'Mention or reply to a user.');await ctx.sock.updateBlockStatus(ids[0],'block');await textReply(ctx,'User blocked.');});
add('unblock', 'OWNER', 'Unblock a user (owner only)', '!unblock @member', async ctx => {if(!isOwner(ctx.msg))return textReply(ctx,'Owner only.');const ids=targetFrom(ctx);if(!ids.length)return textReply(ctx,'Mention or reply to a user.');await ctx.sock.updateBlockStatus(ids[0],'unblock');await textReply(ctx,'User unblocked.');});
add('broadcast', 'OWNER', 'Broadcast to opted-in chats is not enabled', '!broadcast message', async ctx => textReply(ctx,'Broadcast is disabled by default to prevent unsolicited bulk messaging.'));
add('eval', 'OWNER', 'Restricted for security', '!eval', async ctx => textReply(ctx,'⛔ Remote code execution is intentionally disabled for security.'));
add('restart', 'OWNER', 'Restart worker via Render dashboard', '!restart', async ctx => textReply(ctx,isOwner(ctx.msg)?'Use Render → service → Manual Deploy to restart safely.':'Owner only.'));
add('helpme', 'MENU', 'Show command usage', '!helpme command', async ctx => {if(!ctx.text)return textReply(ctx,menuText());const c=registry.get(ctx.text.toLowerCase());await textReply(ctx,c?c.usage+'\\n'+c.description:'Command not found. Use '+PREFIX+'menu');});

export function getCommand(name) { return registry.get(String(name).toLowerCase()); }
export function getCommandList() { return definitions; }
export function getMenuText() { return menuText(); }
export function isOwnerMessage(msg) { return isOwner(msg); }
export function getGroupSettings(chat) { return settings(chat); }
export function shouldBlockLink(chat) { return Boolean(settings(chat).antilink); }
export function persistSettings() { persist(); }
