'use strict';
// Fastest Bulk IBAN Checksum Validator (make.fun, Node 22).
// One pass over the input bytes. Spaces are skipped and a-z is folded to
// A-Z on the fly. The first four characters (CC + check digits) are peeled
// off (with a no-space fast path): the BBAN remainder is accumulated with
// division-free mod-97 transition tables (one lookup per digit pair,
// letter pair or single character), then combined with the peeled head
// via 10^6 mod 97 = 27 and a Barrett reduction. Lines whose answer is
// decided early (bad leading letters, bad pattern, length > 34) skip to
// the next LF with Buffer.indexOf (native memchr). Answers are written
// into a geometrically growing buffer and flushed with a single write.

const fs = process.getBuiltinModule('fs');

// T2[r*100 + x] = (r*100 + x) % 97 for r < 97, x < 100 (digit pairs and
// letter values 10..35). T1[r*10 + d] = (r*10 + d) % 97 for single digits.
const T2 = new Uint8Array(9700);
const T1 = new Uint8Array(970);
for (let r = 0; r < 97; r++) {
  const base = (r * 100) % 97;
  const o2 = r * 100;
  for (let x = 0; x < 100; x++) {
    let v = base + x;
    if (v >= 97) v -= 97;
    if (v >= 97) v -= 97;
    T2[o2 + x] = v;
  }
  const o1 = r * 10;
  for (let d = 0; d < 10; d++) T1[o1 + d] = (r * 10 + d) % 97;
}

