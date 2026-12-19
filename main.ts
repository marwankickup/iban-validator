'use strict';
// Fastest Bulk IBAN Checksum Validator (make.fun, Node 22). One pass over
// the input bytes: a 256-entry table classifies each byte (digits 0-9,
// letters 10-35 either case, space = skip, else invalid). The first four
// compact characters accumulate into head; the BBAN accumulates into acc,
// reduced mod 97 past 10^7 and combined at line end via 10^6 mod 97 = 27.
// Four-digit BBAN runs are consumed with a SWAR digit test. Lines decided
// early skip to their LF; answers go to a growing buffer, one write.
const fs = process.getBuiltinModule('fs');
const TAB = new Uint8Array(256).fill(255);
for (let d = 0; d < 10; d++) TAB[48 + d] = d;
for (let l = 0; l < 26; l++) { TAB[65 + l] = 10 + l; TAB[97 + l] = 10 + l; }
TAB[32] = 64; // space: skip
function run(buf) {
  const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
  const n = buf.length, tab = TAB;
  let cap = n * 2 + 1024, out = Buffer.allocUnsafe(cap), i = 0, o = 0;
  while (i < n) {
    let c0 = 88, c1 = 88, valid = 0, pos = 0, head = 0, acc = 0, bad = 0;
    for (;;) {
      if (i >= n) break;
      const c = b[i];
      if (c === 10) { i++; break; }
      if (pos >= 4 && i + 4 <= n) {
        const x = (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) ^ 0x30303030;
        if (((x & 0xf0f0f0f0) | ((x + 0x06060606) & 0xf0f0f0f0)) === 0) {
          if (pos + 4 > 34) { bad = 1; break; }
          const p = (x & 0x000f000f) * 10 + ((x >>> 8) & 0x000f000f);
          if (acc >= 100000) acc %= 97;
          acc = acc * 10000 + ((p & 0xffff) * 100 + (p >>> 16));
          pos += 4; i += 4; continue;
        }
      }
      const v = tab[c]; i++;
      if (v === 64) continue;
      if (v === 255) { bad = pos < 2 ? 2 : 1; break; }
      if (pos === 0) { if (v < 10) { bad = 2; break; } c0 = 55 + v; head = v; pos = 1; }
      else if (pos === 1) { if (v < 10) { bad = 2; break; } c1 = 55 + v; head = head * 100 + v; pos = 2; }
      else if (pos === 2) { if (v >= 10) { bad = 1; break; } head = head * 10 + v; pos = 3; }
      else if (pos === 3) { if (v >= 10) { bad = 1; break; } head = head * 10 + v; pos = 4; }
      else {
        if (pos >= 34) { bad = 1; break; }
        acc = v < 10 ? acc * 10 + v : acc * 100 + v;
        if (acc >= 10000000) acc %= 97;
        pos++;
      }
    }
    if (bad) { while (i < n && b[i] !== 10) i++; if (i < n) i++; }
    else if (pos >= 15 && ((acc % 97) * 27 + (head % 97)) % 97 === 1) valid = 1;
    if (bad === 2 || pos < 2) { c0 = 88; c1 = 88; valid = 0; }
    if (o + 11 > cap) { const nb = Buffer.allocUnsafe(cap * 2); out.copy(nb, 0, 0, o); out = nb; cap *= 2; }
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    if (valid) { out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10; o += 9; }
    else { out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10; o += 11; }
  }
  return out.subarray(0, o);
}
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let name = null;
try {
  const names = fs.readdirSync(inDir);
  for (let k = 0; k < names.length; k++) if (names[k].endsWith('.in')) { name = names[k]; break; }
  if (name === null && names.length > 0) name = names[0];
} catch { name = null; }
if (name === null) { fs.writeFileSync(1, run(fs.readFileSync(0))); }
else {
  const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
  fs.writeFileSync(outDir + '/' + outName, run(fs.readFileSync(inDir + '/' + name)));
}
