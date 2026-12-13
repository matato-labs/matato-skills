import { expect, test } from "bun:test";
import { checks, rank, skills, type Trial } from "./score.ts";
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
  expect(() =>
    rank(
      rows.map((row) => ({
        ...row,
        usage: { ...row.usage, cost: { total: 0 } },
      })),
    ),
  ).toThrow("price");
});
