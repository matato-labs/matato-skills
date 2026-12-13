import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { checks, rank, skills, type Review, type Trial } from "./score.ts";
const rows = skills.flatMap((skill, i) =>
  Object.keys(checks).map((id): Trial => ({
    skill,
    id,
    question: "Question",
    answer: "Answer",
    model: "test",
    revision: "test",
    pi: "test",
    file: "test",
    facts: 4,
    language: 4,
    reading: 4,
    note: "All checks passed",
    usage: {
      input: 10,
      output: 10,
      cacheRead: i * 20,
      cacheWrite: 0,
      totalTokens: 20 * (i + 1),
      cost: { total: i + 1 },
    },
  })),
);
test("efficiency and price each contribute ten points relative to the lowest total", () => {
  const result = rank(rows);
  expect(result[0].score).toBe(100);
  expect(result[1].score).toBe(90);
  expect(result[1].tokens).toBe(120);
  expect(rank([...rows].reverse())).toEqual(result);
});
test("incomplete comparisons or missing prices do not produce a winner", () => {
  expect(() => rank(rows.slice(1))).toThrow("Missing");
  expect(() => rank([...rows, rows[0]])).toThrow("duplicate");
  const first = rows[0];
  for (const usage of [
    { ...first.usage, cost: { total: 0 } },
    { ...first.usage, totalTokens: 0 },
  ]) {
    expect(() => rank([{ ...first, usage }, ...rows.slice(1)])).toThrow(
      "Missing token or price data",
    );
  }
});

test("both reports name and highlight all tied leaders", () => {
  const dir = mkdtempSync(join(import.meta.dir, "sample"));
  try {
    const reviews: Record<string, Review> = {};
    for (const row of rows) {
      const { facts, language, reading, note, ...result } = row;
      if (row.skill === "explain") result.usage = rows[0].usage;
      const raw = JSON.stringify(result);
      writeFileSync(join(dir, `${row.id}.${row.skill}.json`), raw);
      const hash = new Bun.CryptoHasher("sha256").update(raw).digest("hex");
      reviews[hash] = { facts, language, reading, note };
    }
    writeFileSync(join(dir, "reviews.json"), JSON.stringify(reviews));
    writeFileSync(join(dir, "verdict.txt"), "Test verdict");
    const run = Bun.spawnSync([
      process.execPath,
      join(import.meta.dir, "report.ts"),
      dir,
    ]);
    expect(run.exitCode).toBe(0);
    for (const file of ["summary.html", "report.html"]) {
      const html = readFileSync(join(dir, file), "utf8");
      expect(html).toContain("<h2>Tied for first: understand, explain</h2>");
      expect(html.match(/class="bar leader"/g)).toHaveLength(2);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
