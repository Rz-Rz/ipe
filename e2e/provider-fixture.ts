import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { CompletionRequest, FakeFailure, Usage } from "../packages/providers/src/index.js";

import { host } from "./addresses.js";

export interface Scenario {
  offline?: boolean;
  answer?: string;
  usage?: Usage | null;
  failure?: FakeFailure;
  delay?: number;
}

// The bridge owns one fixed port, with one scenario and request log per run.
const file = path.join(os.tmpdir(), `ipe-e2e-provider-${host}.json`);
const log = file + ".requests";

export function configure(scenario: Scenario): void {
  fs.writeFileSync(file + ".new", JSON.stringify(scenario));
  fs.renameSync(file + ".new", file);
}

export function scenario(): Scenario {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

export function capture(provider: string, request: CompletionRequest): void {
  fs.appendFileSync(log, JSON.stringify({ provider, ...request }) + "\n");
}

export function requests(): Array<CompletionRequest & { provider: string }> {
  return fs.existsSync(log) ? fs.readFileSync(log, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line)) : [];
}

export function resetFixture(): void {
  for (const name of [file, file + ".new", log]) fs.rmSync(name, { force: true });
}
