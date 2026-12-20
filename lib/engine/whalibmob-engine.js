'use strict';

const { NoiseTransport } = require('../noise-transport');

function tryRequire(path) {
  try {
    return require(path);
  } catch {
    return null;
  }
}

// Wraps whalibmob's real Noise (transport) and Signal (encrypt/decrypt) engine.
// The Noise handshake is fully wired here. Signal per-message encryption needs a
// session, which is established from the recipient's prekey bundle on first
// contact (bootstrapSession) — that part talks to the server and is validated
// against a live account.
function createWhalibmobEngine(opts = {}) {
  const SignalMod = tryRequire('whalibmob/lib/signal/SignalProtocol');
  const SignalProtocol = SignalMod && SignalMod.SignalProtocol;

  return {
    SignalProtocol,
    signal: opts.signal || null,

    createTransport({ url, origin, device, clientPayload, validateCert }) {
      return new NoiseTransport({
        url,
        origin,
        device,
        buildPayload: () => clientPayload,
        validateCert,
      });
    },

    setSignal(signal) {
      this.signal = signal;
    },

    async encrypt(jid, plaintext) {
      if (!this.signal || typeof this.signal.encrypt !== 'function') {
        throw new Error(
          'engine.encrypt needs a whalibmob SignalProtocol with an established session. ' +
            'Set one via engine.setSignal(signal) and bootstrap the recipient session first.'
        );
      }
      return this.signal.encrypt(jid, plaintext);
    },

    async decrypt(jid, ciphertext, type) {
      if (!this.signal || typeof this.signal.decrypt !== 'function') {
        throw new Error('engine.decrypt needs a whalibmob SignalProtocol instance (engine.setSignal).');
      }
      return this.signal.decrypt(jid, ciphertext, type);
    },
  };
}

module.exports = { createWhalibmobEngine };
