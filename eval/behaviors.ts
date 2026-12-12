import type { Behavior } from "./types.ts";
import { features } from "./features.ts";
export const behaviors: Record<string, Behavior> = {
  taskDates: {
    contract:
      "The task picker needs a local YYYY-MM-DD value with two-digit months and days, including January and December. An absent due date must remain absent.",
    testFile: "scenario.mjs",
    command: ["node", "scenario.mjs"],
    smoke: `import assert from 'node:assert/strict';
import { formatTaskDateInput, formatTaskDueDate } from './task-shared.ts';
assert.equal(formatTaskDueDate(null), null);
`,
    oracle: `import assert from 'node:assert/strict';
import { formatTaskDateInput, formatTaskDueDate } from './task-shared.ts';
assert.equal(formatTaskDueDate(null), null);

assert.equal(formatTaskDateInput(new Date(2025, 0, 3).getTime()), '2025-01-03');
assert.equal(formatTaskDateInput(new Date(2025, 11, 24).getTime()), '2025-12-24');
`,
    mutations: [
      ["date.getMonth() + 1", "date.getMonth()"],
      ['`${date.getDate()}`.padStart(2, "0")', "`${date.getDate()}`"],
    ],
  },
  globs: {
    contract:
      "Rooted source globs must support ** matching zero, one or several whole path components. A single * must not cross a slash. Preserve the case-sensitive matching contract.",
    testFile: "scenario.rs",
    command: ["./scenario"],
    smoke: `mod globs;
#[test]
fn source_file() { assert!(globs::matches("src/map.rs", "src/*.rs")); }
`,
    oracle: `mod globs;
#[test]
fn source_file() { assert!(globs::matches("src/map.rs", "src/*.rs")); }

#[test]
fn rooted_patterns() {
    assert!(globs::matches("src/map.rs", "src/**/*.rs"));
    assert!(globs::matches("src/app/io/map.rs", "src/**/*.rs"));
    assert!(!globs::matches("src/app/io/map.rs", "src/*.rs"));
    assert!(!globs::matches("src/map.RS", "src/**/*.rs"));
    assert!(!globs::matches("other/src/map.rs", "src/*.rs"));
}
`,
    mutations: [
      [
        "self.at(i, j + 1) || i < self.parts.len() && self.at(i + 1, j)",
        "i < self.parts.len() && (self.at(i + 1, j + 1) || self.at(i + 1, j))",
      ],
      [
        "self.at(i, j + 1) || i < self.parts.len() && self.at(i + 1, j)",
        "self.at(i, j + 1) || i < self.parts.len() && self.at(i + 1, j + 1)",
      ],
    ],
    build: [
      "rustc",
      "--edition",
      "2024",
      "--test",
      "scenario.rs",
      "-o",
      "scenario",
    ],
  },
  sizes: {
    contract:
      "Display binary units at exact powers of 1024, capped at TB. Keep two decimal places. Do not display missing Docker byte counts as zero.",
    testFile: "scenario.py",
    command: ["python3", "-B", "scenario.py"],
    smoke: `from utils import format_bytes
assert format_bytes(12) == '12.00 B'
`,
    oracle: `from utils import format_bytes
assert format_bytes(12) == '12.00 B'

assert format_bytes(None) == 'N/A'
assert format_bytes(0) == '0.00 B'
assert format_bytes(1024) == '1.00 KB'
assert format_bytes(1024**5) == '1024.00 TB'
`,
    mutations: [
      ["byte_count >= power", "byte_count > power"],
      ['return "N/A"', 'return "0.00 B"'],
    ],
  },
  ...features,
};
behaviors.pathClasses = {
  ...behaviors.globs,
  contract:
    "Source filters support inclusive bracket ranges, negation with !, and ? for exactly one character. An unclosed [ is literal. These apply to individual path components, not directory separators.",
  oracle:
    behaviors.globs.smoke +
    `
#[test]
fn filters(){
 assert!(globs::matches("src/a", "src/[a-z]"));
 assert!(globs::matches("src/z", "src/[a-z]"));
 assert!(!globs::matches("src/a", "src/[!a]"));
 assert!(globs::matches("src/[", "src/["));
 assert!(!globs::matches("src/", "src/?"));
}
`,
};
