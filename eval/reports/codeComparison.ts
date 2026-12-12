import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { FileChange } from "../changes.ts";
import type { Arm } from "../types.ts";

export type Pair = Record<Arm, Array<FileChange>>;
const roles = {
  implementation: "Implementation",
  test: "Tests",
  protected: "Protected inputs",
} as const;
export const arms = { baseline: "No skill", skill: "With skill" } as const;

export function readChanges(dir: string, key: string): Pair | null {
  if (basename(key) !== key || key === "." || key === "..")
    throw new Error("Invalid case directory");
  function read(arm: Arm) {
    const path = join(dir, key, arm, "changes.json");
    return existsSync(path)
      ? (JSON.parse(readFileSync(path, "utf8")) as Array<FileChange>)
      : null;
  }
  const baseline = read("baseline"),
    skill = read("skill");
  return baseline && skill ? { baseline, skill } : null;
}
export const esc = (text: string) => Bun.escapeHTML(text);
export function codingSection(pair: Pair | null) {
  if (!pair) return "<p>Code changes not recorded.</p>";
  const files = new Set([...pair.baseline, ...pair.skill].map((c) => c.file));
  return [...files]
    .map((name) => {
      const a = pair.baseline.find((f) => f.file === name),
        b = pair.skill.find((f) => f.file === name);
      if (!a?.patch && !b?.patch) return "";
      const same = a?.patch === b?.patch;
      const patch = (label: string, f?: FileChange) =>
        `<h3>${label} · +${f?.added ?? 0} −${f?.removed ?? 0}</h3><pre>${(
          f?.patch ?? "No changes"
        )
          .split("\n")
          .map(
            (line) =>
              `<span class="${line.startsWith("+") ? "plus" : line.startsWith("-") ? "minus" : ""}">${esc(line)}</span>`,
          )
          .join("\n")}</pre>`;
      return `<details><summary>${roles[(a ?? b)!.role]} · ${esc(name)}</summary>${same ? patch("Identical patch", a) : patch(arms.baseline, a) + patch(arms.skill, b)}</details>`;
    })
    .join("");
}
