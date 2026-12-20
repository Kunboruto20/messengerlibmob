'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { messengerClientPayload, encodeClientPayload } = require('../lib/messenger/client-payload');

test('encodeClientPayload includes product=MESSENGER, device, fbCat', () => {
  const out = encodeClientPayload({ username: 123, device: 7, fbCat: 'CAT', fbUserAgent: 'UA' });
  // username field 1 (varint) => tag 0x08
  assert.strictEqual(out[0], 0x08);
  // product field 20 => tag (20<<3)|0 = 0xa0 0x01, value 1 (MESSENGER)
  const bytes = [...out];
  const idx = bytes.findIndex((b, i) => b === 0xa0 && bytes[i + 1] === 0x01);
  assert.ok(idx >= 0, 'product field present');
  assert.strictEqual(bytes[idx + 2], 0x01, 'product value = MESSENGER');
  // fbCat field 21 => tag (21<<3)|2 = 0xaa 0x01
  assert.ok(bytes.some((b, i) => b === 0xaa && bytes[i + 1] === 0x01), 'fbCat field present');
});

test('messengerClientPayload requires a registered device', () => {
  const session = { fbid: 1, cat: 'c', userAgent: 'ua' };
  assert.throws(() => messengerClientPayload(session, { jid: null }));
  const ok = messengerClientPayload(session, { jid: { user: '1', device: 3, server: 'msgr' } });
  assert.ok(Buffer.isBuffer(ok) && ok.length > 0);
});
