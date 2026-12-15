import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render, saveReport } from "./render.ts";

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

test("maps each combination to a unique scenario panel and counts verdicts separately", () => {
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
  expect(html).toContain("All outcomes <b>5");
  expect(html).toContain("Not covered <b>2");
  expect(html).toContain("Covered <b>1");
  expect(html).toContain("Unreachable <b>1");
  expect(html).toContain("Uncertain <b>1");
  const controls = Array.from(
    html.matchAll(/class="leaf"[^>]+aria-controls="([^"]+)"/g),
    (match) => match[1],
  );
  expect(new Set(controls).size).toBe(5);
  for (const id of controls)
    expect(html).toContain(`<aside id="${id}" data-status=`);
  expect(html).toContain("Paid → Timeout → Pending");
  expect(html).toContain(cell.note);
  const visible = html.split("</main>")[0];
  expect(visible).not.toContain(cell.source);
  expect(visible).not.toContain(cell.evidence);
});

function treeReport(paths: Array<Array<string>>, statuses: Array<string> = []) {
  const scenarios = paths.map((path, i) => ({
    ...cell,
    path,
    status: statuses[i] ?? cell.status,
  }));
  return JSON.stringify({ ...report, models: [{ name: "Refund", scenarios }] });
}

test("shares prefixes, propagates coverage and counts terminal outcomes only", () => {
  const path = ["Paid", "Accepted", "Queue down", "Retry"];
  const html = render(
    treeReport(
      [
        [...path, "Same ID"],
        [...path, "New ID"],
        ["Paid", "Done"],
        ["No charge"],
      ],
      ["gap", "gap", "covered", "unreachable"],
    ),
  );
  expect(html).toContain("All outcomes <b>4");
  expect(html).toContain(
    'data-status="partial" aria-expanded="true" aria-controls="tree0">Refund<small>1/3 covered',
  );
  expect(html).toContain(
    'data-status="gap" aria-expanded="true" aria-controls="tree0n0n0n0n0">Retry<small>0/2 covered',
  );
  expect(html.match(/>Accepted<small>/g)).toHaveLength(1);
  expect(html).toContain(
    "Paid → Accepted → Queue down → Retry → Same ID → Pending",
  );
});

test("distinguishes unresolved, impossible and fully covered branches", () => {
  const html = render(
    treeReport(
      [
        ["A", "B"],
        ["C", "D"],
        ["E", "F"],
      ],
      ["uncertain", "unreachable", "covered"],
    ),
  );
  expect(html).toContain("Refund<small>1/2 covered · 1 uncertain");
  expect(html).toContain("C<small>1 unreachable");
  expect(html).toContain("E<small>1/1 covered");
});

test("rejects duplicate paths, empty paths and leaves with children in either order", () => {
  for (const paths of [
    [[]],
    [["a"], ["a"]],
    [["a"], ["a", "b"]],
    [["a", "b"], ["a"]],
  ]) {
    expect(() => render(treeReport(paths))).toThrow();
  }
});

test("escapes tree labels and includes offline theme selection", () => {
  const html = render(treeReport([["<script>", "<img>"]]));
  expect(html).toContain("&lt;script&gt; → &lt;img&gt;");
  expect(html).toContain('id="theme"');
  expect(html).toContain('value="dark"');
  expect(html).toContain('value="light"');
});

test("creates once and replaces only the reviewed HTML, including legacy reports", () => {
  const root = mkdtempSync(join(tmpdir(), "bddView"));
  const directory = join(root, ".bdd-report");
  const target = { root, scope: "pr158" };
  const output = join(directory, "pr158.html");
  const read = () => readFileSync(output, "utf8");
  const digest = () => createHash("sha256").update(read()).digest("hex");
  const input = JSON.stringify(report);
  try {
    expect(saveReport(target, input)).toBe(output);
    const first = digest();
    expect(() => saveReport(target, input)).toThrow();
    expect(() => saveReport(target, "{}", first)).toThrow();
    expect(digest()).toBe(first);

    const legacy =
      read().split('<script type="application/json"')[0] + "</body></html>";
    writeFileSync(output, legacy);
    expect(() => saveReport(target, input, first)).toThrow("changed");
    expect(read()).toBe(legacy);
    expect(saveReport(target, input, digest())).toBe(output);
    const next = treeReport([["Rechecked"]], ["covered"]);
    expect(saveReport(target, next, digest())).toBe(output);
    expect(read()).toContain("Rechecked → Pending");
    expect(read()).not.toContain("Paid → Timeout");
    expect(readdirSync(directory)).toEqual(["pr158.html"]);
    expect(() => saveReport({ root, scope: "../escape" }, input)).toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const term = {
  production: "refundPending",
  bdd: "awaiting refund",
  status: "alias",
  note: "The refund has not settled.",
  source: cell.source,
  evidence: cell.evidence,
};

test("separates language gaps from state gaps and preserves aliases by context", () => {
  const terms = [
    term,
    { ...term, status: "aligned", bdd: "refund pending" },
    { ...term, status: "conflict" },
    { ...term, status: "ambiguous" },
    { ...term, status: "codeOnly", bdd: null },
    { ...term, status: "bddOnly", production: null },
    { ...term, status: "uncertain" },
  ];
  const models = [
    { ...model, terms },
    { ...model, name: "Dispute", terms: [term] },
  ];
  const html = render(JSON.stringify({ ...report, models }));
  for (const count of [
    "All terms <b>8",
    "Aligned <b>1",
    "Aliases <b>2",
    "Gaps <b>4",
    "Uncertain <b>1",
    "All outcomes <b>2",
    "Not covered <b>2",
  ]) {
    expect(html).toContain(count);
  }
  expect(html).toContain(term.production);
  expect(html).toContain(term.bdd);
  expect(html).toContain(term.note);
  const visible = html.split("</main>")[0];
  expect(visible).not.toContain(term.source);
  expect(visible).not.toContain(term.evidence);
});

test("escapes domain terms and keeps older state reports usable", () => {
  const terms = [
    { ...term, production: "<script>", bdd: "<b>", note: "A & B" },
  ];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, terms }] }),
  );
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("&lt;b&gt;");
  expect(html).toContain("A &amp; B");
  const baseline = html.split('id="baseline">')[1].split("</script>")[0];
  expect(baseline).not.toContain("<");
  expect(JSON.parse(baseline)).toEqual({
    ...report,
    models: [{ ...model, terms }],
  });
  expect(render(JSON.stringify(report))).not.toContain("Ubiquitous language");
});

test("requires a missing counterpart for one-sided terms", () => {
  for (const change of [
    { status: "bddOnly" },
    { status: "codeOnly" },
    { bdd: null },
  ]) {
    const models = [{ ...model, terms: [{ ...term, ...change }] }];
    expect(() => render(JSON.stringify({ ...report, models }))).toThrow();
  }
});

test("preserves multiline scenarios", () => {
  const note = "Given no stock\n  When I order\n  Then reject";
  const rows = [{ state: "Paid", cells: [{ ...cell, note }] }];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, rows }] }),
  );
  expect(html).toContain(`${note}</p>`);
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

test("renders untrusted notes as text and omits unused filters", () => {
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
