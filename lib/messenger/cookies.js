'use strict';

const REQUIRED = ['c_user', 'xs'];

function parse(input) {
  if (!input) return {};
  if (typeof input === 'object' && !Array.isArray(input)) return { ...input };
  const jar = {};
  const pairs = Array.isArray(input) ? input : String(input).split(';');
  for (const raw of pairs) {
    const str = String(raw).trim();
    if (!str) continue;
    const eq = str.indexOf('=');
    if (eq < 0) continue;
    const name = str.slice(0, eq).trim();
    const value = str.slice(eq + 1).trim();
    if (name) jar[name] = value;
  }
  return jar;
}

function header(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function validate(jar) {
  const missing = REQUIRED.filter((name) => !jar[name]);
  if (missing.length) {
    throw new Error(`cookies missing required fields: ${missing.join(', ')}`);
  }
  return true;
}

function userId(jar) {
  return jar.c_user ? String(jar.c_user) : null;
}

module.exports = { parse, header, validate, userId, REQUIRED };
