import { expect, test } from "bun:test";
import { join } from "node:path";
import ports from "./port.json" with { type: "json" };
import { replay } from "./results.ts";
import { dump, temporary } from "./runtime.ts";

test("replay accepts the pre-refactor grader but still requires pinned inputs", () =>
  temporary((dir) => {
    dump(join(dir, "manifest.json"), {
      protocol: ports.incubated,
      skill: "coding",
      projects: { taskDates: "different pin" },
    });
    expect(() => replay(dir, dir)).toThrow("taskDates: project pin changed");
  }));

test("replay rejects an unrecognized grader before it loads inputs", () =>
  temporary((dir) => {
    dump(join(dir, "manifest.json"), {
      protocol: "unrecognized",
      skill: "coding",
      projects: { taskDates: "different pin" },
    });
    expect(() => replay(dir, dir)).toThrow("Grader changed");
  }));
