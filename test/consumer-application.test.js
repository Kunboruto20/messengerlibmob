'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const consumer = require('../lib/proto/consumer-application');

test('text message encodes to the exact nested ConsumerApplication structure', () => {
  // ConsumerApplication.payload(1) > Payload.content(1) > Content.messageText(1)
  //   > MessageText.text(1) = "hi"
  const out = consumer.build.text('hi');
  assert.deepStrictEqual(
    [...out],
    [0x0a, 0x08, 0x0a, 0x06, 0x0a, 0x04, 0x0a, 0x02, 0x68, 0x69]
  );
});

test('MessageText with mentions adds repeated field 2', () => {
  const out = consumer.encodeMessageText('x', ['1@s.whatsapp.net']);
  // field 1 (text) then field 2 (mentionedJID)
  assert.strictEqual(out[0], 0x0a);
  assert.ok([...out].includes(0x12));
});

test('image message uses Content field 2', () => {
  const sub = Buffer.from([0x01, 0x02, 0x03]);
  const out = consumer.build.image(sub, 'cap');
  // outer payload wrapper, then Content.imageMessage(2) => tag 0x12 appears
  assert.ok([...out].includes(0x12));
});

test('reaction message uses Content field 16', () => {
  const out = consumer.build.reaction({ text: '👍', senderTimestampMS: 1 });
  // Content.reactionMessage = field 16 => tag (16<<3)|2 = 0x82 0x01
  assert.ok([...out].includes(0x82));
});

test('video message uses Content field 9', () => {
  const out = consumer.build.video(Buffer.from([1]), null);
  // Content.videoMessage = field 9 => tag (9<<3)|2 = 0x4a
  assert.ok([...out].includes(0x4a));
});
