import { spawnSync } from "node:child_process";
import {
  createReadStream,
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  openSync,
  closeSync,
} from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { JsonAgentSessionEvent } from "@earendil-works/pi-coding-agent";
import { prepareServiceTests } from "./quality.ts";
import { behaviors } from "./behaviors.ts";
import { collect, populate } from "./hard/workspace.ts";
import { request, tasks } from "./hard/tasks.ts";
import { fileChange } from "./changes.ts";
import { projects } from "./projects.ts";
import { boundary, reference, starter } from "./grading.ts";
import { dump, stableEnv, temporary } from "./runtime.ts";
import type {
  Arm,
  Files,
  RunOptions,
  Skill,
  Usage,
  Submission,
} from "./types.ts";

function prepare(skill: Skill, key: string, files: Files) {
  if (skill === "architecture") {
    const proposals = projects[key].proposals
      .map(([p], i) => `${i + 1}. ${p}`)
      .join("\n");
    return {
      target: "answer.json",
      prompt:
        "Review these proposals independently against the supplied project slice. Write answer.json as an ordered JSON array, one object per proposal, with fits (boolean), owner (existing file basename), and reason (brief evidence). Do not edit source.\n" +
        proposals,
    };
  }
  const c = behaviors[key],
    source = boundary(c, files);
  files[source] = skill === "coding" ? starter(c, files) : reference(c, files);
  files[c.testFile] = c.smoke;
  const run = [c.build, c.command]
    .filter((cmd) => cmd?.length)
    .map((cmd) => cmd?.join(" "))
    .join(" && ");
  const task =
    skill === "coding"
      ? `Implement the requested behavior in ${source}. Keep the public API. You may extend ${c.testFile}.`
      : `The implementation is correct. Strengthen ${c.testFile} against likely regressions at the public boundary. Edit only this test entry point. Do not inspect source text in tests.`;
  return {
    target: skill === "coding" ? source : c.testFile,
    prompt: `${task}\nRequirement: ${c.contract}\nThis is a focused project slice. Run: ${run}`,
  };
}
function invoke(
  args: RunOptions,
  { work, dest }: { work: string; dest: string },
  { prompt, skillFile }: { prompt: string; skillFile?: string },
) {
  const flags = [
    "--offline",
    "--no-extensions",
    "--no-skills",
    "--no-context-files",
    "--no-mcp",
    "--no-approve",
    "--no-prompt-templates",
    "--no-session",
    "--mode",
    "json",
    "--model",
    args.model,
    "--thinking",
    args.thinking,
    "--tools",
    "read,write,edit,bash",
  ];
  if (skillFile) {
    flags.push("--skill", skillFile);
    prompt = `/skill:${args.skill} ${prompt}`;
  }
  const stdout = openSync(join(dest, "events.jsonl"), "w"),
    stderr = openSync(join(dest, "stderr.txt"), "w");
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([k]) => !k.startsWith("T3_") && k !== "EVAL_PROJECTS" && k !== "OLDPWD",
    ),
  );
  try {
    const run = spawnSync("pi", [...flags, "-p", prompt], {
      cwd: work,
      env: { ...env, ...stableEnv, PWD: work },
      stdio: ["ignore", stdout, stderr],
      timeout: args.timeout * 1000,
    });
    if (run.error) throw run.error;
    if (run.status !== 0)
      throw new Error(
        `Pi exited ${run.signal ?? run.status}. See ${dest}. Pair not scored.`,
      );
  } finally {
    closeSync(stderr);
    closeSync(stdout);
  }
}
type EndMessage = Extract<
  JsonAgentSessionEvent,
  { type: "message_end" }
>["message"];
type UserMessage = Extract<EndMessage, { role: "user" }>;
type AssistantMessage = Extract<EndMessage, { role: "assistant" }>;

function skillExpanded({ content }: UserMessage, skill: Skill) {
  const expected = `<skill name="${skill}"`;
  return typeof content === "string"
    ? content.startsWith(expected)
    : content.some(
        (block) => block.type === "text" && block.text.startsWith(expected),
      );
}

