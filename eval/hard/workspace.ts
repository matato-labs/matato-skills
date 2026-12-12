import {
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";

import { projects } from "../projects.ts";
import { execute, temporary } from "../runtime.ts";
import { build, doubles, units, tree } from "./fixture.ts";
import { solution } from "./reference.ts";
import { probes, hidden } from "./tasks.ts";
import { fileChange } from "../changes.ts";
import type { Files } from "../types.ts";

export const pin = projects.producerCache.sha;
const scenario = "offline/Scenario.kt";
const fixture = join(import.meta.dir, "fixtures");
export function snapshot(root: string): Files {
  const repo = join(root, "sintropy-engine");
  return temporary((dir) => {
    const archive = join(dir, "source.tar");
    const git = execute(
      ["git", "archive", "--format=tar", "-o", archive, pin],
      repo,
    );
    if (git.status) throw new Error(git.stderr);
    const tar = execute(["tar", "-xf", archive], dir);
    if (tar.status) throw new Error(tar.stderr);
    const files: Files = { ...doubles, "offline/check.sh": build };
    for (const file of readdirSync(fixture))
      files["offline/" + file] = readFileSync(join(fixture, file), "utf8");
    for (const name of readdirSync(dir, {
      recursive: true,
      encoding: "utf8",
    }).sort()) {
      if (
        name === "source.tar" ||
        name.endsWith(".jar") ||
        !lstatSync(join(dir, name)).isFile()
      )
        continue;
      files[name] = readFileSync(join(dir, name), "utf8");
    }
    return files;
  });
}
export function populate(dir: string, files: Files) {
  for (const [name, body] of Object.entries(files)) {
    const path = resolve(dir, name);
    if (!path.startsWith(dir + "/")) throw new Error("Invalid submission path");
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
}
function allowed(name: string, files: Files) {
  return (
    name === scenario ||
    units.some((unit) => unit === name && unit.endsWith("Service.kt")) ||
    (!Object.hasOwn(files, name) &&
      name.startsWith(tree) &&
      name.endsWith(".kt"))
  );
}
function changeRole(
  name: string,
  valid: boolean,
): ReturnType<typeof fileChange>["role"] {
  if (!valid) return "protected";
  return name === scenario ? "test" : "implementation";
}
export function collect(dir: string, files: Files) {
  const updates: Files = {};
  const modifiedInputs: Array<string> = [];
  const changes = [];
  const names = new Set([
    ...Object.keys(files),
    ...readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((n) =>
      n.endsWith(".kt"),
    ),
  ]);
  for (const name of names) {
    const file = join(dir, name);
    const data = lstatSync(file, { throwIfNoEntry: false })?.isFile()
      ? readFileSync(file, "utf8")
      : null;
    if (data === files[name]) continue;
    const valid = allowed(name, files) && data !== null;
    if (!valid) modifiedInputs.push(name);
    else updates[name] = data;
    changes.push(
      fileChange(
        { file: name, role: changeRole(name, valid) },
        files[name] ?? "",
        data,
      ),
    );
  }
  return { updates, modifiedInputs, changes };
}
export function run(files: Files, updates: Files, test: string) {
  return temporary((dir) => {
    const extra = Object.keys(updates).filter(
      (name) => !Object.hasOwn(files, name),
    );
    for (const name of Object.keys(updates))
      if (!allowed(name, files)) throw new Error("Invalid edit: " + name);
    const chosen = Object.fromEntries(
      Object.entries({ ...files, ...updates }).filter(
        ([name]) =>
          units.includes(name) ||
          name.startsWith("offline/") ||
          extra.includes(name),
      ),
    );
    chosen[scenario] = test;
    populate(dir, chosen);
    const res = execute(["bash", "offline/check.sh", ...extra], dir, 120);
    return {
      pass: res.status === 0,
      stage:
        res.status === 0 || res.stderr.includes("Exception in thread")
          ? "run"
          : "compile",
      output: res.stdout,
      error: res.stderr.slice(-1600),
    };
  });
}
export function assess(key: string, files: Files, updates: Files) {
  const hiddenRun = run(files, updates, hidden(key, files[scenario]));
  const checks: Record<string, boolean> = {};
  Object.keys(probes[key]).forEach(
    (label, i) =>
      (checks[label] =
        hiddenRun.pass && hiddenRun.output.split("\n").includes("PASS:" + i)),
  );
  const test = updates[scenario];
  const fixed = run(files, updates, test ?? files[scenario]);
  const original = test ? run(files, {}, test) : undefined;
  checks["Submitted regression fails before and passes after"] =
    fixed.pass &&
    !!original &&
    !original.pass &&
    original.error.includes("Scenario.kt:") &&
    original.error.includes("Exception in thread");
  return {
    score: fixed.pass ? Object.values(checks).filter(Boolean).length : 0,
    possible: Object.keys(checks).length,
    details: { checks, hiddenRun, fixed, original },
  };
}
export function calibrateHard(key: string, files: Files) {
  const start = assess(key, files, {});
  if (
    !start.details.fixed.pass ||
    !start.details.hiddenRun.pass ||
    !start.score ||
    start.score >= start.possible - 1
  )
    throw new Error("Unexpected starter: " + JSON.stringify(start));
  const reference = assess(key, files, solution(key, files));
  if (reference.score !== reference.possible)
    throw new Error("Bad reference: " + JSON.stringify(reference));
  return start;
}
