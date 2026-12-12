import test from 'node:test';
import assert from 'node:assert/strict';
import { getCommand, getCommandList, getMenuText, PREFIX } from '../commands.js';

test('command registry has unique primary names and broad coverage', () => {
  const list = getCommandList();
  assert.ok(list.length >= 45, 'expected at least 45 commands');
  assert.equal(new Set(list.map(c => c.name)).size, list.length);
});
test('core, AI, music, utility, group and media commands exist', () => {
  for (const name of ['menu','ping','ai','song','weather','define','calc','groupinfo','tagall','kick','promote','demote','antilink','welcome','close','open','invite','warn','sticker','toimage','poll','react','block','unblock']) {
    assert.ok(getCommand(name), 'missing ' + name);
  }
});
test('aliases resolve to the same command', () => {
  assert.equal(getCommand('help'), getCommand('menu'));
  assert.equal(getCommand('music'), getCommand('song'));
  assert.equal(getCommand('calculate'), getCommand('calc'));
});
test('menu includes owner and prefix', () => {
  const menu = getMenuText();
  assert.ok(menu.includes(PREFIX + 'menu'));
  assert.ok(menu.includes('ICEBACK MASTER TECH'));
  assert.ok(menu.includes('GROUP'));
});
test('dangerous eval command is disabled, not executable', async () => {
  const cmd = getCommand('eval');
  assert.ok(cmd);
  let reply = '';
  await cmd.run({reply: async value => { reply = value; }, msg: {key:{participant:'263788377887@s.whatsapp.net'}}});
  assert.match(reply, /disabled/i);
});
