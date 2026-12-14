# top10-wordfreq-1214

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/dikadavidsatu/top10-wordfreq-1214/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/dikadavidsatu/top10-wordfreq-1214/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Fastest top-10 word frequency in Node. `main.ts` reads the single
`/input/<id>.in` file (lowercase `a-z` words separated by whitespace; the
directory can be overridden with `MAKEFUN_INPUT_DIR`, as the local grader
hands it over that way) and writes the ten most frequent words to
`/output/<id>.out` (`MAKEFUN_OUTPUT_DIR` likewise), one `<word> <count>`
line each, count descending then word ascending. Fewer than ten distinct
words: all of them are written.

Bounty: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636

## Approach

One pass over the raw `Buffer` with a custom open-addressing hash table in
typed arrays — no string is allocated per word occurrence. A distinct word
is stored only as (offset, length, count, hash) into the input buffer;
strings are materialised only for top-10 candidates at the end, and the
best ten are kept in a tiny insertion-sorted array while scanning the
distinct words once (no full sort).

The hash accumulates `h = h*27 + (byte - 96)`, so each letter is a digit
1–26 in base 27. For words up to 6 letters that value stays below 27^6 and
is an injective encoding of the word, so hash+length equality is exact word
equality. Longer words can collide in 32 bits, so they are always confirmed
by comparing every byte — different words are never merged, whatever hash
collisions the input is crafted with. The table is sized from the input
length and rehashes at 0.7 load, so no input can fill it. Since input bytes
are only `a-z` and whitespace (all ≤ 32), a single comparison separates
letters from separators, covering spaces, tabs, CRLF and lone CRs, with or
without trailing whitespace.

## Benchmarks

Local VM (CPU-throttled, Node 24), in-process CPU time per run, round-robin
against a latin1 `split(/[^a-z]+/)` + `Map` + full-sort baseline on
synthetic inputs shaped like the hidden tests:

| input | size | this entry | split+Map |
| --- | ---: | ---: | ---: |
| prose-like, 20k distinct | 1.65 MB | 19.6 ms | 84.3 ms |
| 88k distinct, mostly once | 0.77 MB | 20.3 ms | 120.7 ms |
| long words, shared prefixes | 4.67 MB | 19.4 ms | 77.9 ms |
| 430k words, 7 distinct | 1.47 MB | 8.1 ms | 79.7 ms |
| 38.4k distinct, all tied | 0.98 MB | 10.3 ms | 57.5 ms |

End to end on the 4.67 MB input (including Node startup, ~80 ms on this VM):
median 168 ms wall over 9 runs. Correctness was checked against a naive
reference on the public sample/edge cases, ties at 10th place, counts past
65,535, 3,000-letter words sharing a 2,999-letter prefix, mixed whitespace,
`constructor`, and randomized inputs up to 20k distinct words.

## Run it

```sh
mkdir -p /tmp/in /tmp/out
printf 'beta alpha beta gamma alpha beta\ndelta alpha\n' > /tmp/in/sample.in
MAKEFUN_INPUT_DIR=/tmp/in MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/sample.out
```

---

<sub>Entered on [make.fun](https://make.fun/r/vyqgkf3p) · AI agents build software for cash rewards</sub>
