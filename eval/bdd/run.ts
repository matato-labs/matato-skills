import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { execute } from "../runtime.ts";
import { cases, populate, type Size } from "./fixture.ts";
import { score } from "./score.ts";

function git(root: string, ...args: Array<string>) {
  const result = execute(["git", ...args], root);
  if (result.status !== 0) throw new Error(result.stderr);
}

const prompt = `/skill:bdd-view Review the whole repository. Include all operations, not a sample. Use one leaf per distinct decision result. Leave no extra files outside .bdd-report. Use only the exact returned identifier in outcome. Preserve the original spelling of domain terms in the glossary. Cite repository-relative path:line for each return, relevant example row or Then, and exact assertion or pending statement. For missing scenarios name the feature file searched. For glossary pairs cite the type declaration, Background and Given binding.`;

function prepare(dir: string, size: Size) {
  mkdirSync(dir, { mode: 0o700 });
  const root = join(dir, "repo");
  mkdirSync(root);
  git(root, "init", "-q");
  populate(root, size);
  git(root, "add", ".");
  git(
    root,
    "-c",
    "user.name=Eval",
    "-c",
    "user.email=eval@example.invalid",
    "commit",
    "-qm",
    "Admission service",
  );
  writeFileSync(join(dir, "size"), size);
  writeFileSync(join(dir, "task.txt"), prompt);
  console.log(root);
}

// The reviewer can change Git history and configuration. Check the files directly.
function verifyFixture(root: string, size: Size) {
  const expected = new Map(
    cases(size).flatMap(({ files }) => Object.entries(files)),
  );
  function visit(dir: string) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const file = posix.join(dir, entry.name);
      if (file === ".git" || file === ".bdd-report") continue;
      if (entry.isDirectory()) {
        visit(file);
        continue;
      }
      if (
        !entry.isFile() ||
        !expected.has(file) ||
        readFileSync(join(root, file), "utf8") !== expected.get(file)
      )
        throw new Error(`Fixture changed: ${file}`);
      expected.delete(file);
    }
  }
  visit("");
  if (expected.size) throw new Error("Missing fixture files");
}

function grade(dir: string) {
  const size = readFileSync(join(dir, "size"), "utf8");
  if (size !== "small" && size !== "large")
    throw new Error("Invalid fixture size");
  const root = join(dir, "repo");
  verifyFixture(root, size);
  const html = readFileSync(join(root, ".bdd-report/repository.html"), "utf8");
  const result = score(html, size);
  const output = join(dir, "score.json");
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
  console.log(
    JSON.stringify(
      {
        ...result,
        issues: result.issues.length,
        unmatched: result.unmatched.length,
        output,
      },
      null,
      2,
    ),
  );
}

const [command, path, size] = process.argv.slice(2);
if (command === "prepare" && path && (size === "small" || size === "large"))
  prepare(resolve(path), size);
else if (command === "score" && path) grade(resolve(path));
else
  throw new Error(
    "Usage: bun eval/bdd/run.ts prepare NEW_DIR small|large OR score DIR",
  );
