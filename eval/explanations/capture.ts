import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AssistantMessage } from "@earendil-works/pi-ai";

const revision = "2b5e9da4bb46a5123b88b79f14ce8e12dc602e95";
const model = "openai-codex/gpt-6.3-astra";
const cases = [
  {
    id: "flags",
    path: "skills/web-search/scripts/cli.ts",
    question:
      'What does readFlagValue return for (["--url", "A", "--url=B", "--url=C"], "url")? Why? What if the only argument is "--url"?',
  },
  {
    id: "transfer",
    path: "extensions/remoteSession/index.ts",
    question:
      "I am new here. What does /remote demo --host piServer do differently from /remote demo? If the copy fails, is the session registered?",
  },
  {
    id: "delivery",
    path: "extensions/subagents/index.ts",
    question:
      "My subagent batch says Started. Has it finished? Explain when I get the results in interactive chat versus JSON mode and what happens if I close the session.",
  },
];
const skills = ["understand", "explain", "diagrams"];
const source = (path: string) =>
  execFileSync("git", ["show", `${revision}:${path}`], { encoding: "utf8" });
const instructions = (name: string) => source(`skills/${name}/SKILL.md`);
function prompt(item: (typeof cases)[number], skill: string) {
  const related = skill === "understand" ? ["diagrams"] : ["deep-dive", "why"];
  const lines = source(item.path)
    .trimEnd()
    .split("\n")
    .map((line, i) => `${i + 1}: ${line}`);
  return `Apply ${skill} to this question: ${item.question}\nUse only the supplied numbered source. Tools, delegation, history and rendering are unavailable. Investigate directly. Follow the main skill's output format.\nMain skill:\n${instructions(skill)}\nReference skills:\n${related.map(instructions).join("\n")}\n${item.path}\n${lines.join("\n")}`;
}
const options = [
  "--mode",
  "json",
  "-p",
  "--no-session",
  "--no-tools",
  "--no-extensions",
  "--no-context-files",
  "--no-mcp",
  "--no-skills",
  "--no-prompt-templates",
  "--thinking",
  "medium",
  "--model",
  model,
  "--system-prompt",
  "You explain code to developers.",
];
type Event = { type: string; message?: AssistantMessage };
async function capture(
  dir: string,
  item: (typeof cases)[number],
  skill: string,
) {
  const input = prompt(item, skill);
  const child = Bun.spawn(["pi", ...options, input], {
    stdout: "pipe",
    stderr: "inherit",
    timeout: 180000,
  });
  const output = await new Response(child.stdout).text();
  const events = output
    .trim()
    .split("\n")
    .map((line): Event => JSON.parse(line));
  const message = events
    .reverse()
    .find(
      (event) =>
        event.type === "message_end" && event.message?.role === "assistant",
    )?.message;
  if (
    (await child.exited) ||
    !message ||
    message.stopReason !== "stop" ||
    `${message.provider}/${message.model}` !== model
  )
    throw new Error(message?.errorMessage ?? "Incomplete response");
  const answer = message.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n")
    .trim();
  if (!answer) throw new Error("Empty answer");
  const record = {
    skill,
    ...item,
    revision,
    model,
    options,
    pi: execFileSync("pi", ["--version"], { encoding: "utf8" }).trim(),
    promptHash: new Bun.CryptoHasher("sha256").update(input).digest("hex"),
    answer,
    usage: message.usage,
  };
  writeFileSync(
    `${dir}/${item.id}.${skill}.json`,
    JSON.stringify(record, null, 2),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    item.id,
    skill,
    message.usage.totalTokens,
    message.usage.cost.total,
  );
}
if (import.meta.main) {
  if (!process.argv[2]) throw new Error("Pass a new results directory");
  const dir = resolve(process.argv[2]);
  mkdirSync(dir, { mode: 0o700 });
  for (const item of cases)
    await Promise.all(skills.map((skill) => capture(dir, item, skill)));
}
