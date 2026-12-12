export type Project = {
  repo: string;
  sha: string;
  files: Array<string>;
  proposals: Array<[proposal: string, fits: boolean, owner: string]>;
};
export type Mutation = [from: string, to: string];
export type Behavior = {
  contract: string;
  testFile: string;
  command: Array<string>;
  smoke: string;
  oracle: string;
  mutations: Array<Mutation>;
  target?: string;
  starter?: string;
  reference?: string;
  build?: Array<string>;
  dependencies?: Array<string>;
};
export const skills = ["coding", "architecture", "testing-quality"] as const;
export type Skill = (typeof skills)[number];
export type Files = Record<string, string>;
export type RunOptions = {
  skill: Skill;
  model: string;
  thinking: string;
  timeout: number;
  out: string;
};
export type Usage = {
  model: string;
  provider: string;
  elapsedMs?: number;
  costUsd?: number;
  turns: number;
  tokens: number;
};
export type Submission = {
  target: string;
  artifact: string | null;
  submittedTest: string | null;
  modifiedInputs: Array<string>;
  usage: Usage;
};
export type Arm = "baseline" | "skill";
