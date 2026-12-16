import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type Size = "small" | "large";
export const anchors = [3, 98, 192, 281, 415, 509];

export function cases(size: Size) {
  const ids =
    size === "small" ? anchors : Array.from({ length: 512 }, (_, i) => i);
  return ids.map(operation);
}

function fixture(id: number) {
  const name = `Zone${String(id).padStart(3, "0")}`;
  const production = `${name}Permit`;
  const bdd = `${name} pass`;
  const source = `packages/${name}/access.ts`;
  const feature = `features/region${id % 17}/${name}.feature`;
  const steps = `features/steps/${name}.ts`;
  const limit = 2 + (id % 9);
  const expired = `${name}Expired`;
  const offline = `${name}Offline`;
  const denied = `${name}Denied`;
  const admitted = `${name}Admitted`;
  // Alternate which failure has an exact assertion. The other only checks for a response.
  const exact = id % 2 ? expired : offline;
  const weak = id % 2 ? offline : expired;
  const combined = `${name}ManualReview`;
  const exactFlag = exact === expired ? "yes" : "no";
  const weakFlag = weak === expired ? "yes" : "no";
  const verifies = [42, 98, 247, 383, 509].includes(id);
  const check = verifies ? "verifies" : "defers verification of";
  const files = {
    [source]: `export type ${production} = {
  expired: boolean;
  visits: number;
};

export function decide(pass: ${production}, online: boolean) {
  if (pass.expired && !online) return "${combined}";
  if (pass.expired) return "${expired}";
  if (!online) return "${offline}";
  if (pass.visits >= ${limit}) return "${denied}";
  return "${admitted}";
}
`,
    [feature]: `Feature: ${name} admission
  Background:
    Given a ${bdd} with ${limit - 1} visits

  Scenario Outline: Check admission
    When ${name} checks expired <expired> and online <online>
    Then ${name} returns <decision>
    Examples:
      | expired | online | decision |
      | no  | yes | ${admitted} |
      | ${exactFlag} | ${exactFlag} | ${exact} |

  Scenario: Service responds
    When ${name} checks expired ${weakFlag} and online ${weakFlag}
    Then ${name} responds

  Scenario: At the visit limit
    Given a ${bdd} with ${limit} visits
    When ${name} checks expired no and online yes
    Then ${name} ${check} ${denied}
`,
    [steps]: `import { Given, When, Then } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import { decide } from "../../packages/${name}/access";

Given("a ${bdd} with {int} visits", function (visits: number) {
  this.visits = visits;
});
When("${name} checks expired {word} and online {word}", function (expired: string, online: string) {
  this.result = decide({ expired: expired === "yes", visits: this.visits }, online === "yes");
});
Then("${name} returns {word}", function (decision: string) {
  assert.equal(this.result, decision);
});
Then("${name} responds", function () {
  assert.ok(this.result);
});
Then("${name} ${check} {word}", function (decision: string) {
  ${verifies ? "assert.equal(this.result, decision);" : 'return "pending";'}
});
`,
  };
  return {
    name,
    production,
    bdd,
    source,
    feature,
    steps,
    files,
    verifies,
    combined,
    expired,
    offline,
    exact,
    denied,
    admitted,
  };
}

function operation(id: number) {
  const data = fixture(id);
  const { combined, expired, offline, exact, denied, admitted, verifies } =
    data;
  return {
    ...data,
    anchor: anchors.includes(id),
    outcomes: [
      { code: combined, line: 7, status: "gap", example: 0, assertion: 0 },
      { code: expired, line: 8, ...failure(expired === exact) },
      { code: offline, line: 9, ...failure(offline === exact) },
      {
        code: denied,
        line: 10,
        status: verifies ? "covered" : "uncertain",
        example: 20,
        assertion: 18,
      },
      {
        code: admitted,
        line: 11,
        status: "covered",
        example: 10,
        assertion: 12,
      },
    ],
  };
}

function failure(exact: boolean) {
  return exact
    ? { status: "covered", example: 11, assertion: 12 }
    : { status: "gap", example: 15, assertion: 15 };
}

export function populate(root: string, size: Size) {
  const files = cases(size).flatMap((item) => Object.entries(item.files));
  for (const [file, content] of files) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content, { flag: "wx" });
  }
}
