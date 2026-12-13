import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUserContent, extractAssistantText } from '../amanda-ai.js';

test('text-only messages remain plain text', () => {
  assert.equal(buildUserContent('Hello'), 'Hello');
});

test('image messages include a data URL and accompanying text', () => {
  const content = buildUserContent('What is this?', Buffer.from('image-bytes'), 'image/png');
  assert.equal(content[0].text, 'What is this?');
  assert.match(content[1].image_url.url, /^data:image\/png;base64,/);
});

test('unsupported image types are rejected', () => {
  assert.throws(() => buildUserContent('look', Buffer.from('x'), 'image/gif'), /Unsupported image format/);
});

test('assistant text supports string and text-part responses', () => {
  assert.equal(extractAssistantText({ choices: [{ message: { content: ' Hello ' } }] }), 'Hello');
  assert.equal(extractAssistantText({ choices: [{ message: { content: [{ text: 'One' }, { text: 'Two' }] } }] }), 'One\nTwo');
});
