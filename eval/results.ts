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

function scorePair(out: string, key: string, skill: Skill, files: Files) {
  function scoreArm(arm: Arm) {
    const entry = JSON.parse(
      readFileSync(join(out, key, arm, "submission.json"), "utf8"),
    ) as Submission;
    const score =
      skill === "testing-quality" && qualityCases.includes(key)
        ? qualityGrade(key, files, entry.artifact ?? "")
        : Object.hasOwn(tasks, key)
          ? assess(key, files, JSON.parse(entry.artifact ?? "{}") as Files)
          : grade(
              key,
              skill,
              files,
              entry.artifact ?? "",
              entry.submittedTest ?? "",
            );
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
    const arms: Array<Arm> =
      index % 2 === 0 ? ["baseline", "skill"] : ["skill", "baseline"];
    for (const arm of arms)
      await capture(
        args,
        key,
        inputs[key],
        join(out, key, arm),
        arm,
        skillText,
      );
    scores[key] = scorePair(out, key, args.skill, inputs[key]);
    dump(join(out, "scores.json"), scores);
    writeReport(out);
  }
}
export function replay(out: string, root: string) {
  const manifest = JSON.parse(
    readFileSync(join(out, "manifest.json"), "utf8"),
  ) as { protocol: string; projects: Record<string, string>; skill: Skill };
  const current = fingerprint();
  // Pin both revisions: a future grader change must not inherit this exception.
  const port = JSON.parse(readFileSync(join(base, "port.json"), "utf8")) as {
    python: string;
    bun: string;
    measured: string;
    servicePilot: string;
    quality: string;
    incubated: string;
  };
  const compatible =
    (current === port.measured &&
      [port.python, port.bun].includes(manifest.protocol)) ||
    (current === port.incubated && manifest.protocol === port.quality);
  const servicePilot =
    current === port.incubated &&
    manifest.protocol === port.servicePilot &&
    manifest.skill === "coding" &&
    Object.keys(manifest.projects).every((key) => Object.hasOwn(tasks, key));
  if (manifest.protocol !== current && !compatible && !servicePilot)
    throw new Error(
      "Grader changed. Use the original eval revision to replay.",
    );
  for (const [key, pin] of Object.entries(manifest.projects)) {
    if (manifest.skill === "testing-quality" && qualityCases.includes(key)) {
      const hard = Object.hasOwn(tasks, key);
      if (pin !== (hard ? hardPin : projects[key].sha))
        throw new Error(key + ": project pin changed");
      const files = hard ? snapshot(root) : sources(key, root);
      calibrateQuality(key, files);
      scorePair(out, key, manifest.skill, files);
      continue;
    }
    if (Object.hasOwn(tasks, key)) {
      if (pin !== hardPin) throw new Error(key + ": project pin changed");
      const files = snapshot(root);
      calibrateHard(key, files);
      scorePair(out, key, manifest.skill, files);
      continue;
    }
    if (!Object.hasOwn(projects, key) || pin !== projects[key].sha)
      throw new Error(`${key}: project pin changed`);
    const files = sources(key, root);
    calibrate(key, manifest.skill, files);
    scorePair(out, key, manifest.skill, files);
  }
}
