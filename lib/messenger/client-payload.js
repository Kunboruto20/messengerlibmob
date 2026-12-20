'use strict';

const pb = require('../proto/protobuf');

const PLATFORM_BLUE_WEB = 32;
const PRODUCT_MESSENGER = 1;
const CONNECT_TYPE_WIFI_UNKNOWN = 1;
const CONNECT_REASON_USER_ACTIVATED = 1;
const RELEASE_CHANNEL_RELEASE = 0;

function encodeAppVersion({ primary = 302, secondary = 0, tertiary = 0 } = {}) {
  return pb.concat([
    pb.varintField(1, primary),
    pb.varintField(2, secondary),
    pb.varintField(3, tertiary),
  ]);
}

function encodeUserAgent(opts = {}) {
  return pb.concat([
    pb.varintField(1, PLATFORM_BLUE_WEB),
    pb.messageField(2, encodeAppVersion(opts.appVersion)),
    pb.stringField(3, opts.mcc || '000'),
    pb.stringField(4, opts.mnc || '000'),
    pb.stringField(5, opts.osVersion || ''),
    pb.stringField(6, opts.manufacturer || ''),
    pb.stringField(7, opts.device || 'Chrome'),
    pb.stringField(8, ''),
    pb.varintField(10, RELEASE_CHANNEL_RELEASE),
    pb.stringField(11, opts.localeLanguage || 'en'),
    pb.stringField(12, opts.localeCountry || 'en'),
  ]);
}

function encodeClientPayload({ username, device, fbCat, fbUserAgent, appTertiary = 0 }) {
  return pb.concat([
    pb.varintField(1, BigInt(username)),
    pb.varintField(3, 0),
    pb.messageField(5, encodeUserAgent({ appVersion: { tertiary: appTertiary } })),
    pb.varintField(12, CONNECT_TYPE_WIFI_UNKNOWN),
    pb.varintField(13, CONNECT_REASON_USER_ACTIVATED),
    pb.varintField(18, device),
    pb.varintField(20, PRODUCT_MESSENGER),
    pb.bytesField(21, Buffer.from(fbCat || '', 'utf8')),
    pb.bytesField(22, Buffer.from(fbUserAgent || '', 'utf8')),
    pb.varintField(33, 1),
  ]);
}

function messengerClientPayload(session, dev) {
  if (!dev || !dev.jid) throw new Error('messengerClientPayload: device not registered (no jid)');
  return encodeClientPayload({
    username: session.fbid,
    device: dev.jid.device,
    fbCat: session.cat,
    fbUserAgent: session.userAgent,
  });
}

module.exports = {
  messengerClientPayload,
  encodeClientPayload,
  encodeUserAgent,
  PRODUCT_MESSENGER,
  PLATFORM_BLUE_WEB,
};
