import { expect, test } from "bun:test";
import { render } from "./render.ts";

const cell = {
  status: "gap",
  outcome: "Pending",
  source: "orders.ts:4",
  evidence: "orders.feature:9",
  note: "Retry once",
};
const model = {
  name: "Refund",
  axis: "Order",
  columns: ["Timeout"],
  rows: [{ state: "Paid", cells: [cell] }],
};
const report = { title: "Orders", scope: "Local", models: [model] };

test("maps each combination to a unique evidence panel and counts verdicts separately", () => {
  const statuses = ["gap", "covered", "unreachable", "uncertain"];
  const rows = statuses.map((status) => ({
    state: status,
    cells: [{ ...cell, status }],
  }));
  const html = render(
    JSON.stringify({
      ...report,
      models: [model, { ...model, name: "Cancel", rows }],
    }),
  );
  expect(html).toContain("All cells <b>5");
  expect(html).toContain("Gaps <b>2");
  expect(html).toContain("Covered <b>1");
  expect(html).toContain("Unreachable <b>1");
  expect(html).toContain("Uncertain <b>1");
  const controls = Array.from(
    html.matchAll(/aria-controls="([^"]+)"/g),
    (match) => match[1],
  );
  expect(new Set(controls).size).toBe(5);
  for (const id of controls)
    expect(html).toContain(`<aside id="${id}" hidden>`);
  expect(html).toContain("Paid × Timeout → Pending");
  expect(html).toContain(cell.evidence);
});

test("preserves multiline scenarios and indented evidence", () => {
  const note = "Given no stock\n  When I order\n  Then reject";
  const evidence = "Examples:\n  | stock |\n  | 0     |";
  const rows = [{ state: "Paid", cells: [{ ...cell, note, evidence }] }];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, rows }] }),
  );
  expect(html).toContain(`${note}</p>`);
  expect(html).toContain(`<div>${evidence}</div>`);
  expect(html).toContain("white-space: pre-wrap");
});

test("rejects incomplete or ambiguous matrices instead of guessing coverage", () => {
  for (const change of [
    { columns: ["Timeout", "Offline"] },
    { columns: ["A", "A"], rows: [{ state: "Paid", cells: [cell, cell] }] },
    { rows: [...model.rows, ...model.rows] },
    { rows: [] },
    { rows: [{ state: "Paid", cells: [{ ...cell, source: " " }] }] },
  ]) {
    expect(() =>
      render(JSON.stringify({ ...report, models: [{ ...model, ...change }] })),
    ).toThrow();
  }
});

test("renders untrusted evidence as text and omits unused filters", () => {
  const rows = [
    {
      state: "Paid",
      cells: [{ ...cell, note: "<script>bad()</script> & {{scope}}" }],
    },
  ];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, rows }] }),
  );
  expect(html).toContain("&lt;script&gt;bad()&lt;/script&gt; &amp; {{scope}}");
  expect(html).not.toContain('value="uncertain"');
});
