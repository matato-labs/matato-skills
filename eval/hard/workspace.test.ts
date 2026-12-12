import { expect, test } from "bun:test";
import { temporary } from "../runtime.ts";
import { collect, populate } from "./workspace.ts";
import { tree } from "./fixture.ts";

test("capture includes new Kotlin helpers, service edits, regression tests and protected changes", () =>
  temporary((dir) => {
    const service = tree + "channel/service/ChannelService.kt";
    const helper = tree + "shared/Index.kt";
    const files = {
      [service]: "before",
      "offline/Scenario.kt": "test",
      "build.gradle.kts": "pinned",
    };
    const updates = {
      [service]: "after",
      [helper]: "class Index",
      "offline/Scenario.kt": "check(...)",
    };
    populate(dir, { ...updates, "build.gradle.kts": "dependency" });
    const result = collect(dir, files);
    expect(result.updates).toEqual(updates);
    expect(result.modifiedInputs).toEqual(["build.gradle.kts"]);
    expect(result.changes.find((c) => c.file === helper)?.added).toBe(1);
    expect(result.changes.find((c) => c.role === "test")?.removed).toBe(1);
  }));
