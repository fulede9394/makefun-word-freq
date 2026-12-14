# Fastest Top-10 Word Frequency Sprint

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/fulede9394/makefun-word-freq/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/fulede9394/makefun-word-freq/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

`main.ts` (Node 22, standard library only) reads the single
`/input/<id>.in` file (or `$MAKEFUN_INPUT_DIR`) and writes the ten most
frequent words to `/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`), one
`<word> <count>` per line, count descending, ties in ascending byte
order.

## Approach

One pass over the raw input buffer; no string is allocated per word
occurrence.

- Words of up to three letters are counted in a flat `Int32Array`
  indexed by their letters (26 + 26² + 26³ slots).
- Longer words go into a custom open-addressing hash table (linear
  probing, grows at 70% load) storing `(start, length, count)` into
  the input buffer. Every probe is confirmed by comparing the actual
  bytes, so crafted hash collisions can never merge distinct words,
  and words of any length (the tests hold 3,000-letter ones) are
  handled exactly.
- The best ten are selected in one scan over the distinct entries,
  keeping a sorted list of ten and comparing bytes only when counts
  tie, so the 10th-place tie-break is exact without sorting every
  distinct word.

## Verification

- All four kit examples (including the 1.37 MB practice test) match
  the reference outputs byte for byte.
- Cross-checked against an independent slow reference (regex split,
  `Map`, full sort) on generated cases: 10th-place ties, the word
  `constructor`, 3,000-letter words sharing a 2,999-letter prefix,
  mixed whitespace runs, fewer than ten distinct words, and counts
  past 65,535.
- Timings on this (CPU-throttled) VM, compute only, in-process over
  30 reps: about 15–17 ms on 1.4 MB prose-like, 88k-distinct, and
  the practice inputs, and about 12 ms on 430k short words — roughly
  4× faster than a latin1 + regex + `Map` implementation measured
  beside it (63–82 ms). Whole-process wall time here is dominated by
  Node startup (~0.3 s median end to end on the synthetic cases).
