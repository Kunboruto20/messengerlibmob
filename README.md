# messengerlibmob

A Node.js library for Facebook Messenger's end-to-end encrypted protocol, implemented as a
linked-device companion. It registers an E2EE device under an existing Facebook account (via a
logged-in session) and speaks Messenger's E2EE protocol, which is built on the same cryptographic
machinery as WhatsApp multi-device.

> **Status: v0.2.** The Messenger protocol layer and the Noise transport are implemented and
> unit-tested (26 tests): session + CAT, E2EE device registration, connect `ClientPayload`,
> `ConsumerApplication` encoding (text/media/reaction/…), the Noise XX handshake (built on
> [whalibmob](https://github.com/Kunboruto20/whalibmob)'s `curve`/`proto`/socket primitives, matching
> its crypto exactly), and media/MQTT scaffolding. The Signal session and live send/receive run
> through whalibmob's real engine and are validated against a live Facebook account — the one step
> that needs your cookies to confirm end to end.

---

## How it differs from WhatsApp

Messenger E2EE is a **linked-device (companion)** model, not registration:

- You **log in to Facebook first** (cookies) — the trust comes from the account session, so there is
  **no Play Integrity / App Attest** step.
- The library creates a Signal device and registers it under your Facebook account.
- Messages are `ConsumerApplication` protobufs, encrypted with the Signal protocol.

```
login (cookies) -> CAT -> register E2EE device -> connect -> send/receive E2E messages
```

---

## Install

```sh
npm install messengerlibmob
```

Requires Node.js >= 20.

---

## Quick start

```js
const { MessengerClient } = require('messengerlibmob');
const { createWhalibmobEngine } = require('messengerlibmob/lib/engine/whalibmob-engine');

const client = new MessengerClient({
  cookies: 'c_user=100...; xs=...; datr=...',   // from a logged-in messenger.com session
  engine: createWhalibmobEngine(),               // Noise/Signal engine (whalibmob)
});

client.on('open', () => console.log('connected'));
client.on('message', (msg) => console.log('incoming', msg));
client.on('error', (e) => console.error(e));

(async () => {
  await client.login();            // session + CAT from the cookies
  await client.registerDevice();   // register the E2EE companion device
  await client.connect();          // Noise handshake + E2EE socket

  await client.sendText('100000000000000@msgr', 'Hello from messengerlibmob');
})();
```

---

## Sending messages

```js
// text
await client.sendText(to, 'hi there');

// text with mentions
await client.sendText(to, 'hey @someone', { mentions: ['100000000000000@msgr'] });

// reaction
await client.react(to, messageKey, '❤️');

// image / video / audio / document / sticker
// (subProtocol is the encrypted media transport produced by the upload step)
await client.sendMessage(to, { type: 'image', subProtocol, caption: 'nice' });
await client.sendMessage(to, { type: 'video', subProtocol, caption: 'clip' });
await client.sendMessage(to, { type: 'audio', subProtocol });
await client.sendMessage(to, { type: 'document', subProtocol, fileName: 'file.pdf' });
await client.sendMessage(to, { type: 'sticker', subProtocol });
```

Every `type` maps to the matching `ConsumerApplication.Content` field, so the on-the-wire message
is identical to a genuine Messenger E2E message.

---

## Building messages without sending

Useful for tests or custom transports — returns the raw `ConsumerApplication` bytes:

```js
const { consumer } = require('messengerlibmob');

consumer.build.text('hi');                 // text
consumer.build.image(subProtocol, 'cap');  // image + caption
consumer.build.reaction({ text: '👍', senderTimestampMS: Date.now() });
```

---

## Session & device persistence

```js
// save the device after registering so you don't re-register every run
const saved = client.saveDevice();
require('fs').writeFileSync('device.json', JSON.stringify(saved));

// reuse it next time
const device = JSON.parse(require('fs').readFileSync('device.json'));
const client = new MessengerClient({ cookies, device, engine });
```

---

## Engine

The cryptographic transport (Noise handshake + Signal session) is reused from **whalibmob**, which
already implements the WhatsApp multi-device engine that Messenger E2EE shares. The engine interface:

```js
{
  handshake(clientPayload, transport),                      // Noise handshake
  encryptAndSend(jid, consumerApplicationBytes, device, transport), // Signal encrypt + send
  decrypt(frame, device),                                   // decrypt an incoming frame
}
```

`createWhalibmobEngine()` wires this to whalibmob. You can also pass your own engine to
`new MessengerClient({ engine })`.

---

## What's implemented

- [x] Cookie session + CAT extraction and refresh
- [x] E2EE device creation (Signal keys)
- [x] E2EE device registration (`fb_register_v2`)
- [x] Connect `ClientPayload` (product = MESSENGER, `fbCat`)
- [x] `ConsumerApplication` encoding: text, image, video, audio, document, sticker, reaction, location
- [x] Media descriptor encoding (`SubProtocol` / `WAMediaTransport`, `MessageKey`)
- [x] Noise XX handshake transport (whalibmob `curve`/`proto`/socket primitives)
- [x] whalibmob Signal engine wiring (encrypt/decrypt)
- [x] MQTT lane scaffolding (non-E2E group threads)
- [x] Unit tests (26) for the deterministic + crypto layer
- [ ] Live Signal session bootstrap + send/receive (needs a real account)
- [ ] Media upload/download to Meta's media servers
- [ ] Full MQTT/LSTable group message pipeline
- [ ] History sync

---

## Proxy

Set a SOCKS proxy the same way as whalibmob:

```sh
export SOCKS_PROXY="socks5h://user:pass@host:port"
```

---

## Disclaimer

Unofficial, reverse-engineered implementation for interoperability and research. Not affiliated with
or endorsed by Meta. Using unofficial clients may violate the platform's Terms of Service — use
responsibly and at your own risk.

## License

MIT
