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
const n = buf.length;
const out = [];

let pos = 0;
let letter0 = false;
let letter1 = false;
let v0 = 0;
let v1 = 0;
let d2 = 0;
let d3 = 0;
let c0 = 88;
let c1 = 88;
let bad = false;
let acc = 0;

function finishLine() {
  if (pos < 2 || !letter0 || !letter1) {
    out.push('XX INVALID');
    return;
  }
  const cc = String.fromCharCode(c0, c1);
  if (bad || pos < 15 || pos > 34) {
    out.push(cc + ' INVALID');
    return;
  }
  const head = ((v0 * 100 + v1) * 10 + d2) * 10 + d3;
  const total = (acc * 27 + head) % 97;
  out.push(cc + (total === 1 ? ' VALID' : ' INVALID'));
}

function resetLine() {
  pos = 0;
  letter0 = false;
  letter1 = false;
  v0 = 0;
  v1 = 0;
  d2 = 0;
  d3 = 0;
  c0 = 88;
  c1 = 88;
  bad = false;
  acc = 0;
}

let sawAny = false;
let lastWasLF = true;
for (let i = 0; i < n; i++) {
  const b = buf[i];
  if (b === 10) {
    finishLine();
    resetLine();
    sawAny = true;
    lastWasLF = true;
    continue;
  }
  lastWasLF = false;
  sawAny = true;
  if (b === 32) continue;

  let isDigit = false;
  let isLetter = false;
  let digitVal = 0;
  let letterVal = 0;
  let upper = b;
  if (b >= 48 && b <= 57) {
    isDigit = true;
    digitVal = b - 48;
  } else if (b >= 65 && b <= 90) {
    isLetter = true;
    letterVal = b - 55;
    upper = b;
  } else if (b >= 97 && b <= 122) {
    isLetter = true;
    letterVal = b - 87;
    upper = b - 32;
  }

  if (pos === 0) {
    if (isLetter) {
      letter0 = true;
      v0 = letterVal;
      c0 = upper;
    } else {
      bad = true;
    }
  } else if (pos === 1) {
    if (isLetter) {
      letter1 = true;
      v1 = letterVal;
      c1 = upper;
    } else {
      bad = true;
    }
  } else if (pos === 2) {
    if (isDigit) d2 = digitVal;
    else bad = true;
  } else if (pos === 3) {
    if (isDigit) d3 = digitVal;
    else bad = true;
  } else {
    if (isDigit) {
      acc = (acc * 10 + digitVal) % 97;
    } else if (isLetter) {
      acc = (acc * 100 + letterVal) % 97;
    } else {
      bad = true;
    }
  }
  pos++;
}
if (sawAny && !lastWasLF) {
  finishLine();
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, outputName), out.length ? out.join('\n') + '\n' : '');
