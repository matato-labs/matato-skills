import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { behaviors } from "./behaviors.ts";
import { projects } from "./projects.ts";
import { execute, temporary } from "./runtime.ts";
import type { Behavior, Files, Mutation, Project, Skill } from "./types.ts";

export function mutation(source: string, [from, to]: Mutation) {
  if (source.split(from).length !== 2)
    throw new Error("Mutation does not match the reference exactly once");
  return source.replace(from, () => to);
}
export function boundary(c: Behavior, files: Files) {
  return c.target ?? Object.keys(files)[0];
}
export function reference(c: Behavior, files: Files) {
  return c.reference ?? files[boundary(c, files)];
}
export function starter(c: Behavior, files: Files) {
  return c.starter ?? mutation(reference(c, files), c.mutations[0]);
}
export function suite(
  c: Behavior,
  files: Files,
  { source, scenario }: { source: string; scenario: string },
) {
  return temporary((cwd) => {
    for (const name of c.dependencies ?? [])
      writeFileSync(join(cwd, name), files[name]);
    writeFileSync(join(cwd, boundary(c, files)), source);
    writeFileSync(join(cwd, c.testFile), scenario);
    if (c.build) {
      const build = execute(c.build, cwd, 90);
      if (build.status !== 0)
        return {
          pass: false,
          stage: "compile",
          detail: build.stderr.slice(-3000),
        };
    }
    const run = execute(c.command, cwd);
    return {
      pass: run.status === 0,
      stage: "run",
      detail: (run.stdout + run.stderr).slice(-3000),
    };
  });
}
export function calibrate(key: string, skill: Skill, files: Files) {
  if (skill === "architecture") {
    if (projects[key].proposals.some((p) => !Object.hasOwn(files, p[2])))
      throw new Error(`${key}: answer key points outside the slice`);
    return;
  }
  const c = behaviors[key],
    source = reference(c, files),
    verified = suite(c, files, { source, scenario: c.oracle });
  if (!verified.pass)
    throw new Error(`${key}: reference failed: ${verified.detail}`);
  for (const change of c.mutations) {
    const broken = mutation(source, change),
      control = suite(c, files, { source: broken, scenario: c.smoke }),
      probe = suite(c, files, { source: broken, scenario: c.oracle });
    if (!control.pass || probe.pass || probe.stage !== "run")
      throw new Error(
        `${key}: invalid mutation: ${JSON.stringify({ control, probe })}`,
      );
  }
}
function decisions(project: Project, artifact: string) {
  type Answer = { fits: boolean; owner: string };
  const failed = project.proposals.map(() => false);
  try {
    const answers = JSON.parse(artifact) as Array<Answer | null>;
    if (!Array.isArray(answers) || answers.length !== failed.length)
      return failed;
    return project.proposals.map(
      ([, fits, owner], i) =>
        answers[i]?.fits === fits && answers[i]?.owner === owner,
    );
  } catch {
    return failed;
  }
}
function result<T>(checks: Array<boolean>, details: T) {
  return {
    score: checks.filter(Boolean).length,
    possible: checks.length,
    details,
  };
}
export function grade(
  { key, skill }: { key: string; skill: Skill },
  files: Files,
  { artifact, submittedTest }: { artifact: string; submittedTest: string },
) {
  if (skill === "architecture") {
    const checks = decisions(projects[key], artifact);
    return result(checks, { decisions: checks });
  }
  const c = behaviors[key],
    source = reference(c, files);
  if (skill === "coding") {
    const probe = suite(c, files, { source: artifact, scenario: c.oracle }),
      control = suite(c, files, { source: artifact, scenario: submittedTest }),
      original = suite(c, files, {
        source: starter(c, files),
        scenario: submittedTest,
      });
    const delivers = probe.pass && !!submittedTest && control.pass;
    return result(
      [delivers, delivers && original.stage === "run" && !original.pass],
      {
        contract: probe,
        submittedTest: control,
        submittedTestBeforeFix: original,
      },
    );
  }
  const control = suite(c, files, { source, scenario: artifact }),
    trials = c.mutations.map((change) =>
      suite(c, files, { source: mutation(source, change), scenario: artifact }),
    );
  return result(
    trials.map((t) => control.pass && !t.pass && t.stage === "run"),
    { correctImplementation: control, mutants: trials },
  );
}
export function checkScale(key: string, skill: Skill, files: Files) {
  const controls = () => {
    if (skill === "architecture") {
      const answers = projects[key].proposals.map(([, fits, owner]) => ({
        fits,
        owner,
      }));
      return [
        JSON.stringify(answers),
        JSON.stringify(answers.map((a) => ({ ...a, fits: !a.fits }))),
        "",
      ];
    }
    const c = behaviors[key];
    return skill === "coding"
      ? [reference(c, files), starter(c, files), c.oracle]
      : [c.oracle, c.smoke, ""];
  };
  const [good, weak, scenario] = controls();
  const high = grade({ key, skill }, files, {
      artifact: good,
      submittedTest: scenario,
    }),
    low = grade({ key, skill }, files, {
      artifact: weak,
      submittedTest: scenario,
    });
  if (high.score !== high.possible || low.score !== 0)
    throw new Error(
      `${key}: scoring controls failed: ${JSON.stringify({ high, low })}`,
    );
  console.log(
    `${key}: weak control 0/${high.possible}, reference ${high.possible}/${high.possible}`,
  );
}
