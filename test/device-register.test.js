'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const device = require('../lib/device');
const { registerFields } = require('../lib/messenger/fb-register');
const cookies = require('../lib/messenger/cookies');

test('createDevice produces correctly shaped Signal keys', () => {
  const d = device.createDevice();
  assert.strictEqual(d.identityKeyPair.public.length, 33);
  assert.strictEqual(d.identityKeyPair.public[0], 0x05);
  assert.strictEqual(d.identityKeyPair.private.length, 32);
  assert.strictEqual(d.signedPreKey.public.length, 33);
  assert.strictEqual(d.signedPreKey.signature.length, 64);
  assert.ok(d.registrationId > 0 && d.registrationId < 0x4001);
  assert.match(d.facebookUUID, /^[0-9a-f-]{36}$/);
});

test('device JSON round-trips', () => {
  const d = device.createDevice();
  const restored = device.fromJSON(device.toJSON(d));
  assert.ok(restored.identityKeyPair.public.equals(d.identityKeyPair.public));
  assert.strictEqual(restored.registrationId, d.registrationId);
  assert.strictEqual(restored.facebookUUID, d.facebookUUID);
});

test('registerFields produces the exact e_* fields with correct sizes', () => {
  const d = device.createDevice();
  const session = { fbid: 123456789, cat: 'CAT_TOKEN', appId: 772021112871879, product: 'messenger' };
  const f = registerFields(session, d);

  assert.strictEqual(f.fbid, '123456789');
  assert.strictEqual(f.fb_cat, 'CAT_TOKEN');
  assert.strictEqual(f.device_id, d.facebookUUID);
  assert.strictEqual(Buffer.from(f.e_regid, 'base64').length, 4);
  assert.strictEqual(Buffer.from(f.e_keytype, 'base64')[0], 0x05);
  assert.strictEqual(Buffer.from(f.e_ident, 'base64').length, 32);
  assert.strictEqual(Buffer.from(f.e_skey_id, 'base64').length, 3);
  assert.strictEqual(Buffer.from(f.e_skey_val, 'base64').length, 32);
  assert.strictEqual(Buffer.from(f.e_skey_sig, 'base64').length, 64);
});

test('cookies parse and validate', () => {
  const jar = cookies.parse('c_user=100; xs=abc%3A1; datr=zzz');
  assert.strictEqual(jar.c_user, '100');
  assert.strictEqual(cookies.userId(jar), '100');
  assert.ok(cookies.validate(jar));
  assert.throws(() => cookies.validate({ datr: 'x' }));
});
