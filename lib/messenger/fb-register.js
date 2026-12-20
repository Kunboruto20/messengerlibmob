'use strict';

const device = require('../device');
const { endpointsFor } = require('./endpoints');
const cookies = require('./cookies');

function int32be(value) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(value >>> 0, 0);
  return b;
}

function int24be(value) {
  return int32be(value).subarray(1);
}

function registerFields(session, dev) {
  return {
    fbid: String(session.fbid),
    fb_cat: session.cat,
    app_id: String(session.appId),
    device_id: dev.facebookUUID,
    e_regid: int32be(dev.registrationId).toString('base64'),
    e_keytype: Buffer.from([device.KEY_PREFIX]).toString('base64'),
    e_ident: device.stripPrefix(dev.identityKeyPair.public).toString('base64'),
    e_skey_id: int24be(dev.signedPreKey.id).toString('base64'),
    e_skey_val: device.stripPrefix(dev.signedPreKey.public).toString('base64'),
    e_skey_sig: dev.signedPreKey.signature.toString('base64'),
  };
}

async function registerDevice(session, dev, opts = {}) {
  const ep = endpointsFor(opts.product || session.product || 'messenger');
  const fields = registerFields(session, dev);
  const body = new URLSearchParams(fields).toString();

  const res = await fetch(ep.register, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'User-Agent': session.userAgent,
      'accept-language': 'en-US,en;q=0.9',
      origin: ep.base,
      referer: ep.base + '/',
      cookie: cookies.header(session.cookies),
    },
    body,
  });

  const textBody = await res.text();
  if (res.status === 401) throw new Error('ICDC registration unauthorized (401) — CAT invalid or expired');
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`ICDC registration failed: HTTP ${res.status}: ${textBody.slice(0, 200)}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(textBody);
  } catch {
    throw new Error(`ICDC registration: non-JSON response: ${textBody.slice(0, 200)}`);
  }
  if (parsed.status && parsed.status !== 200) {
    throw new Error(`ICDC registration inner status ${parsed.status}`);
  }
  if (parsed.wa_device_id == null) {
    throw new Error('ICDC registration: no wa_device_id in response');
  }

  dev.jid = {
    user: String(session.fbid),
    device: Number(parsed.wa_device_id),
    server: 'msgr',
  };
  return { device: dev, waDeviceId: Number(parsed.wa_device_id), raw: parsed };
}

module.exports = { registerDevice, registerFields };
