// Follow matato-sdlc's .github/release/version.mjs, including patch fallback.
import { execFileSync } from "node:child_process";
import { analyzeCommits } from "@semantic-release/commit-analyzer";

function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  }).trimEnd();
}

function stableTag(...args) {
  return git("tag", "--sort=-version:refname", ...args)
    .split("\n")
    .find((tag) => /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag));
}

async function nextTag() {
  const latest = stableTag();
  if (!latest) return "v0.1.0";
  if (latest !== stableTag("--merged", "HEAD"))
    throw new Error(`${latest} is not on this branch`);
  if (latest === stableTag("--points-at", "HEAD")) return latest;

  const commits = git("log", "--format=%H%x00%B%x00", `${latest}..HEAD`)
    .split("\0\n")
    .map((entry) => {
      const [hash, message] = entry.split("\0");
      return { hash, message };
    });
  const type = await analyzeCommits(
    { preset: "conventionalcommits" },
    { cwd: import.meta.dirname, commits, logger: { log() {} } },
  );
  const [major, minor, patch] = latest.slice(1).split(".").map(Number);
  if (type === "major") return `v${major + 1}.0.0`;
  if (type === "minor") return `v${major}.${minor + 1}.0`;
  return `v${major}.${minor}.${patch + 1}`;
}

console.log(await nextTag());
