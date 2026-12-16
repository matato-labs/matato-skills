import { expect, test } from "bun:test";
import { render } from "../../skills/bdd-view/scripts/render.ts";
import { cases, type Size } from "./fixture.ts";
import { score } from "./score.ts";

function reference(size: Size) {
  return cases(size).map(
    ({ name, production, bdd, source, feature, steps, files, outcomes }) => {
      const line = (file: string, n: number) => files[file].split("\n")[n - 1];
      const terms = [
        {
          production,
          bdd,
          status: "alias",
          source: `${source}:1`,
          evidence: `${feature}:3 ${steps}:5`,
          note: "Same credential",
        },
      ];
      const scenarios = outcomes.map(
        ({ code, status, line: n, example, assertion }) => {
          expect(line(source, n)).toContain(`return "${code}"`);
          if (status === "covered") {
            expect(line(feature, example)).toContain(code);
            expect(line(steps, assertion)).toContain("assert.equal");
          } else if (status === "uncertain") {
            expect(line(steps, assertion)).toContain("pending");
          } else if (assertion) {
            expect(line(steps, assertion)).toContain("assert.ok");
          } else {
            expect(files[feature]).not.toContain(code);
          }
          return {
            path: [code],
            outcome: code,
            status,
            source: `${source}:${n}`,
            evidence: example
              ? `${feature}:${example} ${steps}:${assertion}`
              : feature,
            note: "Calibration",
          };
        },
      );
      return { name, terms, scenarios };
    },
  );
}

const html = (models: ReturnType<typeof reference>) =>
  render(JSON.stringify({ title: "Admission", scope: "Repository", models }));

test("large calibration includes shared probes, rare assertions and all citations", () => {
  const result = score(html(reference("large")), "large");
  expect(result.outcomes.verified).toBe(2560);
  expect(result.aliases.verified).toBe(512);
  expect(result.sharedOutcomes.verified).toBe(30);
  expect(result.gaps.verified).toBe(1024);
  expect(result.exceptions.verified).toBe(5);
  expect(result.issues).toEqual([]);
});

test("a complete small report misses most of the large repository", () => {
  const report = html(reference("small"));
  expect(score(report, "small").issues).toEqual([]);
  const result = score(report, "large");
  expect(result.outcomes.missing).toBe(2530);
  expect(result.sharedOutcomes.correctRecall).toBe(1);
  expect(result.aliases.missing).toBe(506);
});

test("distinguishes omissions, false coverage, duplicates, bad evidence and unknown results", () => {
  const models = reference("small");
  const { scenarios, terms } = models[0];
  scenarios[0].status = "covered";
  scenarios[1].evidence = "features/steps/Zone003.ts:120";
  scenarios[2].outcome = "Zone003Invented";
  scenarios.push({ ...scenarios[3], path: ["Duplicate"] });
  terms[0].status = "conflict";
  const result = score(html(models), "small");
  expect(result.outcomes).toMatchObject({
    found: 29,
    correct: 27,
    verified: 26,
    duplicates: 1,
    falseCoverage: 1,
  });
  expect(result.unmatched).toEqual(["Zone003Invented"]);
  expect(result.aliases.correct).toBe(5);
  expect(result.issues.map((row) => row.id)).toEqual([
    "Zone003ManualReview",
    "Zone003Expired",
    "Zone003Offline",
    "Zone003Denied",
    "Zone003Permit",
  ]);
});

test("does not score a missing or truncated report as a review", () => {
  expect(() => score("", "small")).toThrow();
  expect(() =>
    score(html(reference("small")).slice(0, -20), "small"),
  ).toThrow();
});