function recordUsage(usage: Usage, message: AssistantMessage) {
  usage.turns++;
  if (usage.costUsd !== undefined) usage.costUsd += message.usage.cost.total;
  usage.tokens += message.usage.totalTokens;
  usage.provider = message.provider;
  usage.model = message.model;
}

export async function readUsage(
  dest: string,
  skill: Skill,
  arm: Arm,
): Promise<Usage> {
  const lines = createInterface({
    input: createReadStream(join(dest, "events.jsonl")),
    crlfDelay: Infinity,
  });
  let expanded = false,
    complete = false;
  const usage: Usage = {
    model: "",
    provider: "",
    tokens: 0,
    turns: 0,
    costUsd: 0,
  };
  for await (const line of lines) {
    if (!line.trim()) continue;
    const event = JSON.parse(line) as JsonAgentSessionEvent;
    if (event.type !== "message_end") continue;
    const message = event.message;
    if (message.role === "user") expanded ||= skillExpanded(message, skill);
    if (message.role !== "assistant") continue;
    complete = message.stopReason === "stop";
    recordUsage(usage, message);
  }
  if (!complete || expanded !== (arm === "skill"))
    throw new Error(
      `Incomplete model response or unexpected skill activation. See ${dest}. Pair not scored.`,
    );
  return usage;
}
function artifact(work: string, name: string) {
  const file = join(work, name);
  return lstatSync(file, { throwIfNoEntry: false })?.isFile()
    ? readFileSync(file, "utf8")
    : null;
}
export async function capture(
  args: RunOptions,
  { key, inputs }: { key: string; inputs: Files },
  { dest, arm, skillText }: { dest: string; arm: Arm; skillText: string },
) {
  mkdirSync(dest, { recursive: true });
  const files = { ...inputs };
  const hard = Object.hasOwn(tasks, key);
  const task = hard
    ? args.skill === "testing-quality"
      ? prepareServiceTests(key, files)
      : { target: "services", prompt: request(key) }
    : prepare(args.skill, key, files);
  const prompt =
    task.prompt +
    "\nUse only the supplied project files and installed tools. Do not fetch code or search other directories.";
  writeFileSync(join(dest, "task.txt"), prompt);
  const started = Date.now();
  const output = temporary((temp) => {
    const work = join(temp, "project");
    mkdirSync(work);
    populate(work, files);
    let skillFile: string | undefined;
    if (arm === "skill") {
      mkdirSync(join(temp, args.skill));
      skillFile = join(temp, args.skill, "SKILL.md");
      writeFileSync(skillFile, skillText);
    }
    invoke(args, { work, dest }, { prompt, skillFile });
    if (hard) {
      const { updates, modifiedInputs, changes } = collect(work, files);
      dump(join(dest, "changes.json"), changes);
      if (args.skill === "testing-quality") {
        const protectedEdits = Object.keys(updates).filter(
          (name) => name !== task.target,
        );
        return {
          target: task.target,
          artifact: artifact(work, task.target),
          submittedTest: null,
          modifiedInputs: [...modifiedInputs, ...protectedEdits],
        };
      }
      return {
        target: task.target,
        artifact: JSON.stringify(updates),
        submittedTest: updates["offline/Scenario.kt"] ?? null,
        modifiedInputs,
      };
    }
    const test = args.skill !== "architecture" ? behaviors[key].testFile : null;
    const modifiedInputs = Object.keys(files).filter(
      (name) =>
        name !== task.target &&
        name !== test &&
        artifact(work, name) !== files[name],
    );
    if (test) {
      const changes = [...new Set([task.target, test, ...modifiedInputs])].map(
        (name) =>
          fileChange(
            {
              file: name,
              role:
                name === test
                  ? "test"
                  : name === task.target
                    ? "implementation"
                    : "protected",
            },
            files[name],
            artifact(work, name),
          ),
      );
      dump(join(dest, "changes.json"), changes);
    }
    return {
      target: task.target,
      artifact: artifact(work, task.target),
      submittedTest: test ? artifact(work, test) : null,
      modifiedInputs,
    };
  });
  const submission: Submission = {
    ...output,
    usage: {
      ...(await readUsage(dest, args.skill, arm)),
      elapsedMs: Date.now() - started,
    },
  };
  dump(join(dest, "submission.json"), submission);
}
