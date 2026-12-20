'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const nt = require('../lib/noise-transport');

test('aesgcm encrypt/decrypt round-trips with counter nonce', () => {
  const key = crypto.randomBytes(32);
  const pt = Buffer.from('hello noise');
  const aad = Buffer.from('ad');
  const ct = nt.aesgcmEncrypt(key, 0, pt, aad);
  const back = nt.aesgcmDecrypt(key, 0, ct, aad);
  assert.ok(back.equals(pt));
  assert.strictEqual(ct.length, pt.length + 16);
});

test('aesgcm fails on wrong counter (nonce bound to counter)', () => {
  const key = crypto.randomBytes(32);
  const ct = nt.aesgcmEncrypt(key, 1, Buffer.from('x'), null);
  assert.throws(() => nt.aesgcmDecrypt(key, 2, ct, null));
});

test('hkdf is deterministic and correct length', () => {
  const a = nt.hkdf(Buffer.alloc(32), Buffer.from('ikm'), 64);
  const b = nt.hkdf(Buffer.alloc(32), Buffer.from('ikm'), 64);
  assert.ok(a.equals(b));
  assert.strictEqual(a.length, 64);
});

test('NoiseState hash chain is deterministic for the same transcript', () => {
  const run = () => {
    const s = new nt.NoiseState(nt.WA_PROLOGUE);
    s.hash(Buffer.from('aaaa'));
    s.mixKey(Buffer.alloc(32, 7));
    return s.h;
  };
  assert.ok(run().equals(run()));
});

test('NoiseState split derives two 32-byte keys', () => {
  const s = new nt.NoiseState(nt.WA_PROLOGUE);
  s.mixKey(Buffer.alloc(32, 1));
  const { writeKey, readKey } = s.split();
  assert.strictEqual(writeKey.length, 32);
  assert.strictEqual(readKey.length, 32);
  assert.ok(!writeKey.equals(readKey));
});

test('WA prologue is the WhatsApp web header', () => {
  assert.deepStrictEqual([...nt.WA_PROLOGUE], [0x57, 0x41, 0x06, 0x03]);
});
