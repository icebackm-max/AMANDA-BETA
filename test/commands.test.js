import test from 'node:test';
import assert from 'node:assert/strict';
import { getCommand, getCommandList, getMenuText, PREFIX } from '../commands.js';

test('command registry contains unique primary names', () => {
  const list = getCommandList();
  assert.ok(list.length >= 20);
  assert.equal(new Set(list.map(c => c.name)).size, list.length);
});
test('important commands are registered', () => {
  for (const name of ['menu', 'ping', 'ai', 'song', 'groupinfo', 'tagall', 'kick', 'promote', 'demote']) {
    assert.ok(getCommand(name), 'missing ' + name);
  }
});
test('aliases resolve to the same command', () => {
  assert.equal(getCommand('help'), getCommand('menu'));
  assert.equal(getCommand('music'), getCommand('song'));
});
test('menu includes owner and prefix', () => {
  const menu = getMenuText();
  assert.ok(menu.includes(PREFIX + 'menu'));
  assert.ok(menu.includes('ICEBACK MASTER TECH'));
});
