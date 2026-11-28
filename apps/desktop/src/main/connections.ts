import { ActionError, type Connection } from "@ipe/assistant";
import { ClaudeProvider } from "@ipe/providers-claude";
import { ProviderError, failureFromThrown, type Provider } from "@ipe/providers";
import type { ConnectionView, ProviderChoice } from "../api.js";
import { KeyStore } from "./key-store.js";

const CALL_TIMEOUT_MS = 120_000;
const callTimeout = () => AbortSignal.timeout(CALL_TIMEOUT_MS);

function realProvider(): Provider {
  return new ClaudeProvider({ fetch: (url, init) => fetch(url, { ...init, signal: (init.signal as AbortSignal | undefined) ?? null }) });
}

export class Connections {
  private readonly views = new Map<string, ConnectionView>();

  constructor(private readonly keys = new KeyStore(), private readonly registry: Provider[] = [realProvider()]) {}

  private provider(id: string): Provider {
    const provider = this.registry.find((p) => p.id === id);
    if (!provider) throw new ActionError("no_provider", "Choose an available provider.");
    return provider;
  }

  private connectionView(provider: Provider): ConnectionView {
    return this.views.get(provider.id) ?? {
      id: provider.id, name: provider.name, catalogue: provider.catalogue, keyStore: this.keys.mode,
      models: [], reason: null, state: "untested", connected: this.keys.has(provider.id),
    };
  }

  async providers(): Promise<ConnectionView[]> {
    return this.registry.map((provider) => this.connectionView(provider));
  }

  async connectProvider(id: string, key: string): Promise<ConnectionView> {
    this.provider(id);
    if (typeof key !== "string" || !key.trim()) throw new Error("Enter an access key.");
    this.keys.set(id, key.trim());
    return this.testProvider(id);
  }

  async testProvider(id: string): Promise<ConnectionView> {
    const provider = this.provider(id);
    const key = this.keys.get(id);
    if (!key) throw new ActionError("no_provider", "Connect a key before testing.");
    const pending: ConnectionView = { ...this.connectionView(provider), connected: true, models: [], state: "untested", reason: null };
    this.views.set(id, pending);
    let result: ConnectionView;
    try {
      const listed = await provider.models(key, callTimeout());
      const models = listed.filter((model) => !model.id.includes(key)).map((model) => ({
        ...model, displayName: model.displayName.replaceAll(key, "[redacted]"), lifecycle: model.lifecycle?.replaceAll(key, "[redacted]") ?? null,
      }));
      result = { ...pending, models, state: "working" };
    } catch (error) {
      const failure = failureFromThrown(error);
      const refused = ["auth_refused", "billing_refused", "invalid_request"].includes(failure.state);
      result = { ...pending, state: refused ? "refused" : "unreachable", reason: (failure.providerMessage || failure.message).replaceAll(key, "[redacted]") };
    }
    if (this.views.get(id) === pending) this.views.set(id, result);
    return this.connectionView(provider);
  }

  async disconnectProvider(id: string): Promise<void> {
    this.provider(id);
    this.keys.remove(id);
    this.views.delete(id);
  }

  protected choice(choice: ProviderChoice): Connection {
    const provider = this.provider(choice.provider);
    const key = this.keys.get(provider.id);
    if (!key) throw new ActionError("no_provider", "Connect a provider and choose it for this question.");
    const model = this.connectionView(provider).models.find((m) => m.id === choice.model);
    if (!model) throw new ActionError("no_model", "Choose one of the tested connection's models.");
    // Provider diagnostics can quote request headers, including in a successful response.
    const guarded: Provider = {
      id: provider.id, name: provider.name, catalogue: provider.catalogue, models: provider.models.bind(provider),
      complete: async (credential, request, signal) => {
        const timeout = callTimeout();
        const networkSignal = signal ? AbortSignal.any([signal as AbortSignal, timeout]) : timeout;
        try {
          const response = await provider.complete(credential, request, networkSignal);
          timeout.throwIfAborted();
          return {
            ...response,
            text: response.text.replaceAll(key, "[redacted]"),
            requestId: response.requestId?.replaceAll(key, "[redacted]") ?? null,
            stopReason: response.stopReason?.replaceAll(key, "[redacted]") ?? null,
          };
        } catch (error) {
          const failure = failureFromThrown(error, networkSignal);
          let message = failure.message;
          if (failure.providerMessage && !message.includes(failure.providerMessage)) message += ": " + failure.providerMessage;
          if (failure.state === "unparseable" && failure.status !== null && !message.includes(String(failure.status))) {
            message += ` (status ${failure.status})`;
          }
          throw new ProviderError(failure.state, message.replaceAll(key, "[redacted]"),
            failure.providerMessage?.replaceAll(key, "[redacted]") ?? null, failure.retryAfterSeconds, failure.status);
        }
      },
    };
    return { provider: guarded, key, model: model.id, displayName: model.displayName };
  }
}
