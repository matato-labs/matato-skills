import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { behaviors } from "./behaviors.ts";
import { projects } from "./projects.ts";
import { calibrate, checkScale } from "./grading.ts";
import { runPairs, replay } from "./results.ts";
import { qualityCases, calibrateQuality } from "./quality.ts";
import { tasks } from "./hard/tasks.ts";
import { snapshot, calibrateHard, pin } from "./hard/workspace.ts";
import { sources } from "./runtime.ts";
import { skills, type Skill } from "./types.ts";

const help = `Usage: npm run eval -- [--projects DIR] COMMAND
  list
  check SKILL [--case ID]
  run SKILL --model PROVIDER/MODEL --out NEW_DIR [--case ID] [--thinking LEVEL] [--timeout SECONDS]
  replay RUN_DIR
Skills: ${skills.join(", ")}. See eval/protocol.md.`;
function caseKeys(skill: Skill) {
  const keys = Object.keys(skill === "architecture" ? projects : behaviors);
  if (skill !== "testing-quality") keys.splice(keys.indexOf("pathClasses"), 1);
  if (skill !== "architecture") keys.push(...Object.keys(tasks));
  return keys;
}
function keysFor(skill: Skill, id?: string) {
  const keys = caseKeys(skill);
  if (id === "quality" && skill === "testing-quality") return qualityCases;
  if (id === "hard" && skill !== "architecture") return Object.keys(tasks);
  if (id === undefined) return keys;
  if (!keys.includes(id))
    throw new Error(
      `${id} has no ${skill} case. Choose from: ${keys.join(", ")}`,
    );
  return [id];
}
function parseCommand() {
  return parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      projects: { type: "string" },
      case: { type: "string" },
      model: { type: "string" },
      out: { type: "string" },
      thinking: { type: "string" },
      timeout: { type: "string" },
    },
  });
}
type Options = ReturnType<typeof parseCommand>["values"];
function validateCommand(positionals: Array<string>, values: Options) {
  const [action] = positionals;
  const allowed =
    action === "run"
      ? ["case", "model", "out", "thinking", "timeout"]
      : action === "check"
        ? ["case"]
        : [];
  for (const name of Object.keys(values))
    if (name !== "projects" && !allowed.includes(name))
      throw new Error(`Unexpected --${name} for ${action}`);
  if (positionals.length !== (action === "list" ? 1 : 2)) throw new Error(help);
}
function listCases() {
  for (const [key, p] of Object.entries(projects))
    console.log(
      key,
      p.repo,
      p.sha,
      skills.filter((s) => keysFor(s).includes(key)).join(", "),
    );
  for (const key of Object.keys(tasks))
    console.log(
      key,
      projects.producerCache.repo,
      pin,
      "coding, testing-quality (hard)",
    );
}
function runOptions(skill: Skill, values: Options) {
  const timeout = Number(values.timeout ?? 600);
  const thinking = values.thinking ?? "medium";
  if (
    !values.model ||
    !values.out ||
    !Number.isSafeInteger(timeout) ||
    timeout <= 0
  )
    throw new Error(help);
  if (!["off", "minimal", "low", "medium", "high"].includes(thinking))
    throw new Error(help);
  return {
    skill,
    model: values.model,
    out: resolve(values.out),
    timeout,
    thinking,
  };
}
function prepareInputs(
  { skill, keys }: { skill: Skill; keys: Array<string> },
  root: string,
  check: boolean,
) {
  const inputs = Object.fromEntries(
    keys.map((k) => [
      k,
      Object.hasOwn(tasks, k) ? snapshot(root) : sources(k, root),
    ]),
  );
  for (const key of keys) {
    if (skill === "testing-quality" && qualityCases.includes(key)) {
      calibrateQuality(key, inputs[key]);
      continue;
    }
    if (Object.hasOwn(tasks, key)) {
      const starter = calibrateHard(key, inputs[key]);
      console.log(key, "starter", starter.score + "/" + starter.possible);
      continue;
    }
    calibrate(key, skill, inputs[key]);
    if (check) checkScale(key, skill, inputs[key]);
    else console.log(`${key}: fixture ready`);
  }
  return inputs;
}
function projectRoot(projectsOption?: string) {
  return resolve(
    projectsOption ??
      process.env.EVAL_PROJECTS ??
      join(homedir(), "workspace/projects"),
  );
}
async function main() {
  const { positionals, values } = parseCommand();
  if (values.help) return console.log(help);
  validateCommand(positionals, values);
  const [action, arg] = positionals;
  if (action === "list") return listCases();
  const root = projectRoot(values.projects);
  if (action === "replay") return replay(resolve(arg), root);
  await evaluate({ action, arg }, root, values);
}
async function evaluate(
  { action, arg }: { action: string; arg: string },
  root: string,
  values: Options,
) {
  const skill = skills.find((s) => s === arg);
  if (!skill || (action !== "check" && action !== "run")) throw new Error(help);
  const keys = keysFor(skill, values.case);
  const options = action === "run" ? runOptions(skill, values) : null;
  const inputs = prepareInputs({ skill, keys }, root, action === "check");
  if (options) await runPairs(options, inputs);
}
try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
