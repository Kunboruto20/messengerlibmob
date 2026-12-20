'use strict';

const MESSENGER = {
  base: 'https://www.messenger.com',
  graphql: 'https://www.messenger.com/api/graphql/',
  register: 'https://v.whatsapp.net/v2/fb_register_v2',
  registerAlt: 'https://reg-e2ee.facebook.com/v2/fb_register_v2',
  e2eeWs: 'wss://web.whatsapp.net/ws/chat',
};

const INSTAGRAM = {
  base: 'https://www.instagram.com',
  graphql: 'https://www.instagram.com/api/graphql/',
  register: 'https://reg-e2ee.instagram.com/v2/fb_register_v2',
  e2eeWs: 'wss://web.whatsapp.net/ws/chat',
};

function endpointsFor(product) {
  return product === 'instagram' ? INSTAGRAM : MESSENGER;
}

module.exports = { MESSENGER, INSTAGRAM, endpointsFor };
