// Top-10 word frequency: one pass over the raw bytes, no string per word.
//
// Words of up to three letters are counted in a flat array indexed by
// their letters. Longer words go into an open-addressing hash table that
// stores (start, length, count) into the input buffer and confirms every
// probe by comparing the actual bytes, so hash collisions can never
// merge two different words. The best ten are then picked by scanning
// the distinct entries once, comparing bytes only on a count tie.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
const buf = readFileSync(join(inDir, name));
const n = buf.length;

// Short words: 26 + 26^2 + 26^3 slots, first-occurrence offset kept so
// every entry can be compared and printed straight from the buffer.
const SHORT = 26 + 676 + 17576;
const shortCount = new Int32Array(SHORT);
const shortStart = new Int32Array(SHORT);
const shortSeen = [];

// Long words: power-of-two table, linear probing, grows at 70% load.
let cap = 1 << 15;
while (cap < n >> 4 && cap < 1 << 19) cap <<= 1;
let mask = cap - 1;
let starts = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let counts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let distinct = 0;
const slots = [];

function grow() {
  const oldStarts = starts, oldLens = lens, oldCounts = counts, oldHashes = hashes;
  cap <<= 1;
  mask = cap - 1;
  starts = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap);
  counts = new Int32Array(cap);
  hashes = new Int32Array(cap);
  slots.length = 0;
  for (let i = 0; i < oldStarts.length; i++) {
    const s = oldStarts[i];
    if (s < 0) continue;
    let j = oldHashes[i] & mask;
    while (starts[j] >= 0) j = (j + 1) & mask;
    starts[j] = s;
    lens[j] = oldLens[i];
    counts[j] = oldCounts[i];
    hashes[j] = oldHashes[i];
    slots.push(j);
  }
}

let i = 0;
while (i < n) {
  let b = buf[i];
  if (b < 97 || b > 122) { i++; continue; }
  const start = i;
  // Hashing is deferred until a fourth letter shows up: short words
  // never touch the table, so their bytes are not hashed at all.
  let h = 0;
  let c0 = b - 97, c1 = 0, c2 = 0, len = 0;
  while (i < n) {
    b = buf[i];
    if (b < 97 || b > 122) break;
    if (len === 1) c1 = b - 97;
    else if (len === 2) c2 = b - 97;
    else if (len === 3) {
      h = 0x811c9dc5 | 0;
      h = Math.imul(h ^ (c0 + 97), 0x01000193);
      h = Math.imul(h ^ (c1 + 97), 0x01000193);
      h = Math.imul(h ^ (c2 + 97), 0x01000193);
      h = Math.imul(h ^ b, 0x01000193);
    } else if (len > 3) h = Math.imul(h ^ b, 0x01000193);
    len++;
    i++;
  }
  if (len <= 3) {
    const idx = len === 1 ? c0
      : len === 2 ? 26 + c0 * 26 + c1
      : 702 + (c0 * 26 + c1) * 26 + c2;
    if (shortCount[idx] === 0) {
      shortStart[idx] = start;
      shortSeen.push(idx);
    }
    shortCount[idx]++;
    continue;
  }
  if (distinct * 10 >= cap * 7) grow();
  let j = h & mask;
  for (;;) {
    const s = starts[j];
    if (s < 0) {
      starts[j] = start;
      lens[j] = len;
      counts[j] = 1;
      hashes[j] = h;
      slots.push(j);
      distinct++;
      break;
    }
    if (hashes[j] === h && lens[j] === len) {
      let k = 0;
      while (k < len && buf[s + k] === buf[start + k]) k++;
      if (k === len) { counts[j]++; break; }
    }
    j = (j + 1) & mask;
  }
}

// Byte-order comparison of two buffer slices; a prefix sorts first.
function lexCmp(aStart, aLen, bStart, bLen) {
  const m = aLen < bLen ? aLen : bLen;
  for (let k = 0; k < m; k++) {
    const d = buf[aStart + k] - buf[bStart + k];
    if (d !== 0) return d;
  }
  return aLen - bLen;
}

// Keep the best ten, sorted by count descending then word ascending.
const top = []; // [count, start, len]
function consider(count, start, len) {
  const size = top.length;
  if (size === 10) {
    const worst = top[9];
    if (count < worst[0]) return;
    if (count === worst[0] && lexCmp(start, len, worst[1], worst[2]) >= 0) return;
  }
  let pos = size < 10 ? size : 9;
  while (pos > 0) {
    const prev = top[pos - 1];
    if (prev[0] > count) break;
    if (prev[0] === count && lexCmp(prev[1], prev[2], start, len) < 0) break;
    pos--;
  }
  top.splice(pos, 0, [count, start, len]);
  if (top.length > 10) top.length = 10;
}

for (let s = 0; s < shortSeen.length; s++) {
  const idx = shortSeen[s];
  const len = idx < 26 ? 1 : idx < 702 ? 2 : 3;
  consider(shortCount[idx], shortStart[idx], len);
}
for (let s = 0; s < slots.length; s++) {
  const j = slots[s];
  consider(counts[j], starts[j], lens[j]);
}

let out = "";
for (const [count, start, len] of top) {
  out += buf.toString("latin1", start, start + len) + " " + count + "\n";
}
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, name.slice(0, -3) + ".out"), out);
