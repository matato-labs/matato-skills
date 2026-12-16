import { parseReport, render } from "../../skills/bdd-view/scripts/render.ts";
import { cases, type Size } from "./fixture.ts";

type Operation = ReturnType<typeof cases>[number];
type Model = ReturnType<typeof parseReport>["models"][number];
type Leaf = Model["scenarios"][number];
type Term = Model["terms"][number];

function cited(text: string, file: string, line?: number) {
  const path = file.replaceAll(".", "\\.");
  const suffix = line ? `:${line}\\b` : "(?=$|[\\s:;,)`\\]]|\\.(?=\\s|$))";
  return new RegExp(`(?:^|[\\s\x60(])${path}${suffix}`).test(text);
}

function finding(
  { id, expected }: { id: string; expected: string },
  matches: Array<Leaf | Term>,
  evidence: boolean,
) {
  const actual = matches.map((entry) => entry.status);
  const correct = actual.length === 1 && actual[0] === expected;
  return { id, expected, actual, correct, verified: correct && evidence };
}

function inspect(
  item: Operation,
  leaves: Map<string, Array<Leaf>>,
  terms: Array<Term>,
) {
  const results = item.outcomes.map(
    ({ code, status, line, example, assertion }) => {
      const matches = leaves.get(code) ?? [];
      const entry = matches[0];
      const proof =
        entry &&
        cited(entry.source, item.source, line) &&
        (example
          ? cited(entry.evidence, item.feature, example) &&
            cited(entry.evidence, item.steps, assertion)
          : cited(entry.evidence, item.feature));
      return finding({ id: code, expected: status }, matches, proof);
    },
  );
  const aliases = terms.filter(
    (entry) => entry.production === item.production && entry.bdd === item.bdd,
  );
  const alias = aliases[0];
  const proof =
    alias &&
    cited(alias.source, item.source, 1) &&
    cited(alias.evidence, item.feature, 3) &&
    cited(alias.evidence, item.steps, 5);
  return {
    anchor: item.anchor,
    results,
    term: finding({ id: item.production, expected: "alias" }, aliases, proof),
  };
}

type Finding = ReturnType<typeof finding>;
function summary(rows: Array<Finding>) {
  const count = (test: (row: Finding) => boolean) => rows.filter(test).length;
  const found = count((row) => row.actual.length > 0);
  const correct = count((row) => row.correct);
  return {
    expected: rows.length,
    found,
    missing: rows.length - found,
    recall: found / rows.length,
    correct,
    correctRecall: correct / rows.length,
    verified: count((row) => row.verified),
    duplicates: count((row) => row.actual.length > 1),
    falseCoverage: count(
      (row) => row.expected !== "covered" && row.actual.includes("covered"),
    ),
  };
}

export function score(html: string, size: Size) {
  const input = html.match(
    /<script type="application\/json" id="baseline">([\s\S]*?)<\/script>/,
  )?.[1];
  if (!input || render(input) !== html)
    throw new Error("Expected an intact bdd-view HTML report");
  const { models } = parseReport(input);
  const leaves = new Map<string, Array<Leaf>>();
  const unmatched: Array<string> = [];
  const operations = cases(size);
  const codes = new Set(
    operations.flatMap((item) => item.outcomes.map((row) => row.code)),
  );
  for (const leaf of models.flatMap((model) => model.scenarios)) {
    const code = leaf.outcome.trim();
    if (!codes.has(code)) {
      unmatched.push(leaf.outcome);
      continue;
    }
    leaves.set(code, [...(leaves.get(code) ?? []), leaf]);
  }
  const terms = models.flatMap((model) => model.terms);
  const checks = operations.map((item) => inspect(item, leaves, terms));
  const outcomes = checks.flatMap((item) => item.results);
  const aliases = checks.map((item) => item.term);
  return {
    size,
    outcomes: summary(outcomes),
    aliases: summary(aliases),
    sharedOutcomes: summary(
      checks.filter((item) => item.anchor).flatMap((item) => item.results),
    ),
    sharedAliases: summary(
      checks.filter((item) => item.anchor).map((item) => item.term),
    ),
    gaps: summary(outcomes.filter((item) => item.expected === "gap")),
    exceptions: summary(
      outcomes.filter(
        (item) => item.id.endsWith("Denied") && item.expected === "covered",
      ),
    ),
    unmatched,
    issues: [...outcomes, ...aliases].filter((item) => !item.verified),
  };
}
