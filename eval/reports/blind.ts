import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { outcomes, type Review } from "./testReview.ts";
import type { Submission, Arm } from "../types.ts";

// Sort by the submitted code alone so a reviewer sees neither the activation nor the usage.
function pair(dir: string, key: string) {
  const entry = (arm: Arm) => {
    const s = JSON.parse(
      readFileSync(join(dir, key, arm, "submission.json"), "utf8"),
    ) as Submission;
    const source = s.artifact ?? "";
    return {
      arm,
      source,
      hash: createHash("sha256").update(source).digest("hex"),
    };
  };
  return [entry("baseline"), entry("skill")].sort((a, b) =>
    a.hash.localeCompare(b.hash),
  );
}
function keysFor(dir: string) {
  const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as {
    skill: string;
    projects: Record<string, string>;
  };
  if (m.skill !== "testing-quality")
    throw new Error("Expected a testing-quality run");
  return Object.keys(outcomes).filter(
    (k) =>
      Object.hasOwn(m.projects, k) &&
      existsSync(join(dir, k, "baseline", "submission.json")) &&
      existsSync(join(dir, k, "skill", "submission.json")),
  );
}
export function blind(dir: string) {
  return Object.fromEntries(
    keysFor(dir).map((key) => [
      key,
      {
        task: readFileSync(join(dir, key, "baseline", "task.txt"), "utf8"),
        outcomes: outcomes[key],
        tests: pair(dir, key).map((p) => p.source),
      },
    ]),
  );
}
export function reveal(dir: string, ratings: Record<string, [Review, Review]>) {
  const review = Object.fromEntries(
    keysFor(dir).map((key) => {
      const values = ratings[key];
      if (!values || values.length !== 2)
        throw new Error("Expected two assessments for " + key);
      for (const value of values) {
        if (
          !value.evidence.trim() ||
          value.covered.some(
            (n) => !Number.isInteger(n) || n < 1 || n > outcomes[key].length,
          )
        )
          throw new Error("Missing evidence or invalid criterion for " + key);
      }
      return [
        key,
        Object.fromEntries(pair(dir, key).map((p, i) => [p.arm, values[i]])),
      ];
    }),
  );
  writeFileSync(
    join(dir, "testReview.json"),
    JSON.stringify(review, null, 2) + "\n",
    { flag: "wx" },
  );
}
if (import.meta.main) {
  const [directory, ratings] = process.argv.slice(2);
  if (!directory)
    throw new Error("Usage: bun eval/reports/blind.ts RUN_DIR [RATINGS_JSON]");
  const dir = resolve(directory);
  if (ratings) reveal(dir, JSON.parse(readFileSync(ratings, "utf8")));
  else console.log(JSON.stringify(blind(dir), null, 2));
}
