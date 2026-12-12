import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { execute, temporary } from "./runtime.ts";

export type FileChange = {
  file: string;
  role: "implementation" | "test" | "protected";
  added: number;
  removed: number;
  patch: string;
};

// Diff only the supplied text files. Compiler outputs are not submissions.
export function fileChange(
  { file, role }: Pick<FileChange, "file" | "role">,
  before: string,
  after: string | null,
): FileChange {
  const change = { file, role, added: 0, removed: 0, patch: "" };
  if (before === after) return change;
  return temporary((dir) => {
    writeFileSync(join(dir, "starter"), before);
    if (after !== null) writeFileSync(join(dir, "submission"), after);
    const diff = execute(
      [
        "git",
        "-c",
        "core.autocrlf=false",
        "diff",
        "--no-index",
        "--no-color",
        "--no-ext-diff",
        "--no-textconv",
        "--text",
        "--diff-algorithm=myers",
        "--unified=2",
        "--",
        "starter",
        after === null ? "/dev/null" : "submission",
      ],
      dir,
    );
    if (diff.status !== 0 && diff.status !== 1)
      throw new Error(`Cannot measure ${file}: ${diff.stderr}`);
    const hunk = diff.stdout.search(/^@@ /m);
    if (hunk === -1) return change;
    const patch = diff.stdout.slice(hunk).trimEnd();
    const lines = diff.stdout.slice(hunk).split("\n");
    return {
      ...change,
      patch,
      added: lines.filter((line) => line.startsWith("+")).length,
      removed: lines.filter((line) => line.startsWith("-")).length,
    };
  });
}
