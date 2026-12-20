'use strict';

const pb = require('./protobuf');

function subProtocol(payload, version) {
  return pb.concat([
    payload != null ? pb.bytesField(1, payload) : null,
    version != null ? pb.varintField(2, version) : null,
  ]);
}

function messageKey({ remoteJID, fromMe, id, participant }) {
  return pb.concat([
    remoteJID != null ? pb.stringField(1, remoteJID) : null,
    fromMe != null ? pb.varintField(2, fromMe ? 1 : 0) : null,
    id != null ? pb.stringField(3, id) : null,
    participant != null ? pb.stringField(4, participant) : null,
  ]);
}

// WAMediaTransport.Integral — the common uploaded-media descriptor. The upload
// step fills directPath / mediaKey / fileSHA256 / fileEncSHA256; this wraps them.
function mediaTransportIntegral({ directPath, mediaKey, fileSHA256, fileEncSHA256 }) {
  return pb.concat([
    fileSHA256 != null ? pb.bytesField(1, fileSHA256) : null,
    mediaKey != null ? pb.bytesField(2, mediaKey) : null,
    fileEncSHA256 != null ? pb.bytesField(3, fileEncSHA256) : null,
    directPath != null ? pb.stringField(4, directPath) : null,
  ]);
}

function mediaTransport({ integral, ancillary }) {
  return pb.concat([
    integral ? pb.messageField(1, integral) : null,
    ancillary ? pb.messageField(2, ancillary) : null,
  ]);
}

// Wrap an uploaded media descriptor into the SubProtocol the content fields expect.
function mediaSubProtocol(upload, version = 1) {
  const integral = mediaTransportIntegral(upload);
  const transport = mediaTransport({ integral });
  return subProtocol(transport, version);
}

module.exports = { subProtocol, messageKey, mediaTransport, mediaTransportIntegral, mediaSubProtocol };
