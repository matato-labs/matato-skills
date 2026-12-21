import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

function fixture(run: (cwd: string) => void) {
  const cwd = mkdtempSync(join(tmpdir(), "plugin"));
  try {
    symlinkSync(join(root, ".github"), join(cwd, ".github"));
    for (const file of [
      ".agents",
      "plugin.json",
      "package.json",
      "eval",
      "incubation",
      "skills",
    ]) {
      cpSync(join(root, file), join(cwd, file), { recursive: true });
    }
    writeFileSync(
      join(cwd, "git"),
      `#!/bin/bash
case "$*" in
  "tag --sort=-version:refname --points-at HEAD") echo "$current" ;;
  "tag "*) echo "$latest" ;;
  "log "*) printf 'abc\\0%s\\0\\n' "$message" ;;
  "rev-parse "*) echo tested ;;
  "show-ref "*) exit 1 ;;
  *) exit 2 ;;
esac
`,
      { mode: 0o755 },
    );
    writeFileSync(
      join(cwd, "gh"),
      `#!/bin/bash
echo "$*" >> calls
case "$*" in
  *ref/heads/main*) echo "$main" ;;
  *ref/tags/*) echo tested ;;
  *releases?per_page*) echo "$state" ;;
  "api --method POST"*|"release "*) exit 0 ;;
  *) exit 2 ;;
esac
`,
      { mode: 0o755 },
    );
    run(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function options(cwd: string) {
  return {
    cwd,
    encoding: "utf8" as const,
    env: {
      PATH: cwd + ":" + process.env.PATH,
      GITHUB_REPOSITORY: "test/skills",
      TESTED_SHA: "tested",
      main: "tested",
      TMPDIR: cwd,
    },
  };
}

test.each([
  ["feat!: remove", "v2.0.0"],
  ["feat: add", "v1.3.0"],
  ["fix: repair", "v1.2.4"],
  ["docs: usage", "v1.2.4"],
])("release version for %s", (message, expected) => {
  fixture((cwd) => {
    const config = options(cwd);
    Object.assign(config.env, { latest: "v1.2.3", message });
    expect(
      execFileSync("node", [".github/release/version.mjs"], config).trim(),
    ).toBe(expected);
  });
});

test("publish a stamped marketplace archive before publishing the draft", () => {
  fixture((cwd) => {
    execFileSync("bash", [".github/release/publish.sh"], options(cwd));
    const calls = readFileSync(join(cwd, "calls"), "utf8");
    expect(calls).toContain("release create v1.0.0 --draft");
    expect(calls).toContain(
      "release upload v1.0.0 matato-skills-1.0.0.tar.gz --clobber\nrelease edit v1.0.0 --draft=false",
    );
    execFileSync("tar", ["-xzf", "matato-skills-1.0.0.tar.gz"], { cwd });
    const archive = join(cwd, "matato-skills");
    expect(readFileSync(join(archive, "plugin.json"), "utf8")).toContain(
      '"version": "1.0.0"',
    );
    for (const path of [
      ".agents/plugins/marketplace.json",
      "skills/review/agents/openai.yaml",
      "eval/run.ts",
    ]) {
      expect(readFileSync(join(archive, path))).toEqual(
        readFileSync(join(root, path)),
      );
    }
  });
});

test.each([
  { main: "newer" },
  { latest: "v1.2.3", current: "v1.2.3", state: "false\ttested" },
])("skip superseded and published releases", (values) => {
  fixture((cwd) => {
    const config = options(cwd);
    Object.assign(config.env, values);
    execFileSync("bash", [".github/release/publish.sh"], config);
    expect(readFileSync(join(cwd, "calls"), "utf8")).not.toMatch(
      /POST|release (create|upload|edit)/,
    );
  });
});
