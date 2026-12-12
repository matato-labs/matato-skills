import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  rmSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { projects } from "./projects.ts";
import type { Files } from "./types.ts";

export const base = import.meta.dir;
export const stableEnv = {
  TZ: "UTC",
  LC_ALL: "C",
  PYTHONHASHSEED: "0",
  PYTHONDONTWRITEBYTECODE: "1",
};
export function execute(
  [command, ...args]: Array<string>,
  cwd: string,
  timeout = 30,
) {
  const env: NodeJS.ProcessEnv = { ...stableEnv };
  for (const name of [
    "PATH",
    "HOME",
    "RUSTUP_HOME",
    "CARGO_HOME",
    "VIRTUAL_ENV",
  ])
    if (process.env[name]) env[name] = process.env[name];
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: timeout * 1000,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.signal) throw new Error(`${command} stopped by ${result.signal}`);
  return result;
}
export function sources(key: string, root: string): Files {
  const project = projects[key];
  const repo = join(root, basename(project.repo));
  return Object.fromEntries(
    project.files.map((file) => {
      const result = execute(["git", "show", `${project.sha}:${file}`], repo);
      if (result.status !== 0)
        throw new Error(
          `${repo}: cannot read ${project.sha}:${file}: ${result.stderr}`,
        );
      return [basename(file), result.stdout];
    }),
  );
}
export function temporary<T>(task: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "skillEval"));
  try {
    return task(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export function dump<T>(file: string, value: T) {
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
}
export function fingerprint() {
  const hash = createHash("sha256");
  for (const file of readdirSync(base, { recursive: true, encoding: "utf8" })
    .filter(
      (f) =>
        (f.startsWith("hard/") || !f.includes("/")) &&
        !f.endsWith(".test.ts") &&
        /\.(ts|kt)$/.test(f),
    )
    .sort())
    hash.update(readFileSync(join(base, file)));
  return hash.digest("hex");
}
