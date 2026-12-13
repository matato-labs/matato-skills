export type Review = {
  facts: number;
  language: number;
  reading: number;
  note: string;
};
export type Result = {
  skill: string;
  id: string;
  question: string;
  answer: string;
  model: string;
  revision: string;
  pi: string;
  usage: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    totalTokens: number;
    cost: { total: number };
  };
};
export type Trial = Result & Review & { file: string };
export const checks = {
  flags: [
    "Returns B",
    "First inline match wins",
    "Inline beats earlier standalone",
    "Missing next argument gives an empty string",
  ],
  transfer: [
    "Local path and configured web URL without host",
    "SSH prepares storage before SCP",
    "Remote path and host URL used for POST",
    "Failed copy notifies and prevents POST",
  ],
  delivery: [
    "Started is an acknowledgement",
    "Chat receives grouped results without a new turn",
    "JSON waits and continues with results",
    "Shutdown aborts, waits and cleans up",
  ],
};
export const skills = ["understand", "explain", "diagrams"];
export function rank(trials: Array<Trial>) {
  const totals = skills.map((skill) => {
    const rows = trials.filter((t) => t.skill === skill);
    if (
      rows.length !== Object.keys(checks).length ||
      Object.keys(checks).some((id) => !rows.some((r) => r.id === id))
    )
      throw new Error(`Missing or duplicate answers for ${skill}`);
    const sum = (get: (row: Trial) => number) =>
      rows.reduce((n, r) => n + get(r), 0);
    const average = (get: (row: Trial) => number) => sum(get) / rows.length;
    if (
      !rows.every(({ usage }) => usage.totalTokens > 0 && usage.cost.total > 0)
    )
      throw new Error("Missing token or price data");
    return {
      skill,
      tokens: sum((r) => r.usage.totalTokens),
      cost: sum((r) => r.usage.cost.total),
      output: sum((r) => r.usage.output),
      cached: sum((r) => r.usage.cacheRead + r.usage.cacheWrite),
      input: sum((r) => r.usage.input),
      facts: average((r) => r.facts),
      language: average((r) => r.language),
      reading: average((r) => r.reading),
    };
  });
  const cheapest = Math.min(...totals.map((t) => t.cost));
  const shortest = Math.min(...totals.map((t) => t.tokens));
  return totals
    .map((t) => {
      const efficiency = shortest / t.tokens,
        price = cheapest / t.cost;
      const score =
        10 * t.facts +
        5 * t.language +
        5 * t.reading +
        10 * efficiency +
        10 * price;
      return { ...t, score, efficiency, price };
    })
    .sort((a, b) => b.score - a.score);
}
