'use strict';

const { EventEmitter } = require('events');
const device = require('./device');
const consumer = require('./proto/consumer-application');
const { Transport } = require('./transport');
const { login, refreshCAT } = require('./messenger/facebook-login');
const { registerDevice } = require('./messenger/fb-register');
const { messengerClientPayload } = require('./messenger/client-payload');
const { endpointsFor } = require('./messenger/endpoints');

function toJID(id) {
  if (!id) return null;
  if (typeof id === 'object') return id;
  const str = String(id);
  if (str.includes('@')) {
    const [user, server] = str.split('@');
    return { user, server, device: 0 };
  }
  return { user: str, server: 'msgr', device: 0 };
}

function jidString(jid) {
  const j = toJID(jid);
  return j.device ? `${j.user}.${j.device}@${j.server}` : `${j.user}@${j.server}`;
}

class MessengerClient extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.opts = opts;
    this.product = opts.product || 'messenger';
    this.device = opts.device ? (opts.device.jid !== undefined ? opts.device : device.fromJSON(opts.device)) : device.createDevice();
    this.engine = opts.engine || null;
    this.session = null;
    this.transport = null;
  }

  async login() {
    this.session = await login({
      cookies: this.opts.cookies,
      product: this.product,
      userAgent: this.opts.userAgent,
    });
    this.emit('session', this.session);
    return this.session;
  }

  async registerDevice() {
    if (!this.session) await this.login();
    const res = await registerDevice(this.session, this.device, { product: this.product });
    this.emit('device', this.device);
    return res;
  }

  async refreshCAT() {
    if (!this.session) throw new Error('refreshCAT: not logged in');
    return refreshCAT(this.session);
  }

  clientPayload() {
    return messengerClientPayload(this.session, this.device);
  }

  encode(content) {
    switch (content.type) {
      case 'text':
        return consumer.build.text(content.text, { mentionedJID: content.mentions });
      case 'image':
        return consumer.build.image(content.subProtocol, content.caption);
      case 'video':
        return consumer.build.video(content.subProtocol, content.caption);
      case 'audio':
        return consumer.build.audio(content.subProtocol);
      case 'document':
        return consumer.build.document(content.subProtocol, content.fileName);
      case 'sticker':
        return consumer.build.sticker(content.subProtocol);
      case 'reaction':
        return consumer.build.reaction(content);
      case 'location':
        return consumer.build.location(content);
      default:
        throw new Error(`unknown content type: ${content.type}`);
    }
  }

  async connect() {
    if (!this.device.jid) await this.registerDevice();
    const ep = endpointsFor(this.product);
    this.transport = new Transport({ url: ep.e2eeWs, engine: this.engine });
    this.transport.on('error', (e) => this.emit('error', e));
    this.transport.on('close', (c, r) => this.emit('close', c, r));
    this.transport.on('frame', (f) => this._onFrame(f));
    await this.transport.connect();
    await this.transport.handshake(this.clientPayload());
    this.emit('open');
    return this;
  }

  async _onFrame(frame) {
    if (!this.engine || typeof this.engine.decrypt !== 'function') {
      this.emit('frame', frame);
      return;
    }
    try {
      const decoded = await this.engine.decrypt(frame, this.device);
      if (decoded) this.emit('message', decoded);
    } catch (err) {
      this.emit('error', err);
    }
  }

  async sendMessage(to, content) {
    const jid = toJID(to);
    const appBytes = this.encode(content);
    if (!this.engine || typeof this.engine.encryptAndSend !== 'function') {
      throw new Error(
        'sendMessage requires an E2E engine with encryptAndSend(jid, consumerApplicationBytes, device, transport). ' +
          'Provide one via MessengerClient({ engine }) — the whalibmob Signal engine.'
      );
    }
    return this.engine.encryptAndSend(jid, appBytes, this.device, this.transport);
  }

  sendText(to, text, opts = {}) {
    return this.sendMessage(to, { type: 'text', text, mentions: opts.mentions });
  }

  react(to, key, emoji) {
    return this.sendMessage(to, { type: 'reaction', key, text: emoji, senderTimestampMS: Date.now() });
  }

  saveDevice() {
    return device.toJSON(this.device);
  }

  close() {
    if (this.transport) this.transport.close();
  }
}

module.exports = { MessengerClient, toJID, jidString };
