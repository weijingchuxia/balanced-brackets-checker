// Balanced brackets checker — single-pass byte scan.
//
// For each line of the input file, writes "true" if every bracket opened
// on that line is closed later on the same line, in reverse order of
// opening, and "false" otherwise. Only the six characters ( ) [ ] { }
// count; every other byte is ignored.
//
// Contract (make.fun program/v1): the program gets no argument and reads
// the only *.in file in MAKEFUN_INPUT_DIR (or /input), writing <id>.out
// to MAKEFUN_OUTPUT_DIR (or /output). A line ends at an LF and nowhere
// else: the file ends with an LF, an empty line may stand anywhere, and
// a file ending in two LFs has an empty last line. No CR occurs.
//
// The scan works on raw bytes: in UTF-8 no multi-byte sequence contains
// a bracket byte, so byte equality is exactly character equality for the
// six brackets, and BOM, NUL, control characters (VT, FF, U+0085,
// U+2028, U+2029) and emoji are ignored by construction. An explicit
// stack (no recursion) handles the deepest nests the rules allow.

import * as fs from "node:fs";
import * as path from "node:path";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const names = fs
  .readdirSync(inputDir)
  .filter((name) => name.endsWith(".in"));
if (names.length !== 1) {
  // The brief guarantees exactly one .in file; fail loudly instead of
  // silently guessing, so a bad setup is diagnosable from stderr.
  console.error(
    `expected exactly one .in file in ${inputDir}, found ${names.length}`,
  );
  process.exit(1);
}
const id = names[0].slice(0, -".in".length);
const buf = fs.readFileSync(path.join(inputDir, names[0]));

// Stack of expected closers, as byte values. `depth` is its height.
const stack: number[] = [];
let depth = 0;
let ok = true;
const out: string[] = [];

for (let i = 0; i < buf.length; i++) {
  const b = buf[i];
  if (b === 0x0a) {
    // LF ends the line. The line is balanced only if nothing is left
    // open and no mismatch was seen on it.
    out.push(depth === 0 && ok ? "true\n" : "false\n");
    depth = 0;
    ok = true;
  } else if (ok) {
    if (b === 0x28) {
      stack[depth++] = 0x29; // ( expects )
    } else if (b === 0x5b) {
      stack[depth++] = 0x5d; // [ expects ]
    } else if (b === 0x7b) {
      stack[depth++] = 0x7d; // { expects }
    } else if (b === 0x29 || b === 0x5d || b === 0x7d) {
      // A closer must match the most recent opener.
      if (depth === 0 || stack[depth - 1] !== b) {
        ok = false;
      } else {
        depth--;
      }
    }
    // Every other byte is ignored entirely.
  }
  // Once a line is doomed, its remaining brackets cannot change the
  // verdict; only the LF that ends it still matters.
}

// The brief promises a trailing LF, so this runs only on a file that
// breaks that promise; the trailing partial line still gets a verdict.
if (buf.length > 0 && buf[buf.length - 1] !== 0x0a) {
  out.push(depth === 0 && ok ? "true\n" : "false\n");
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, `${id}.out`), out.join(""));
