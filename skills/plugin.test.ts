import { expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import marketplace from "../.agents/plugins/marketplace.json" with { type: "json" };
import plugin from "../plugin.json" with { type: "json" };
import pkg from "../package.json" with { type: "json" };

test("Codex and Pi load the same skills from the repository root", () => {
  expect(marketplace.name).toBe("matato");
  expect(marketplace.plugins).toMatchObject([
    { name: plugin.name, source: { source: "local", path: "./" } },
  ]);
  expect(plugin.name).toBe("matato-skills");
  expect(pkg.pi.skills).toEqual([plugin.skills.replace(/\/$/, "")]);
});

const directories = readdirSync(import.meta.dirname, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

test.each(directories)("invocation policy matches Pi for %s", (directory) => {
  const skill = join(import.meta.dirname, directory);
  const frontmatter = readFileSync(join(skill, "SKILL.md"), "utf8").split(
    "---",
  )[1];
  const manual = /^disable-model-invocation: true$/m.test(frontmatter);
  const path = join(skill, "agents/openai.yaml");
  const metadata = existsSync(path)
    ? (Bun.YAML.parse(readFileSync(path, "utf8")) as {
        policy?: { allow_implicit_invocation?: boolean };
      })
    : {};
  expect(metadata.policy?.allow_implicit_invocation ?? true).toBe(!manual);
});
