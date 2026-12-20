'use strict';

const { MessengerClient } = require('..');
const { createWhalibmobEngine } = require('../lib/engine/whalibmob-engine');

async function main() {
  const client = new MessengerClient({
    cookies: process.env.FB_COOKIES, // "c_user=...; xs=...; datr=..."
    engine: createWhalibmobEngine(),
  });

  client.on('open', () => console.log('[open] connected'));
  client.on('message', (msg) => console.log('[message]', msg));
  client.on('error', (err) => console.error('[error]', err.message));
  client.on('close', (code, reason) => console.log('[close]', code, reason));

  await client.login();
  console.log('logged in as', client.session.fbid);

  await client.registerDevice();
  console.log('registered device', client.device.jid);

  await client.connect();

  const to = process.env.TO; // "100000000000000@msgr"
  await client.sendText(to, 'Hello from messengerlibmob');
  console.log('sent');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
