'use strict';

const VARINT = 0;
const BYTES = 2;

function varint(value) {
  const out = [];
  let v = typeof value === 'bigint' ? value : BigInt(value);
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v) byte |= 0x80;
    out.push(byte);
  } while (v);
  return Buffer.from(out);
}

function tag(field, wire) {
  return varint((field << 3) | wire);
}

function varintField(field, value) {
  return Buffer.concat([tag(field, VARINT), varint(value)]);
}

function bytesField(field, buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  return Buffer.concat([tag(field, BYTES), varint(b.length), b]);
}

function stringField(field, str) {
  return bytesField(field, Buffer.from(String(str), 'utf8'));
}

function messageField(field, buf) {
  return bytesField(field, buf);
}

function concat(parts) {
  return Buffer.concat(parts.filter((p) => p && p.length));
}

module.exports = {
  VARINT,
  BYTES,
  varint,
  tag,
  varintField,
  bytesField,
  stringField,
  messageField,
  concat,
};
