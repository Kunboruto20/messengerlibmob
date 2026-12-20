'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const media = require('../lib/proto/media');
const consumer = require('../lib/proto/consumer-application');

test('subProtocol encodes payload (field 1) and version (field 2)', () => {
  const out = media.subProtocol(Buffer.from([1, 2, 3]), 1);
  // field 1 bytes => 0x0a, len 3; field 2 varint => 0x10, val 1
  assert.strictEqual(out[0], 0x0a);
  assert.strictEqual(out[1], 0x03);
  assert.ok([...out].includes(0x10));
});

test('messageKey encodes remoteJID, fromMe, ID', () => {
  const out = media.messageKey({ remoteJID: '1@msgr', fromMe: true, id: 'ABC' });
  assert.strictEqual(out[0], 0x0a); // remoteJID field 1
  assert.ok([...out].includes(0x10)); // fromMe field 2
  assert.ok([...out].includes(0x1a)); // ID field 3
});

test('mediaSubProtocol wraps an uploaded descriptor', () => {
  const sub = media.mediaSubProtocol({
    directPath: '/v/t/x',
    mediaKey: Buffer.alloc(32, 9),
    fileSHA256: Buffer.alloc(32, 1),
    fileEncSHA256: Buffer.alloc(32, 2),
  });
  assert.ok(Buffer.isBuffer(sub) && sub.length > 0);
});

test('image message carries the media subProtocol + caption', () => {
  const sub = media.mediaSubProtocol({ directPath: '/p', mediaKey: Buffer.alloc(32, 3) });
  const msg = consumer.build.image(sub, 'look');
  // ConsumerApplication wrapper present, Content.imageMessage (field 2) tag 0x12
  assert.ok([...msg].includes(0x12));
});

test('reaction with a real MessageKey encodes', () => {
  const key = media.messageKey({ remoteJID: '1@msgr', fromMe: false, id: 'MID' });
  const out = consumer.build.reaction({ key, text: '❤️', senderTimestampMS: 1700000000000 });
  // Content.reactionMessage field 16 => tag 0x82 0x01
  assert.ok([...out].includes(0x82));
});
