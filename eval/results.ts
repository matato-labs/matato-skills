import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { base, dump, execute, fingerprint, sources } from "./runtime.ts";
import { calibrate, grade } from "./grading.ts";
import { projects } from "./projects.ts";
import { qualityCases, qualityGrade, calibrateQuality } from "./quality.ts";
import { tasks } from "./hard/tasks.ts";
import {
  assess,
  snapshot,
  calibrateHard,
  pin as hardPin,
} from "./hard/workspace.ts";
import { writeReport } from "./reports/report.ts";
import { capture } from "./trial.ts";
import type { Arm, Files, RunOptions, Skill, Submission } from "./types.ts";

function scorePair(
  out: string,
  { key, skill }: { key: string; skill: Skill },
  files: Files,
) {
  function scoreArm(arm: Arm) {
    const entry = JSON.parse(
      readFileSync(join(out, key, arm, "submission.json"), "utf8"),
    ) as Submission;
    const score =
      skill === "testing-quality" && qualityCases.includes(key)
        ? qualityGrade(key, files, entry.artifact ?? "")
        : Object.hasOwn(tasks, key)
          ? assess(key, files, JSON.parse(entry.artifact ?? "{}") as Files)
          : grade({ key, skill }, files, {
              artifact: entry.artifact ?? "",
              submittedTest: entry.submittedTest ?? "",
            });
    const edits = entry.modifiedInputs.length
      ? { score: 0, invalidEdits: entry.modifiedInputs }
      : {};
    return { ...score, ...edits, usage: entry.usage };
  }
  const baseline = scoreArm("baseline"),
    treatment = scoreArm("skill");
  if (
    baseline.usage.provider !== treatment.usage.provider ||
    baseline.usage.model !== treatment.usage.model
  )
    throw new Error(
      `${key}: different model across arms. Pair not comparable.`,
    );
  const delta = treatment.score - baseline.score;
  console.log(
    `${key}: baseline ${baseline.score}/${baseline.possible}, skill ${treatment.score}/${treatment.possible}, delta ${delta < 0 ? "" : "+"}${delta}`,
  );
  return { baseline, skill: treatment, delta };
}
function versions(keys: Array<string>, skill: Skill) {
  const commands: Record<string, Array<Array<string>>> = {
    taskDates: [["node", "--version"]],
    sizes: [["python3", "--version"]],
    globs: [["rustc", "--version"]],
    pathClasses: [["rustc", "--version"]],
    producerCache: [
      ["kotlinc", "-version"],
      ["java", "-version"],
    ],
    miniFill: [["go", "version"]],
    exchangeFill: [["go", "version"]],
  };
  const versions: Record<string, string> = { bun: Bun.version };
  const tools = [
    ["pi", "--version"],
    ...(skill === "architecture"
      ? []
      : keys.flatMap(
          (key) => commands[Object.hasOwn(tasks, key) ? "producerCache" : key],
        )),
  ];
  for (const cmd of tools) {
    if (versions[cmd[0]]) continue;
    const version = execute(cmd, base);
    if (version.status !== 0)
      throw new Error(`Could not get ${cmd[0]} version: ${version.stderr}`);
    versions[cmd[0]] = (version.stdout + version.stderr).trim();
  }
  return versions;
}
async function capturePair(
  args: RunOptions,
  { index, key, files }: { index: number; key: string; files: Files },
  skillText: string,
) {
  const arms: Array<Arm> =
    index % 2 === 0 ? ["baseline", "skill"] : ["skill", "baseline"];
  for (const arm of arms)
    await capture(
      args,
      { key, inputs: files },
      {
        dest: join(args.out, key, arm),
        arm,
        skillText,
      },
    );
}
export async function runPairs(
  args: RunOptions,
  inputs: Record<string, Files>,
) {
  const keys = Object.keys(inputs),
    { out, ...settings } = args;
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(out);
  const skillText = readFileSync(
    join(base, "..", "incubation", args.skill, "SKILL.md"),
    "utf8",
  );
  writeFileSync(join(out, "skill.md"), skillText);
  dump(join(out, "manifest.json"), {
    ...settings,
    startedAt: new Date().toISOString(),
    versions: versions(keys, args.skill),
    skillSha256: createHash("sha256").update(skillText).digest("hex"),
    protocol: fingerprint(),
    projects: Object.fromEntries(
      keys.map((k) => [k, Object.hasOwn(tasks, k) ? hardPin : projects[k].sha]),
    ),
  });
  writeReport(out);
  const scores: Record<string, ReturnType<typeof scorePair>> = {};
  for (const [index, key] of keys.entries()) {
    const files = inputs[key];
    await capturePair(args, { index, key, files }, skillText);
    scores[key] = scorePair(out, { key, skill: args.skill }, files);
    dump(join(out, "scores.json"), scores);
    writeReport(out);
  }
}
type ReplayManifest = {
  protocol: string;
  projects: Record<string, string>;
  skill: Skill;
};
function canReplay(manifest: ReplayManifest, current: string) {
  if (manifest.protocol === current) return true;
  // Pin both revisions: a future grader change must not inherit this exception.
  const port = JSON.parse(readFileSync(join(base, "port.json"), "utf8")) as {
    python: string;
    bun: string;
    measured: string;
    servicePilot: string;
    quality: string;
    incubated: string;
    ciRefactor: string;
  };
  if (current === port.measured)
    return [port.python, port.bun].includes(manifest.protocol);
  if (current !== port.incubated && current !== port.ciRefactor) return false;
  if ([port.incubated, port.quality].includes(manifest.protocol)) return true;
  return (
    manifest.protocol === port.servicePilot &&
    manifest.skill === "coding" &&
    Object.keys(manifest.projects).every((key) => Object.hasOwn(tasks, key))
  );
}
function expectedPin(key: string, hard: boolean) {
  if (hard) return hardPin;
  if (Object.hasOwn(projects, key)) return projects[key].sha;
  return null;
}
function replayCase(
  { key, pin, skill }: { key: string; pin: string; skill: Skill },
  root: string,
) {
  const hard = Object.hasOwn(tasks, key);
  const expected = expectedPin(key, hard);
  if (expected === null || pin !== expected)
    throw new Error(`${key}: project pin changed`);
  const files = hard ? snapshot(root) : sources(key, root);
  if (skill === "testing-quality" && qualityCases.includes(key)) {
    calibrateQuality(key, files);
  } else if (hard) {
    calibrateHard(key, files);
  } else {
    calibrate(key, skill, files);
  }
  return files;
}
export function replay(out: string, root: string) {
  const manifest = JSON.parse(
    readFileSync(join(out, "manifest.json"), "utf8"),
  ) as ReplayManifest;
  if (!canReplay(manifest, fingerprint()))
    throw new Error(
      "Grader changed. Use the original eval revision to replay.",
    );
  const { skill } = manifest;
  for (const [key, pin] of Object.entries(manifest.projects)) {
    const files = replayCase({ key, pin, skill }, root);
    scorePair(out, { key, skill }, files);
  }
}
