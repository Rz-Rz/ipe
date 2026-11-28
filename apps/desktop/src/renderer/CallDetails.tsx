import type { AnswerBody, CallRecordBody } from "@ipe/assistant";
import type { IpeObject, ProvenanceChain } from "@ipe/kernel";
import { formatEstimate, type Preview } from "@ipe/providers";

export function callBody(object: IpeObject | undefined): CallRecordBody | null {
  if (object?.kind !== "call" || object.provenance.action !== "call") return null;
  const body = object.body as Partial<CallRecordBody> | null;
  return typeof body?.model === "string" && Array.isArray(body.sent?.items) ? body as CallRecordBody : null;
}

export function Material({ preview }: { preview: Preview }) {
  return <>
    <ul className="material-list">{preview.items.map((item, i) =>
      <li key={i}><span><small>{item.kind}</small>{item.title}</span><span>{item.characters} characters</span></li>
    )}</ul>
    <p className="material-total">Total <strong>{preview.total} characters</strong></p>
  </>;
}

export function Usage({ call }: { call: CallRecordBody }) {
  return <div className="usage">
    <div>{call.usage ? `${call.usage.inputTokens} input tokens · ${call.usage.outputTokens} output tokens` : "Usage not reported"}</div>
    {call.cost && call.cost.kind !== "not_reported" && <div>{formatEstimate(call.cost)}</div>}
    {call.cost?.kind === "estimate" && <small>{call.cost.source.join(" · ")}</small>}
  </div>;
}

export function CallDetails({ chain, decide }: { chain: ProvenanceChain; decide: (action: "accept" | "reject" | "delete") => Promise<void> }) {
  const answer = chain.object.kind === "answer" && chain.object.provenance.action === "ask" ? chain.object.body as AnswerBody | null : null;
  const record = answer ? chain.dependencies.find((o) => o.kind === "call") : chain.object;
  const call = callBody(record);
  return <>
    {answer && <>
      <p className="answer-body">{answer.text || "The provider returned an empty answer."}</p>
      <div className="actions">
        {chain.object.provenance.approval === "proposed" && <>
          <button onClick={() => void decide("accept")}>Accept</button>
          <button onClick={() => void decide("reject")}>Reject</button>
        </>}
        <button onClick={() => void decide("delete")}>Delete</button>
      </div>
    </>}
    {call && <section className="call-details">
      <dl><dt>Provider</dt><dd>{call.provider}</dd><dt>Model</dt><dd>{call.model}</dd>
        <dt>Version sent</dt><dd>{call.version ?? "No version recorded"}</dd>
        <dt>Outcome</dt><dd>{call.outcome}</dd></dl>
      {call.failure && <p>{call.failure.state}: {call.failure.providerMessage || call.failure.message}</p>}
      <h3>Material considered</h3><Material preview={call.sent} /><Usage call={call} />
    </section>}
  </>;
}
