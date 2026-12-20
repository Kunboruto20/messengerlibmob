'use strict';

const crypto = require('crypto');
const curve = require('curve25519-js');

const KEY_PREFIX = 0x05;

function generateKeyPair() {
  const seed = crypto.randomBytes(32);
  const kp = curve.generateKeyPair(new Uint8Array(seed));
  return {
    public: Buffer.concat([Buffer.from([KEY_PREFIX]), Buffer.from(kp.public)]),
    private: Buffer.from(kp.private),
  };
}

function stripPrefix(pub) {
  return pub.length === 33 && pub[0] === KEY_PREFIX ? pub.subarray(1) : pub;
}

function sign(privateKey, message) {
  const rnd = crypto.randomBytes(64);
  return Buffer.from(curve.sign(new Uint8Array(privateKey), new Uint8Array(message), new Uint8Array(rnd)));
}

function generateSignedPreKey(identityKeyPair, keyId) {
  const kp = generateKeyPair();
  const signature = sign(identityKeyPair.private, kp.public);
  return { id: keyId, public: kp.public, private: kp.private, signature };
}

function generateRegistrationId() {
  return (crypto.randomBytes(2).readUInt16BE(0) & 0x3fff) + 1;
}

function createDevice() {
  const identityKeyPair = generateKeyPair();
  return {
    noiseKeyPair: generateKeyPair(),
    identityKeyPair,
    signedPreKey: generateSignedPreKey(identityKeyPair, 1),
    registrationId: generateRegistrationId(),
    facebookUUID: crypto.randomUUID(),
    jid: null,
  };
}

function toJSON(device) {
  const kp = (k) => ({ public: k.public.toString('base64'), private: k.private.toString('base64') });
  return {
    noiseKeyPair: kp(device.noiseKeyPair),
    identityKeyPair: kp(device.identityKeyPair),
    signedPreKey: {
      id: device.signedPreKey.id,
      public: device.signedPreKey.public.toString('base64'),
      private: device.signedPreKey.private.toString('base64'),
      signature: device.signedPreKey.signature.toString('base64'),
    },
    registrationId: device.registrationId,
    facebookUUID: device.facebookUUID,
    jid: device.jid,
  };
}

function fromJSON(obj) {
  const b = (s) => Buffer.from(s, 'base64');
  const kp = (k) => ({ public: b(k.public), private: b(k.private) });
  return {
    noiseKeyPair: kp(obj.noiseKeyPair),
    identityKeyPair: kp(obj.identityKeyPair),
    signedPreKey: {
      id: obj.signedPreKey.id,
      public: b(obj.signedPreKey.public),
      private: b(obj.signedPreKey.private),
      signature: b(obj.signedPreKey.signature),
    },
    registrationId: obj.registrationId,
    facebookUUID: obj.facebookUUID,
    jid: obj.jid || null,
  };
}

module.exports = {
  KEY_PREFIX,
  generateKeyPair,
  generateSignedPreKey,
  generateRegistrationId,
  stripPrefix,
  sign,
  createDevice,
  toJSON,
  fromJSON,
};
