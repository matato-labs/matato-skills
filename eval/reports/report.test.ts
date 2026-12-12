import { describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dump, temporary } from "../runtime.ts";
import { blind, reveal } from "./blind.ts";
import type { Review } from "./testReview.ts";
import { writeReport } from "./report.ts";

function save(
  dir: string,
  day: number,
  {
    model = "example/model",
    complete = true,
  }: { model?: string; complete?: boolean } = {},
) {
  const path = join(dir, "trial" + day);
  mkdirSync(path);
  dump(join(path, "manifest.json"), {
    startedAt: "2026-01-0" + day + "T09:00:00Z",
    skill: "coding",
    skillSha256: "version" + day,
    projects: { first: "abc" },
    model,
    thinking: "medium",
    protocol: "fixed",
    versions: { bun: "1" },
  });
  const arm = (score: number) => ({
    score,
    possible: 2,
    usage: { tokens: score * 300, turns: 2, provider: "example", model },
    details: { checks: { lookup: true }, fixed: { pass: true } },
  });
  if (complete)
    dump(join(path, "scores.json"), {
      first: { baseline: arm(1), skill: arm(2) },
    });
  return path;
}
describe("Offline comparison", () => {
  test("blind assessments follow the code, not the presentation order or cost", () =>
    temporary((dir) => {
      dump(join(dir, "manifest.json"), {
        skill: "testing-quality",
        model: "model",
        thinking: "medium",
        projects: { globs: "abc" },
      });
      const details = {
        correctImplementation: { pass: true },
        alternative: { pass: true },
        labels: ["Root escape"],
        mutants: [{ pass: false, stage: "run" }],
      };
      const score = {
        score: 1,
        possible: 1,
        usage: { turns: 1, tokens: 40, costUsd: 0.125 },
        details,
      };
      dump(join(dir, "scores.json"), {
        globs: { baseline: score, skill: score },
      });
      for (const arm of ["skill", "baseline"]) {
        const path = join(dir, "globs", arm);
        mkdirSync(path, { recursive: true });
        writeFileSync(join(path, "task.txt"), "Test paths");
        dump(join(path, "submission.json"), {
          artifact: arm === "baseline" ? "first test" : "second test",
          usage: { tokens: 90 },
        });
        dump(join(path, "changes.json"), [
          {
            file: "scenario.rs",
            role: "test",
            added: 5,
            removed: 1,
            patch: "+assert!",
          },
        ]);
      }
      const input = blind(dir);
      expect(JSON.stringify(input)).not.toMatch(/baseline|skill|tokens/);
      const assess = (test: string): Review => ({
        covered: test === "first test" ? [1, 2] : [2],
        focus: "direct",
        redundancy: "none",
        evidence: test + " <review>",
      });
      const [a, b] = input.globs.tests;
      reveal(dir, { globs: [assess(a), assess(b)] });
      const html = readFileSync(writeReport(dir), "utf8");
      expect(html).toContain("No skill.</strong> first test &lt;review&gt;");
      expect(html).toContain("2 / 4</td><td>1 / 4");
      expect(html).toContain("Detect: Root escape");
      expect(html).toContain("0.125");
      expect(html).toContain("test lines added");
      expect(html).toContain("1/1 (100.0%)");
      expect(() => reveal(dir, { globs: [assess(a), assess(b)] })).toThrow();
    }));
  test("only complete earlier runs with the same conditions enter history, even after skill changes", () =>
    temporary((dir) => {
      save(dir, 1);
      save(dir, 2, { model: "other/model" });
      save(dir, 3, { complete: false });
      save(dir, 5);
      const current = save(dir, 4);
      const html = readFileSync(writeReport(current), "utf8");
      expect(html).toContain("With skill leads");
      expect(html).toContain("version1");
      expect(html).not.toMatch(/version[235]/);
      expect(html).toContain("version4");
      expect(html).toContain("Skill revisions");
      expect(html).toContain("With skill minus no skill: +1, +1");
      expect(html).toContain("npm run eval -- replay");
      expect(html).toContain("300 more tokens");
    }));
  test("an interrupted pair has no verdict", () =>
    temporary((dir) => {
      const html = readFileSync(
        writeReport(save(dir, 1, { complete: false })),
        "utf8",
      );
      expect(html).toContain("Not scored: first");
      expect(html).not.toContain("Equal scores");
    }));
  test("untrusted review and diff text are inert and do not change scores", () =>
    temporary((dir) => {
      const current = save(dir, 1);
      const payload = "<script>alert(1)</script>";
      writeFileSync(join(current, "review.txt"), payload);
      for (const arm of ["skill", "baseline"]) {
        const folder = join(current, "first", arm);
        mkdirSync(folder, { recursive: true });
        dump(join(folder, "changes.json"), [
          {
            file: "name.kt",
            role: "test",
            added: 1,
            removed: 0,
            patch: "+" + payload,
          },
        ]);
      }
      const file = writeReport(current);
      const html = readFileSync(file, "utf8");
      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;");
      expect(html).toContain("Identical patch");
      expect(readFileSync(writeReport(current), "utf8")).toBe(html);
    }));
});
