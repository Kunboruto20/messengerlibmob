'use strict';

const pb = require('./protobuf');

function encodeMessageText(text, mentionedJID) {
  const parts = [pb.stringField(1, text == null ? '' : text)];
  for (const jid of mentionedJID || []) parts.push(pb.stringField(2, jid));
  return pb.concat(parts);
}

function contentText(text, mentionedJID) {
  return pb.messageField(1, encodeMessageText(text, mentionedJID));
}

function contentImage(subProtocol, caption) {
  const inner = pb.concat([
    pb.messageField(1, subProtocol),
    caption != null ? pb.messageField(2, encodeMessageText(caption)) : null,
  ]);
  return pb.messageField(2, inner);
}

function contentVideo(subProtocol, caption) {
  const inner = pb.concat([
    pb.messageField(1, subProtocol),
    caption != null ? pb.messageField(2, encodeMessageText(caption)) : null,
  ]);
  return pb.messageField(9, inner);
}

function contentAudio(subProtocol) {
  const inner = pb.concat([pb.messageField(1, subProtocol)]);
  return pb.messageField(8, inner);
}

function contentDocument(subProtocol, fileName) {
  const inner = pb.concat([
    pb.messageField(1, subProtocol),
    fileName != null ? pb.stringField(2, fileName) : null,
  ]);
  return pb.messageField(7, inner);
}

function contentSticker(subProtocol) {
  const inner = pb.concat([pb.messageField(1, subProtocol)]);
  return pb.messageField(12, inner);
}

function contentReaction({ key, text, groupingKey, senderTimestampMS }) {
  const r = pb.concat([
    key != null ? pb.messageField(1, key) : null,
    text != null ? pb.stringField(2, text) : null,
    groupingKey != null ? pb.stringField(3, groupingKey) : null,
    senderTimestampMS != null ? pb.varintField(4, senderTimestampMS) : null,
  ]);
  return pb.messageField(16, r);
}

function contentLocation({ subProtocol }) {
  const inner = pb.concat([subProtocol != null ? pb.messageField(1, subProtocol) : null]);
  return pb.messageField(4, inner);
}

function encodeConsumerApplication(content, metadata) {
  const payload = pb.messageField(1, content);
  return pb.concat([
    pb.messageField(1, payload),
    metadata ? pb.messageField(2, metadata) : null,
  ]);
}

const build = {
  text: (str, opts = {}) => encodeConsumerApplication(contentText(str, opts.mentionedJID)),
  image: (subProtocol, caption) => encodeConsumerApplication(contentImage(subProtocol, caption)),
  video: (subProtocol, caption) => encodeConsumerApplication(contentVideo(subProtocol, caption)),
  audio: (subProtocol) => encodeConsumerApplication(contentAudio(subProtocol)),
  document: (subProtocol, fileName) => encodeConsumerApplication(contentDocument(subProtocol, fileName)),
  sticker: (subProtocol) => encodeConsumerApplication(contentSticker(subProtocol)),
  reaction: (opts) => encodeConsumerApplication(contentReaction(opts)),
  location: (opts) => encodeConsumerApplication(contentLocation(opts)),
};

module.exports = {
  build,
  encodeMessageText,
  encodeConsumerApplication,
  contentText,
  contentImage,
  contentVideo,
  contentReaction,
};
