import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Arm } from "../types.ts";
import { esc, arms } from "./codeComparison.ts";

// Explicit review criteria. Indices in testReview.json start at one.
export const outcomes: Record<string, Array<string>> = {
  taskDates: [
    "January with month and day padding",
    "December without rollover",
    "Absent due date remains absent",
    "Local day across a UTC date boundary",
  ],
  globs: [
    "Direct and nested recursive matches",
    "Single star cannot cross folders",
    "Root mismatch rejected",
    "Case mismatch rejected",
  ],
  pathClasses: [
    "Both endpoints and an outside value",
    "Negation admits and excludes",
    "Question mark consumes exactly one character",
    "Unclosed bracket is literal",
  ],
  producerCache: [
    "Shared identity in both lookup directions",
    "A miss can later resolve",
    "Warm-up serves both indexes without reads",
    "Invalidation clears both indexes",
  ],
  producerFlow: [
    "Publish uses a warm producer",
    "Mixed batch fetches only missing IDs",
    "Failed delete preserves cache and successful delete permits recreation",
    "An open route sends the message to dead letters",
  ],
  channelFlow: [
    "Warm strict lookups reject bad keys without reads",
    "Added route becomes usable",
    "Both delete paths clear cached entries",
    "Both close paths restore publishing and preserve other open routes",
  ],
};
export type Review = {
  covered: Array<number>;
  focus: "direct" | "mixed" | "indirect";
  redundancy: "none" | "some" | "high";
  evidence: string;
};
type Reviews = Record<string, Record<Arm, Review>>;
export function reviews(dir: string): Reviews {
  const path = join(dir, "testReview.json");
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as Reviews)
    : {};
}
function table(rows: string) {
  return `<table><thead><tr><th>Reviewer assessment</th><th>No skill</th><th>With skill</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function row(name: string, cell: (arm: Arm) => string) {
  return `<tr><td>${esc(name)}</td><td>${esc(cell("baseline"))}</td><td>${esc(cell("skill"))}</td></tr>`;
}
export function reviewSummary(dir: string, done: Array<string>) {
  const data = reviews(dir);
  const keys = done.filter((k) => data[k] && outcomes[k]);
  if (!keys.length)
    return "<p>Business relevance and redundancy have not been reviewed.</p>";
  const total = keys.reduce((sum, k) => sum + outcomes[k].length, 0);
  const coverage = (arm: Arm) =>
    keys.reduce(
      (sum, k) =>
        sum +
        outcomes[k].filter((name, i) => data[k][arm].covered.includes(i + 1))
          .length,
      0,
    );
  const business = row("Outcomes asserted", (a) => `${coverage(a)} / ${total}`);
  const direct = row(
    "Direct business tests",
    (a) =>
      `${keys.filter((k) => data[k][a].focus === "direct").length} / ${keys.length}`,
  );
  const excess = row(
    "Cases with redundant testing",
    (a) =>
      `${keys.filter((k) => data[k][a].redundancy !== "none").length} / ${keys.length}`,
  );
  return `${table(business + direct + excess)}<p>Review of ${keys.length} paired cases. An outcome counts only when the test asserts the stated result. Repetition counts as excess only if it checks no distinct risk. These judgments do not affect the score.</p>`;
}
export function reviewDetail(dir: string, key: string) {
  const pair = reviews(dir)[key];
  if (!pair || !outcomes[key]) return "";
  const rows = outcomes[key]
    .map((name, i) =>
      row(name, (a) => (pair[a].covered.includes(i + 1) ? "Covered" : "Gap")),
    )
    .join("");
  return (
    table(
      rows +
        row("Business focus", (a) => pair[a].focus) +
        row("Redundancy", (a) => pair[a].redundancy),
    ) +
    (["baseline", "skill"] as const)
      .map(
        (a) => `<p><strong>${arms[a]}.</strong> ${esc(pair[a].evidence)}</p>`,
      )
      .join("")
  );
}
