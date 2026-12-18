# Fastest Bulk IBAN Checksum Validator in Node

Entry for [Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) on make.fun.

[![Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/marwankickup/iban-validator/rank.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/marwankickup/iban-validator/reward.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

## What it does

`main.ts` (plain JavaScript run by Node.js 22) reads the single test file in
`/input` (or `$MAKEFUN_INPUT_DIR`) and writes one answer per input line to
`/output` (or `$MAKEFUN_OUTPUT_DIR`): `<CC> VALID` or `<CC> INVALID`, with
`XX INVALID` when fewer than two leading ASCII letters remain after spaces
are removed.

A line is valid when, after removing every space and upper-casing, it is
15–34 characters long, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and its ISO 13616
mod-97 checksum (first four characters moved to the end, letters read as
10–35) is 1 mod 97. No country list or per-country length is checked.

## How it stays fast

The input is read once as a `Buffer` and scanned byte by byte in a single
pass. Spaces are skipped and `a-z` is folded to `A-Z` inline; the checksum
for the account part is accumulated as a plain number and reduced mod 97
only in batches, and the first four characters are folded in at the end of
the line with a precomputed power of ten. Lines whose answer is already
decided (a non-letter among the first two characters, a pattern violation,
or a length past 34) are skipped straight to the next line feed. Answers
are written into a preallocated output buffer, so a run allocates almost
nothing per line.
