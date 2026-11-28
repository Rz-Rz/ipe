import { setTimeout as delay } from "node:timers/promises";
import { FakeProvider, ProviderError, type Provider } from "../packages/providers/src/index.js";
import { ClaudeProvider } from "../packages/providers-claude/src/index.js";
import { IpeService } from "../apps/desktop/src/main/service.js";
import { main as serve } from "../apps/desktop/src/bridge/run.js";
import { capture, resetFixture, scenario } from "./provider-fixture.js";

import { host } from "./addresses.js";

function fixture(id: string, name: string): Provider {
  const template = new FakeProvider();
  return {
    id, name, catalogue: { ...template.catalogue, provider: id },
    async models(key, signal) {
      if (scenario().offline) throw new ProviderError("no_network", "The test provider is offline.");
      return template.models(key, signal);
    },
    async complete(key, request, signal) {
      const settings = scenario();
      const fake = new FakeProvider();
      fake.answer = () => settings.answer ?? "Mara counts the boats twice.";
      fake.usage = () => settings.usage === undefined ? { inputTokens: 80, outputTokens: 12 } : settings.usage;
      fake.failWith = settings.failure ?? null;
      capture(id, request);
      if (settings.delay) await delay(settings.delay, undefined, { signal: signal as AbortSignal });
      return fake.complete(key, request, signal);
    },
  };
}

export async function main(port: number) {
  resetFixture();
  process.on("exit", resetFixture);
  const claude = new ClaudeProvider({ fetch: async () => { throw new Error("Live network is disabled in tests."); } });
  await serve(port, new IpeService(undefined, undefined, [claude, fixture("fake", "Fake provider"), fixture("second", "Second provider")]), host);
}
