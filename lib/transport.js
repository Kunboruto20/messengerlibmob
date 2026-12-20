'use strict';

const { EventEmitter } = require('events');
const WebSocket = require('ws');

function frame(payload) {
  const len = Buffer.alloc(3);
  len.writeUIntBE(payload.length, 0, 3);
  return Buffer.concat([len, payload]);
}

function* deframe(buffer) {
  let offset = 0;
  while (offset + 3 <= buffer.length) {
    const len = buffer.readUIntBE(offset, 3);
    if (offset + 3 + len > buffer.length) break;
    yield buffer.subarray(offset + 3, offset + 3 + len);
    offset += 3 + len;
  }
  return offset;
}

class Transport extends EventEmitter {
  constructor({ url, engine, headers }) {
    super();
    this.url = url;
    this.engine = engine;
    this.headers = headers || {};
    this.ws = null;
    this.buffer = Buffer.alloc(0);
    this.handshaked = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url, { origin: 'https://web.whatsapp.com', headers: this.headers });
      this.ws.on('open', () => resolve());
      this.ws.on('error', (err) => {
        this.emit('error', err);
        reject(err);
      });
      this.ws.on('close', (code, reason) => this.emit('close', code, String(reason || '')));
      this.ws.on('message', (data) => this._onData(Buffer.from(data)));
    });
  }

  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    let consumed = 0;
    const gen = deframe(this.buffer);
    let res = gen.next();
    while (!res.done) {
      const msg = res.value;
      consumed += msg.length + 3;
      this.emit('frame', msg);
      res = gen.next();
    }
    if (consumed) this.buffer = this.buffer.subarray(consumed);
  }

  sendRaw(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) throw new Error('transport not open');
    this.ws.send(frame(payload));
  }

  async handshake(clientPayload) {
    if (!this.engine || typeof this.engine.handshake !== 'function') {
      throw new Error(
        'transport.handshake requires an E2E engine with handshake(clientPayload, transport). ' +
          'Provide one via MessengerClient({ engine }) — the whalibmob Noise/Signal engine.'
      );
    }
    const result = await this.engine.handshake(clientPayload, this);
    this.handshaked = true;
    return result;
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

module.exports = { Transport, frame, deframe };
