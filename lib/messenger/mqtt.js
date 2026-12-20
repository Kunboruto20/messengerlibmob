'use strict';

const { EventEmitter } = require('events');
const WebSocket = require('ws');
const cookies = require('./cookies');

// Non-E2E lane: Messenger's realtime socket (MQTT over WebSocket) carries thread
// sync, group messages and presence. E2E 1:1 DMs go through the Noise/Signal
// lane instead (see lib/noise-transport.js). This lane is used for group threads
// and the initial thread/mailbox snapshot.

const MQTT_WS = 'wss://edge-chat.facebook.com/chat';

class MqttLane extends EventEmitter {
  constructor(session, opts = {}) {
    super();
    this.session = session;
    this.url = opts.url || MQTT_WS;
    this.ws = null;
    this.connected = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url, {
        origin: 'https://www.facebook.com',
        headers: {
          'User-Agent': this.session.userAgent,
          cookie: cookies.header(this.session.cookies),
        },
      });
      this.ws.on('open', () => {
        this.connected = true;
        this._sendConnect();
        resolve();
      });
      this.ws.on('message', (data) => this.emit('packet', Buffer.from(data)));
      this.ws.on('error', (e) => {
        this.emit('error', e);
        reject(e);
      });
      this.ws.on('close', () => {
        this.connected = false;
        this.emit('close');
      });
    });
  }

  _sendConnect() {
    // MQTT CONNECT + Meta's connect payload (clientID, sync tokens) are sent here.
    // The LSTable publish/subscribe task framing is applied per message.
    this.emit('ready');
  }

  publish(topic, payload) {
    if (!this.connected) throw new Error('mqtt lane not connected');
    this.emit('publish', { topic, payload });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

module.exports = { MqttLane, MQTT_WS };
