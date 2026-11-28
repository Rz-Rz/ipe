import { ask, type AskResult, type CallRecordBody, type Connection } from "@ipe/assistant";
import { nodeHash } from "@ipe/adapters-node";
import type { IpeObject, Kernel } from "@ipe/kernel";
import { assembleContext, previewOf, ProviderError, type Scope } from "@ipe/providers";
import type { AskPreview } from "../api.js";

export function review(kernel: Kernel, scope: Scope, question: string, instructions: string): AskPreview {
  if (!["project", "passage", "unit"].includes(scope?.kind)) throw new Error("Choose a valid scope.");
  const context = assembleContext(kernel, scope, { question, instructions });
  const fingerprint = nodeHash.sha256(JSON.stringify([kernel.currentVersion()?.id, context]));
  return { ...previewOf(context), fingerprint };
}

type Settlement = { result: AskResult } | { error: unknown };

export class RunningCalls {
  private readonly active = new Map<string, { controller: AbortController; settled: Promise<Settlement> }>();

  start(kernel: Kernel, connection: Connection, scope: Scope, question: string, instructions: string): Promise<string> {
    const controller = new AbortController();
    return new Promise<string>((resolve, reject) => {
      let callId: string | undefined;
      const settled = ask(kernel, scope, question, {
        connection, instructions, signal: controller.signal,
        onRecordCreated: (id) => {
          callId = id;
          this.active.set(id, { controller, settled });
          resolve(id);
        },
      }).then((result): Settlement => ({ result }), (error: unknown): Settlement => {
        if (error instanceof ProviderError && "record" in error) {
          const record = error.record as IpeObject;
          const body = record.body as CallRecordBody;
          return { result: { record, answer: null, failure: body.failure, cost: body.cost } };
        }
        reject(error);
        return { error };
      });
      // A closed renderer may never collect its result. The durable copy is the project record.
      void settled.then(() => {
        if (callId && this.active.has(callId)) {
          const id = callId;
          setTimeout(() => this.active.delete(id), 60_000).unref();
        }
      });
    });
  }

  async result(id: string): Promise<AskResult> {
    const call = this.active.get(id);
    if (!call) throw new Error("This call has ended. Read its record in Objects.");
    const settled = await call.settled;
    this.active.delete(id);
    if ("error" in settled) throw settled.error;
    return settled.result;
  }

  cancel(id: string): void {
    this.active.get(id)?.controller.abort();
  }
}