function run(buf) {
  const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
  const n = buf.length;
  // Output grows geometrically from a realistic bound (answers average
  // well under half the input bytes); the growth check keeps every
  // input inside the rules correct, empty-line floods included.
  let cap = n * 2 + 1024;
  let out = Buffer.allocUnsafe(cap);
  const t2 = T2;
  const t1 = T1;
  let i = 0;
  let o = 0;
  while (i < n) {
    let c0 = 88; // 'X'
    let c1 = 88;
    let valid = 0;
    line: {
      // Peeled head: ((c0v*100 + c1v) * 100 + checkdigits) % 97.
      let head = 0;
      let c = 0;
      prefix: {
        // Fast path: CCdd with no spaces (the common layout).
        if (i + 3 < n) {
          const l0 = (b[i] | 32) - 97;
          const l1 = (b[i + 1] | 32) - 97;
          const dd2 = b[i + 2] - 48;
          const dd3 = b[i + 3] - 48;
          if (l0 >>> 0 < 26 && l1 >>> 0 < 26 && dd2 >>> 0 <= 9 && dd3 >>> 0 <= 9) {
            c0 = 65 + l0;
            c1 = 65 + l1;
            head = t2[t2[(10 + l0) * 100 + 10 + l1] * 100 + dd2 * 10 + dd3];
            i += 4;
            break prefix;
          }
        }
        // Slow path: spaces anywhere, or a short or broken prefix.
        c = b[i];
        while (c === 32) {
          i++;
          if (i >= n) break;
          c = b[i];
        }
        if (i >= n) break line; // trailing spaces: XX INVALID
        if (c === 10) { i++; break line; }
        const li0 = (c | 32) - 97;
        if (li0 >>> 0 >= 26) {
          const k = buf.indexOf(10, i);
          i = k < 0 ? n : k + 1;
          break line;
        }
        c0 = 65 + li0;
        i++;
        // Second non-space byte.
        while (i < n && b[i] === 32) i++;
        if (i >= n) { c0 = 88; break line; }
        c = b[i];
        if (c === 10) { c0 = 88; i++; break line; }
        const li1 = (c | 32) - 97;
        if (li1 >>> 0 >= 26) {
          c0 = 88;
          const k = buf.indexOf(10, i);
          i = k < 0 ? n : k + 1;
          break line;
        }
        c1 = 65 + li1;
        i++;
        // Check digit 1.
        while (i < n && b[i] === 32) i++;
        if (i >= n) break line;
        c = b[i];
        if (c === 10) { i++; break line; }
        const d2 = c - 48;
        if (d2 >>> 0 > 9) {
          const k = buf.indexOf(10, i);
          i = k < 0 ? n : k + 1;
          break line;
        }
        i++;
        // Check digit 2.
        while (i < n && b[i] === 32) i++;
        if (i >= n) break line;
        c = b[i];
        if (c === 10) { i++; break line; }
        const d3 = c - 48;
        if (d3 >>> 0 > 9) {
          const k = buf.indexOf(10, i);
          i = k < 0 ? n : k + 1;
          break line;
        }
        i++;
        head = t2[t2[(10 + li0) * 100 + 10 + li1] * 100 + d2 * 10 + d3];
      }
      // BBAN: positions 4.. of the compacted line.
      let count = 4;
      let r = 0;
      let ok = 1;
      for (;;) {
        if (i >= n) break;
        c = b[i];
        if (c === 10) { i++; break; }
        if (c === 32) { i++; continue; }
        const d = c - 48;
        if (d >>> 0 <= 9) {
          const j = i + 1;
          if (j < n) {
            const dNext = b[j] - 48;
            if (dNext >>> 0 <= 9) {
              r = t2[r * 100 + d * 10 + dNext];
              count += 2;
              i = j + 1;
            } else {
              r = t1[r * 10 + d];
              count++;
              i++;
            }
          } else {
            r = t1[r * 10 + d];
            count++;
            i++;
          }
          if (count > 34) {
            ok = 0;
            const k = buf.indexOf(10, i);
            i = k < 0 ? n : k + 1;
            break;
          }
          continue;
        }
        const li = (c | 32) - 97;
        if (li >>> 0 < 26) {
          const j = i + 1;
          if (j < n) {
            const liNext = (b[j] | 32) - 97;
            if (liNext >>> 0 < 26) {
              r = t2[t2[r * 100 + 10 + li] * 100 + 10 + liNext];
              count += 2;
              i = j + 1;
              if (count > 34) {
                ok = 0;
                const k = buf.indexOf(10, i);
                i = k < 0 ? n : k + 1;
                break;
              }
              continue;
            }
          }
          r = t2[r * 100 + 10 + li];
          count++;
          i++;
          if (count > 34) {
            ok = 0;
            const k = buf.indexOf(10, i);
            i = k < 0 ? n : k + 1;
            break;
          }
          continue;
        }
        ok = 0;
        const k = buf.indexOf(10, i);
        i = k < 0 ? n : k + 1;
        break;
      }
      if (ok && count >= 15) {
        // (r*27 + head) % 97 by Barrett reduction (total < 2689):
        // q = (total * 1351) >> 17 is the true quotient or one less.
        const total = r * 27 + head;
        let rem = total - ((total * 1351) >> 17) * 97;
        if (rem >= 97) rem -= 97;
        if (rem === 1) valid = 1;
      }
    }
    // Emit "CC VALID\n" (9 bytes) or "CC INVALID\n" (11 bytes).
    if (o + 11 > cap) {
      const nb = Buffer.allocUnsafe(cap * 2);
      out.copy(nb, 0, 0, o);
      out = nb;
      cap *= 2;
    }
    out[o] = c0;
    out[o + 1] = c1;
    out[o + 2] = 32;
    if (valid) {
      out[o + 3] = 86; // V
      out[o + 4] = 65; // A
      out[o + 5] = 76; // L
      out[o + 6] = 73; // I
      out[o + 7] = 68; // D
      out[o + 8] = 10;
      o += 9;
    } else {
      out[o + 3] = 73; // I
      out[o + 4] = 78; // N
      out[o + 5] = 86; // V
      out[o + 6] = 65; // A
      out[o + 7] = 76; // L
      out[o + 8] = 73; // I
      out[o + 9] = 68; // D
      out[o + 10] = 10;
      o += 11;
    }
  }
  return out.subarray(0, o);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let name = null;
try {
  const names = fs.readdirSync(inDir);
  for (let k = 0; k < names.length; k++) {
    if (names[k].endsWith('.in')) { name = names[k]; break; }
  }
  if (name === null && names.length > 0) name = names[0];
} catch {
  name = null;
}

if (name === null) {
  // No mounted input (local sample check): read stdin, write stdout.
  const buf = fs.readFileSync(0);
  fs.writeFileSync(1, run(buf));
} else {
  const buf = fs.readFileSync(inDir + '/' + name);
  const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
  fs.writeFileSync(outDir + '/' + outName, run(buf));
}
