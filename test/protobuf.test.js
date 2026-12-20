'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const pb = require('../lib/proto/protobuf');

test('varint encodes small and multi-byte values', () => {
  assert.deepStrictEqual([...pb.varint(0)], [0]);
  assert.deepStrictEqual([...pb.varint(1)], [1]);
  assert.deepStrictEqual([...pb.varint(300)], [0xac, 0x02]);
  assert.deepStrictEqual([...pb.varint(150)], [0x96, 0x01]);
});

test('tag combines field and wire type', () => {
  assert.deepStrictEqual([...pb.tag(1, pb.VARINT)], [0x08]);
  assert.deepStrictEqual([...pb.tag(1, pb.BYTES)], [0x0a]);
  assert.deepStrictEqual([...pb.tag(2, pb.BYTES)], [0x12]);
});

test('stringField encodes tag + length + utf8', () => {
  const out = pb.stringField(1, 'hi');
  assert.deepStrictEqual([...out], [0x0a, 0x02, 0x68, 0x69]);
});

test('varint handles bigint for uint64', () => {
  const big = 1000000000000n;
  const out = pb.varint(big);
  assert.ok(out.length >= 5);
});
