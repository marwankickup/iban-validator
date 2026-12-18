import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const files = readdirSync(inputDir);
let inputName = '';
for (let k = 0; k < files.length; k++) {
  if (files[k].endsWith('.in')) { inputName = files[k]; break; }
}
if (!inputName) inputName = files[0];
const outputName = inputName.endsWith('.in') ? inputName.slice(0, -3) + '.out' : inputName + '.out';

const buf = readFileSync(join(inputDir, inputName));

// Per-byte tables: mul is 10 for a digit, 100 for a letter, 0 for anything
// else; add is the digit value or the letter value 10..35; up is the
// upper-case byte (a-z folded to A-Z, everything else unchanged).
const mul = new Uint8Array(256);
const add = new Uint8Array(256);
const up = new Uint8Array(256);
for (let b = 0; b < 256; b++) up[b] = b;
for (let d = 0; d < 10; d++) { mul[48 + d] = 10; add[48 + d] = d; }
for (let k = 0; k < 26; k++) {
  mul[65 + k] = 100; add[65 + k] = k + 10;
  mul[97 + k] = 100; add[97 + k] = k + 10; up[97 + k] = 65 + k;
}

function solve() {
  const B = buf;
  const len = B.length;
  const M = mul;
  const A = add;
  const U = up;
  let cap = len * 2 + 1024;
  if (cap < 4096) cap = 4096;
  let out = Buffer.allocUnsafe(cap);
  let o = 0;
  let i = 0;
  while (i < len) {
    if (o + 11 > cap) {
      const ncap = cap * 2 + 1024;
      const nout = Buffer.allocUnsafe(ncap);
      out.copy(nout, 0, 0, o);
      out = nout;
      cap = ncap;
    }
    while (i < len && B[i] === 32) i++;
    if (i >= len) {
      // A final line of spaces with no line feed still gets its answer.
      out[o++] = 88; out[o++] = 88; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
      break;
    }
    if (B[i] === 10) {
      out[o++] = 88; out[o++] = 88; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
      i++;
      continue;
    }
    const b0 = B[i];
    if (M[b0] !== 100) {
      out[o++] = 88; out[o++] = 88; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
      while (i < len && B[i] !== 10) i++;
      i++;
      continue;
    }
    const v0 = A[b0];
    const c0 = U[b0];
    i++;
    while (i < len && B[i] === 32) i++;
    if (i >= len || B[i] === 10 || M[B[i]] !== 100) {
      out[o++] = 88; out[o++] = 88; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
      while (i < len && B[i] !== 10) i++;
      i++;
      continue;
    }
    const v1 = A[B[i]];
    const c1 = U[B[i]];
    i++;
    let valid = false;
    let ate = false;
    while (i < len && B[i] === 32) i++;
    if (i < len && M[B[i]] === 10) {
      const d2 = A[B[i]];
      i++;
      while (i < len && B[i] === 32) i++;
      if (i < len && M[B[i]] === 10) {
        const d3 = A[B[i]];
        i++;
        let pos = 4;
        let acc = 0;
        let ok = true;
        while (i < len) {
          const b = B[i++];
          if (b === 10) { ate = true; break; }
          if (b === 32) continue;
          if (pos === 34) { ok = false; break; }
          const m = M[b];
          if (m === 0) { ok = false; break; }
          if (pos < 32 && i + 1 < len) {
            const b2 = B[i];
            const b3 = B[i + 1];
            const m2 = M[b2];
            const m3 = M[b3];
            if (m2 !== 0 && m3 !== 0) {
              i += 2;
              if (acc >= 2000) acc %= 97;
              acc = acc * (m * m2 * m3) + (A[b] * m2 + A[b2]) * m3 + A[b3];
              pos += 3;
              continue;
            }
          }
          if (pos < 33 && i < len) {
            const b2 = B[i];
            const m2 = M[b2];
            if (m2 !== 0) {
              i++;
              if (acc >= 200000) acc %= 97;
              acc = acc * (m * m2) + A[b] * m2 + A[b2];
              pos += 2;
              continue;
            }
          }
          if (acc >= 20000000) acc %= 97;
          acc = acc * m + A[b];
          pos++;
        }
        if (ok && pos >= 15) {
          acc %= 97;
          const head = ((v0 * 100 + v1) * 10 + d2) * 10 + d3;
          if ((acc * 27 + head) % 97 === 1) valid = true;
        }
      }
    }
    if (valid) {
      out[o++] = c0; out[o++] = c1; out[o++] = 32;
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
      out[o++] = 68; out[o++] = 10;
    } else {
      out[o++] = c0; out[o++] = c1; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    }
    if (!ate) {
      while (i < len && B[i] !== 10) i++;
      i++;
    }
  }
  return out.subarray(0, o);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, outputName), solve());
