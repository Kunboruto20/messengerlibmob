'use strict';

const { MessengerClient, toJID, jidString } = require('./lib/MessengerClient');
const device = require('./lib/device');
const consumer = require('./lib/proto/consumer-application');
const clientPayload = require('./lib/messenger/client-payload');
const fbRegister = require('./lib/messenger/fb-register');
const facebookLogin = require('./lib/messenger/facebook-login');
const endpoints = require('./lib/messenger/endpoints');
const cookies = require('./lib/messenger/cookies');
const protobuf = require('./lib/proto/protobuf');
const { Transport } = require('./lib/transport');

module.exports = {
  MessengerClient,
  toJID,
  jidString,
  device,
  consumer,
  clientPayload,
  fbRegister,
  facebookLogin,
  endpoints,
  cookies,
  protobuf,
  Transport,
};
