import { behaviors } from "./behaviors.ts";
import { mutation, reference, suite } from "./grading.ts";
import { tree } from "./hard/fixture.ts";
import { solution } from "./hard/reference.ts";
import { hidden, tasks } from "./hard/tasks.ts";
import { run } from "./hard/workspace.ts";
import type { Files, Mutation } from "./types.ts";

export const qualityCases = [
  "taskDates",
  "globs",
  "pathClasses",
  "producerCache",
  "producerFlow",
  "channelFlow",
];
const scenario = "offline/Scenario.kt";
const producer = tree + "producer/service/ProducerService.kt";
const channel = tree + "channel/service/ChannelService.kt";
const circuits = tree + "consumption/service/CircuitBreakerService.kt";
type Faults = Record<string, Mutation>;
const faults: Record<string, Faults> = {
  taskDates: {
    "Month is off by one": behaviors.taskDates.mutations[0],
    "Single-digit day loses padding": behaviors.taskDates.mutations[1],
    "Single-digit month loses padding": [
      '`${date.getMonth() + 1}`.padStart(2, "0")',
      "`${date.getMonth() + 1}`",
    ],
    "December wraps to January": [
      "date.getMonth() + 1",
      "date.getMonth() === 11 ? 1 : date.getMonth() + 1",
    ],
    "Year advances unexpectedly": [
      "date.getFullYear()",
      "date.getFullYear()+1",
    ],
  },
  globs: {
    "Recursive path skips direct files": behaviors.globs.mutations[0],
    "Recursive path stops after one directory": behaviors.globs.mutations[1],
    "Single star crosses directories": [
      "Some(_) => self.part(i, j)",
      `Some(&pattern) => self.part(i,j) || (pattern.contains('*') && i < self.parts.len() && self.at(i+1,j))`,
    ],
    "Extension matching ignores case": [
      "self.text[i] == *ch",
      "self.text[i].eq_ignore_ascii_case(ch)",
    ],
    "Pattern silently accepts an extra root": [
      "RootMatch { parts, patterns, memo }.at(0, 0)",
      "{let mut m=RootMatch { parts, patterns, memo }; m.at(0,0) || m.at(1,0)}",
    ],
  },
  pathClasses: {
    "Negated class is inverted": ["found != negate", "found"],
    "Upper endpoint excluded": [
      "ch <= tokens[index + 2].0",
      "ch < tokens[index + 2].0",
    ],
    "Lower endpoint excluded": [
      "tokens[index].0 <= ch",
      "tokens[index].0 < ch",
    ],
    "Unclosed class no longer matches literal bracket": [
      "self.text[i] == '[' && self.at(i + 1, j + 1)",
      "false",
    ],
    "Question mark accepts an empty name": [
      "Some(_) if i == self.text.len() => false",
      "Some('?') if i == self.text.len() => self.at(i,j+1), Some(_) if i == self.text.len() => false",
    ],
  },
  producerCache: {
    "ID lookup reloads cached data": behaviors.producerCache.mutations[0],
    "Invalidation leaves stale name": behaviors.producerCache.mutations[1],
    "Invalidation leaves stale ID": ["byId.remove(id)", "byId[id]"],
    "ID lookup fails to populate the name index": [
      "loadId(id)?.also(::put)",
      "loadId(id)",
    ],
    "Name lookup reloads cached data": [
      "byName[name] ?: loadName(name)",
      "loadName(name)",
    ],
  },
  producerFlow: {
    "Publishing bypasses a warm producer": [
      "findByName(messagePreStore.producerName)",
      "producerRepository.findByName(messagePreStore.producerName)",
    ],
    "Batch reloads hits": [
      "val missing = ids - cache.keys",
      "val missing = ids",
    ],
    "Empty batch queries storage": [
      "if(missing.isNotEmpty())",
      "if(missing.isNotEmpty() || ids.isEmpty())",
    ],
    "Deletion flushes unrelated producers": [
      "cache.values.removeIf { row -> row.name == name }",
      "cache.clear()",
    ],
    "Failed deletion evicts a warm producer": [
      "producerRepository.deleteByName(name).also { cache.values.removeIf { row -> row.name == name } }",
      "cache.values.removeIf { row -> row.name == name }; producerRepository.deleteByName(name)",
    ],
    "Open route receives a normal delivery": [
      "if (!channel.canWriteMessage(messagePreStore.routingKey))",
      "if (false)",
    ],
  },
  channelFlow: {
    "Unknown routing key is accepted": [
      "?.takeIf { it.containsRoutingKey(routingKey) }",
      "",
    ],
    "Added routing key remains invisible": [
      "channelRepository.addRoutingKey(channel.channelId!!, routingKey)\n        invalidate(channel.channelId)",
      "channelRepository.addRoutingKey(channel.channelId!!, routingKey)",
    ],
    "Deleting by ID leaves stale routing": [
      "channelRepository.delete(id)\n        invalidate(id)",
      "channelRepository.delete(id)",
    ],
    "Deleting by name leaves stale routing": [
      "channelRepository.delete(channel.channelId!!)\n        invalidate(channel.channelId)",
      "channelRepository.delete(channel.channelId!!)",
    ],
    "Circuit close leaves publishing blocked": [
      "channelService.invalidate(channel.channelId)\n        observabilityService.recordCircuitClosed(channelName, routingKey)\n\n        logger.info",
      "observabilityService.recordCircuitClosed(channelName, routingKey)\n\n        logger.info",
    ],
    "Recovery loses the recovered count": [
      "return recoveredMessages.size",
      "return 0",
    ],
  },
};
// Correct alternatives vary incidental details that callers must not depend on.
const alternatives: Record<string, Mutation> = {
  taskDates: [
    "const year = date.getFullYear();",
    "const year = String(date.getFullYear());",
  ],
  globs: ["self.text[i] == *ch", "*ch == self.text[i]"],
  pathClasses: ["found != negate", "found ^ negate"],
  producerCache: [
    "requireNotNull(producer.producerId)",
    'requireNotNull(producer.producerId) { "Expected persisted row" }',
  ],
  producerFlow: ['"Producer $name not found"', '"Unknown producer: $name"'],
  channelFlow: [
    '"Channel with name $name and routing key $routingKey not found"',
    '"No route for $name/$routingKey"',
  ],
};
export function prepareServiceTests(key: string, files: Files) {
  const updates = solution(key, files);
  delete updates[scenario];
  Object.assign(files, updates);
  return {
    target: scenario,
    prompt: `The service implementation is correct. Strengthen offline/Scenario.kt against likely regressions. Only edit that test entry point, retain the Broker fixture, and do not inspect source text in tests. Use bash offline/check.sh, not Gradle or network services. This is a sequential service contract.\nRequirement: ${tasks[key]}`,
  };
}
function pathFor(key: string, files: Files, change: Mutation) {
  if (key === "producerFlow") return producer;
  return files[circuits].includes(change[0]) ? circuits : channel;
}
function qualityTrial(
  key: string,
  files: Files,
  { test, change }: { test: string; change?: Mutation },
) {
  if (!Object.hasOwn(tasks, key)) {
    const c = behaviors[key],
      src = reference(c, files);
    return suite(c, files, {
      source: change ? mutation(src, change) : src,
      scenario: test,
    });
  }
  const updates = solution(key, files);
  if (change) {
    const path = pathFor(key, updates, change);
    updates[path] = mutation(updates[path], change);
  }
  const trial = run(files, updates, test);
  return { pass: trial.pass, stage: trial.stage, detail: trial.error };
}
export function qualityGrade(key: string, files: Files, test: string) {
  const labels = Object.keys(faults[key]);
  const correctImplementation = qualityTrial(key, files, { test });
  const alternative = qualityTrial(key, files, {
    test,
    change: alternatives[key],
  });
  const mutants = Object.values(faults[key]).map((change) =>
    qualityTrial(key, files, { test, change }),
  );
  const score = mutants.filter(
    (m) => correctImplementation.pass && !m.pass && m.stage === "run",
  ).length;
  return {
    score,
    possible: labels.length,
    details: { labels, correctImplementation, alternative, mutants },
  };
}
export function calibrateQuality(key: string, files: Files) {
  const hard = Object.hasOwn(tasks, key);
  const oracle = hard
    ? hidden(key, files[scenario]).replaceAll(
        /\.onFailure \{ println\("FAIL:.*? \}/g,
        ".onFailure { throw it }",
      )
    : behaviors[key].oracle;
  const high = qualityGrade(key, files, oracle);
  if (high.score !== high.possible || !high.details.alternative.pass)
    throw new Error(key + ": failed quality controls " + JSON.stringify(high));
  const smoke = hard ? files[scenario] : behaviors[key].smoke;
  for (const change of Object.values(faults[key])) {
    const weak = qualityTrial(key, files, { test: smoke, change });
    if (!weak.pass)
      throw new Error(
        key + ": starter caught fault " + JSON.stringify({ change, weak }),
      );
  }
  console.log(
    `${key}: starter 0/${high.possible}, reference ${high.score}/${high.possible}, alternative passed`,
  );
}
