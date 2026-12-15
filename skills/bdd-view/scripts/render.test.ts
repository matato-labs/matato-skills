import { expect, test } from "bun:test";
import { render } from "./render.ts";

const branch = {
  when: "At capacity",
  then: "Reject",
  source: "orders.ts:5",
  evidence: "Only happy path in orders.feature:4",
  note: "Check the limit",
  status: "gap",
};
const flow = { name: "Inventory", entry: "Buy", branches: [branch] };
const report = { title: "Orders", scope: "Local", flows: [flow] };

test("counts outcomes across workflows, including repeated statuses", () => {
  const branches = ["covered", "uncertain", "gap"].map((status) => ({
    ...branch,
    status,
  }));
  const html = render(
    JSON.stringify({ ...report, flows: [flow, { ...flow, branches }] }),
  );
  expect(html).toContain("All branches <b>4");
  expect(html).toContain("Gaps <b>2");
  expect(html).toContain("Uncertain <b>1");
  expect(html).toContain("Covered <b>1");
  expect(html.match(/<details /g)).toHaveLength(4);
  expect(html).toContain(branch.evidence);
  expect(html).toContain(branch.source);
});

test("preserves multiline scenarios and indented evidence", () => {
  const note = "Given no stock\n  When I order\n  Then reject";
  const evidence = "Examples:\n  | stock |\n  | 0     |";
  const flows = [{ ...flow, branches: [{ ...branch, note, evidence }] }];
  const html = render(JSON.stringify({ ...report, flows }));
  expect(html).toContain(`<p>${note}</p>`);
  expect(html).toContain(`<div>${evidence}</div>`);
  expect(html).toContain("white-space: pre-wrap");
});

test("omits filters for absent statuses", () => {
  const html = render(JSON.stringify(report));
  expect(html).toContain('value="gap"');
  expect(html).not.toContain('value="uncertain"');
  expect(html).not.toContain('value="covered"');
});

test("keeps repository text inert and does not expand embedded placeholders", () => {
  const title = "</title><script>alert(1)</script>&{{graphs}}$&";
  const html = render(JSON.stringify({ ...report, title }));
  expect(html).not.toContain(title);
  expect(html).toContain(
    "&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;{{graphs}}$&amp;",
  );
});

test("rejects empty reviews, missing evidence and unsupported verdicts", () => {
  expect(() => render(JSON.stringify({ ...report, flows: [] }))).toThrow();
  for (const change of [{ evidence: " " }, { status: "passed" }]) {
    const flows = [{ ...flow, branches: [{ ...branch, ...change }] }];
    expect(() => render(JSON.stringify({ ...report, flows }))).toThrow();
  }
});
