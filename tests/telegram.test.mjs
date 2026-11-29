import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Telegram: what gets sent, which incoming messages can link a chat, and that
 * an Auto-sell report never claims more than happened.
 *
 * Unlike the other suites these import the source files, which needs a Node
 * that strips TypeScript types; older ones skip.
 */
const skip = process.features.typescript ? false : 'needs Node with TypeScript type stripping';
const protocol = skip ? null : await import('../src/lib/telegram/protocol.ts');
const report = skip ? null : await import('../src/lib/autotrade/report.ts');

const CODE = 'abcdefghijklmnopqrstuvwx';
const update = (text, chat = {}) => ({
  update_id: 1,
  message: { text, chat: { id: 42, type: 'private', ...chat } },
});

test('a private /start with a code links that chat', { skip }, () => {
  assert.deepEqual(protocol.parseStart(update(`/start ${CODE}`, { username: 'sam' })), {
    code: CODE,
    chatId: '42',
    chatName: '@sam',
  });
});

test('groups, bare /start and other text link nothing', { skip }, () => {
  assert.equal(protocol.parseStart(update(`/start ${CODE}`, { type: 'group' })), null);
  assert.equal(protocol.parseStart(update('/start')), null);
  assert.equal(protocol.parseStart(update('/start short')), null);
  assert.equal(protocol.parseStart(update(CODE)), null);
  assert.equal(protocol.parseStart({ update_id: 2 }), null);
});

test('only an absolute web link is appended', { skip }, () => {
  const base = { title: 'T', body: 'B' };
  assert.equal(protocol.formatMessage({ ...base, link: 'https://x.test/a' }), 'T\nB\n\nhttps://x.test/a');
  assert.equal(protocol.formatMessage({ ...base, link: '/app#pro' }), 'T\nB');
  assert.equal(protocol.formatMessage({ ...base, link: 'javascript:alert(1)' }), 'T\nB');
});

test('a long message is cut to the limit and keeps its link', { skip }, () => {
  const text = protocol.formatMessage({ title: 'T', body: 'x'.repeat(5000), link: 'https://x.test' });
  assert.equal(text.length, protocol.MAX_MESSAGE_LENGTH);
  assert.ok(text.endsWith('…\n\nhttps://x.test'));
});

test('only a posted ad is reported as live', { skip }, () => {
  const run = { amountSol: '1', fiat: 'UAH', triggerPrice: '42', usdtReceived: '100', lastError: null };
  assert.match(report.runReport({ ...run, state: 'AD_POSTED' }).title, /live/);
  assert.match(report.runReport({ ...run, state: 'CONVERT_FAILED' }).title, /failed/);
  for (const state of ['CONVERT_QUOTED', 'CONVERTED', 'AD_REQUESTED', 'AD_FAILED']) {
    assert.match(report.runReport({ ...run, state }).title, /attention/, state);
  }
});
