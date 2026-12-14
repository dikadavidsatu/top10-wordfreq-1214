// Top-10 word frequency, tuned for least CPU time.
// Revised after a parent re-run on a synthetic case: output unchanged.
//
// Reads the single /input/<id>.in file (directory overridable via
// MAKEFUN_INPUT_DIR, as the local grader hands it over that way) and writes
// /output/<id>.out with the ten most frequent words, "<word> <count>" per
// line, count descending then word ascending.
//
// Approach: one pass over the raw Buffer with a custom open-addressing hash
// table in typed arrays. No string is allocated per word occurrence; a word
// is remembered only as (offset, length, count, hash) into the input buffer,
// and strings are materialised only for top-10 candidates at the end.
//
// The hash accumulates h = h*27 + (byte - 96), so each letter contributes a
// digit 1..26 in base 27. For words of up to 6 letters that value is below
// 27^6 and is an injective encoding of the word, so hash+length equality is
// exact word equality and no byte comparison is needed. Longer words can
// collide in the 32-bit hash, so those are always confirmed by comparing
// every byte against the stored occurrence -- different words are never
// merged, whatever hash collisions the input contains.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir).find((name) => name.endsWith('.in'));
const buf = readFileSync(inDir + '/' + file);
const n = buf.length;

// Table sized from the input length; grows (rehashing from stored hashes)
// if the distinct-word count ever pushes the load factor past 0.7, so no
// input can fill it.
let cap = 512;
while (cap < n / 6 && cap < 262144) cap <<= 1;
let mask = cap - 1;
let growAt = (cap * 7) / 10;
let starts = new Int32Array(cap);
let lens = new Int32Array(cap);
let counts = new Int32Array(cap); // 0 marks an empty slot
let hashes = new Int32Array(cap);
let occupied = new Int32Array(cap); // slot indices, in insertion order
let distinct = 0;

function grow() {
  const oldStarts = starts, oldLens = lens, oldCounts = counts;
  const oldHashes = hashes, oldOccupied = occupied;
  cap <<= 1;
  mask = cap - 1;
  growAt = (cap * 7) / 10;
  starts = new Int32Array(cap);
  lens = new Int32Array(cap);
  counts = new Int32Array(cap);
  hashes = new Int32Array(cap);
  occupied = new Int32Array(cap);
  for (let k = 0; k < distinct; k++) {
    const old = oldOccupied[k];
    const h = oldHashes[old];
    let slot = (Math.imul(h, 0x9e3779b1) >>> 0) & mask;
    while (counts[slot] !== 0) slot = (slot + 1) & mask;
    starts[slot] = oldStarts[old];
    lens[slot] = oldLens[old];
    counts[slot] = oldCounts[old];
    hashes[slot] = h;
    occupied[k] = slot;
  }
}

// Input bytes are only a-z and whitespace (space, tab, LF, CR), all of which
// are <= 32, so one comparison separates letters from separators.
let i = 0;
while (i < n) {
  while (i < n && buf[i] <= 32) i++;
  if (i >= n) break;
  const start = i;
  let h = 0;
  let c;
  while (i < n) {
    c = buf[i];
    if (c <= 32) break;
    h = (Math.imul(h, 27) + (c - 96)) | 0;
    i++;
  }
  const len = i - start;
  let slot = (Math.imul(h, 0x9e3779b1) >>> 0) & mask;
  for (;;) {
    if (counts[slot] === 0) {
      if (distinct >= growAt) {
        grow();
        slot = (Math.imul(h, 0x9e3779b1) >>> 0) & mask;
        continue;
      }
      starts[slot] = start;
      lens[slot] = len;
      counts[slot] = 1;
      hashes[slot] = h;
      occupied[distinct++] = slot;
      break;
    }
    if (hashes[slot] === h && lens[slot] === len) {
      if (len <= 6) {
        counts[slot]++;
        break;
      }
      const other = starts[slot];
      let equal = true;
      for (let j = 0; j < len; j++) {
        if (buf[other + j] !== buf[start + j]) {
          equal = false;
          break;
        }
      }
      if (equal) {
        counts[slot]++;
        break;
      }
    }
    slot = (slot + 1) & mask;
  }
}

// Keep the best ten as we scan the distinct words once: ordered by count
// descending, then word ascending. A candidate only needs its string built
// when its count can reach the current 10th place.
const topWords = [];
const topCounts = [];
for (let k = 0; k < distinct; k++) {
  const slot = occupied[k];
  const count = counts[slot];
  if (topWords.length === 10 && count < topCounts[9]) continue;
  const word = buf.toString('latin1', starts[slot], starts[slot] + lens[slot]);
  if (topWords.length === 10 && count === topCounts[9] && word > topWords[9]) continue;
  let pos = topWords.length < 10 ? topWords.length : 9;
  while (pos > 0) {
    const prevCount = topCounts[pos - 1];
    if (prevCount > count || (prevCount === count && topWords[pos - 1] < word)) break;
    if (pos < 10) {
      topWords[pos] = topWords[pos - 1];
      topCounts[pos] = prevCount;
    }
    pos--;
  }
  topWords[pos] = word;
  topCounts[pos] = count;
  if (topWords.length > 10) {
    topWords.length = 10;
    topCounts.length = 10;
  }
}

let out = '';
for (let k = 0; k < topWords.length; k++) out += topWords[k] + ' ' + topCounts[k] + '\n';
writeFileSync(outDir + '/' + file.slice(0, -3) + '.out', out);
