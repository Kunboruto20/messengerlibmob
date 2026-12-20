'use strict';

function tryRequire(path) {
  try {
    return require(path);
  } catch {
    return null;
  }
}

function loadWhalibmobInternals() {
  const noise = tryRequire('whalibmob/lib/noise');
  const signal = tryRequire('whalibmob/lib/signal/SignalProtocol') || tryRequire('whalibmob/lib/signal');
  return { noise, signal };
}

function createWhalibmobEngine(opts = {}) {
  const internals = opts.internals || loadWhalibmobInternals();

  if (!internals.noise || !internals.signal) {
    return {
      _available: false,
      async handshake() {
        throw new Error(
          'whalibmob Noise/Signal internals are not exported by the installed whalibmob package. ' +
            'Expose lib/noise and lib/signal from whalibmob, or pass a custom engine to MessengerClient({ engine }). ' +
            'The engine must implement: handshake(clientPayload, transport), ' +
            'encryptAndSend(jid, consumerApplicationBytes, device, transport), decrypt(frame, device).'
        );
      },
    };
  }

  return {
    _available: true,
    internals,
    async handshake(clientPayload, transport) {
      return internals.noise.runHandshake({ clientPayload, transport, device: opts.device });
    },
    async encryptAndSend(jid, appBytes, device, transport) {
      return internals.signal.encryptAndSend({ jid, plaintext: appBytes, device, transport });
    },
    async decrypt(frame, device) {
      return internals.signal.decryptFrame({ frame, device });
    },
  };
}

module.exports = { createWhalibmobEngine, loadWhalibmobInternals };
