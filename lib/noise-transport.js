'use strict';

const crypto = require('crypto');
const { EventEmitter } = require('events');
const curve = require('whalibmob/lib/curve');
const {
  encodeHandshakeClientHello,
  encodeHandshakeClientFinish,
  decodeServerHello,
} = require('whalibmob/lib/proto');
const { WebSocketStream } = require('whalibmob/lib/WebSocketStream');

const NOISE_MODE = 'Noise_XX_25519_AESGCM_SHA256\0\0\0\0';
const WA_PROLOGUE = Buffer.from([0x57, 0x41, 0x06, 0x03]);

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest();
}

function hkdf(salt, ikm, length) {
  return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.alloc(0), length));
}

function aesgcmEncrypt(key, counter, plaintext, aad) {
  const iv = Buffer.alloc(12);
  iv.writeBigUInt64BE(BigInt(counter), 4);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  if (aad) cipher.setAAD(aad);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([enc, cipher.getAuthTag()]);
}

function aesgcmDecrypt(key, counter, ciphertext, aad) {
  const iv = Buffer.alloc(12);
  iv.writeBigUInt64BE(BigInt(counter), 4);
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const body = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  if (aad) decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}

function dhShared(privKey32, pubKey) {
  const pub = pubKey.length === 33 && pubKey[0] === 0x05 ? pubKey.subarray(1) : pubKey;
  return Buffer.from(curve.sharedKey(privKey32, pub));
}

function stripPrefix(pub) {
  return pub.length === 33 && pub[0] === 0x05 ? pub.subarray(1) : pub;
}

class NoiseState {
  constructor(prologue) {
    const mode = Buffer.from(NOISE_MODE, 'utf8');
    this.h = mode;
    this.ck = Buffer.from(mode);
    this.key = null;
    this.counter = 0;
    this.hash(prologue);
  }
  hash(data) {
    this.h = sha256(Buffer.concat([this.h, data]));
  }
  mixKey(dh) {
    const d = hkdf(this.ck, dh, 64);
    this.ck = d.subarray(0, 32);
    this.key = d.subarray(32, 64);
    this.counter = 0;
  }
  encrypt(pt) {
    const ct = aesgcmEncrypt(this.key, this.counter++, pt, this.h);
    this.hash(ct);
    return ct;
  }
  decrypt(ct) {
    const pt = aesgcmDecrypt(this.key, this.counter++, ct, this.h);
    this.hash(ct);
    return pt;
  }
  split() {
    const d = hkdf(this.ck, Buffer.alloc(0), 64);
    return { writeKey: d.subarray(0, 32), readKey: d.subarray(32, 64) };
  }
}

function makeFrame(payload) {
  const len = Buffer.alloc(3);
  len.writeUIntBE(payload.length, 0, 3);
  return Buffer.concat([len, payload]);
}

class NoiseTransport extends EventEmitter {
  constructor({ url, origin, device, buildPayload, validateCert, prologue }) {
    super();
    this.url = url;
    this.origin = origin;
    this.device = device;
    this.buildPayload = buildPayload;
    this.validateCert = validateCert || null;
    this.prologue = prologue || WA_PROLOGUE;
    this.stream = null;
    this.state = null;
    this.writeKey = null;
    this.readKey = null;
    this.writeCounter = 0;
    this.readCounter = 0;
    this.rx = Buffer.alloc(0);
    this.handshakeDone = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.stream = new WebSocketStream({ url: this.url, origin: this.origin });
      const sock = this.stream.connect();
      sock.on('open', () => {
        try {
          this._startHandshake();
          resolve();
        } catch (err) {
          reject(err);
        }
      });
      sock.on('data', (d) => this._onData(Buffer.from(d)));
      sock.on('error', (e) => this.emit('error', e));
      sock.on('close', () => this.emit('close'));
    });
  }

  _startHandshake() {
    this.state = new NoiseState(this.prologue);
    const seed = crypto.randomBytes(32);
    const kp = curve.generateKeyPair(seed);
    this._ephemeral = { public: Buffer.from(kp.public), private: Buffer.from(kp.private) };
    this.state.hash(this._ephemeral.public);
    const hello = encodeHandshakeClientHello(this._ephemeral.public);
    this.stream.write(Buffer.concat([this.prologue, makeFrame(hello)]));
  }

  _finishHandshake(serverHello) {
    if (!serverHello.ephemeral) throw new Error('ServerHello has no ephemeral');
    this.state.hash(serverHello.ephemeral);
    this.state.mixKey(dhShared(this._ephemeral.private, serverHello.ephemeral));

    const serverStatic = this.state.decrypt(serverHello.staticEnc);
    this.state.mixKey(dhShared(this._ephemeral.private, serverStatic));

    const cert = this.state.decrypt(serverHello.payload);
    if (this.validateCert) this.validateCert(cert, serverStatic);

    const noisePub = stripPrefix(this.device.noiseKeyPair.public);
    const noisePriv = this.device.noiseKeyPair.private;
    const encStatic = this.state.encrypt(noisePub);
    this.state.mixKey(dhShared(noisePriv, serverHello.ephemeral));

    const encPayload = this.state.encrypt(this.buildPayload());
    const finish = encodeHandshakeClientFinish(encStatic, encPayload);
    this.stream.write(makeFrame(finish));

    const keys = this.state.split();
    this.writeKey = keys.writeKey;
    this.readKey = keys.readKey;
    this.handshakeDone = true;
    this.emit('handshake');
  }

  _onData(chunk) {
    this.rx = Buffer.concat([this.rx, chunk]);
    while (this.rx.length >= 3) {
      const len = this.rx.readUIntBE(0, 3);
      if (this.rx.length < 3 + len) break;
      const frame = this.rx.subarray(3, 3 + len);
      this.rx = this.rx.subarray(3 + len);
      if (!this.handshakeDone) {
        try {
          this._finishHandshake(decodeServerHello(frame));
        } catch (err) {
          this.emit('error', err);
        }
      } else {
        try {
          this.emit('frame', aesgcmDecrypt(this.readKey, this.readCounter++, frame, null));
        } catch (err) {
          this.emit('error', err);
        }
      }
    }
  }

  send(plaintext) {
    if (!this.handshakeDone) throw new Error('noise transport: handshake not complete');
    const ct = aesgcmEncrypt(this.writeKey, this.writeCounter++, plaintext, null);
    this.stream.write(makeFrame(ct));
  }

  close() {
    if (this.stream && this.stream.close) this.stream.close();
  }
}

module.exports = { NoiseTransport, NoiseState, makeFrame, WA_PROLOGUE, dhShared, hkdf, aesgcmEncrypt, aesgcmDecrypt };
