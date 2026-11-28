import { useEffect, useMemo, useState } from "react";
import type { AskResult } from "@ipe/assistant";
import type { Scope } from "@ipe/providers";
import type { AskPreview, ConnectionView, IpeApi } from "../api.js";
import { Material } from "./CallDetails.js";
import { Surface } from "./Surface.js";

interface AskProps {
  api: IpeApi;
  unit: string | null;
  title: string;
  passage: Extract<Scope, { kind: "passage" }> | null;
  close: () => void;
  onResult: (result: AskResult) => Promise<void>;
}

export function Ask({ api, unit, title, passage, close, onResult }: AskProps) {
  const [kind, setKind] = useState<Scope["kind"]>(passage ? "passage" : unit ? "unit" : "project");
  const [connections, setConnections] = useState<ConnectionView[]>([]);
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [question, setQuestion] = useState("");
  const [instructions, setInstructions] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [review, setReview] = useState<{ request: object; preview: AskPreview } | null>(null);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<AskResult["failure"]>(null);
  const [busy, setBusy] = useState(false);
  const [callId, setCallId] = useState("");
  const scope = useMemo<Scope>(() => {
    if (kind === "passage" && passage) return passage;
    if (kind === "unit" && unit) return { kind, unit };
    return { kind: "project" };
  }, [kind, unit, passage]);
  const request = useMemo(() => ({ scope, question, saved, revision }), [scope, question, saved, revision]);
  const preview = review?.request === request ? review.preview : null;
  const connection = connections.find((v) => v.id === provider);
  useEffect(() => {
    let active = true;
    void Promise.all([api.providers(), api.readInstructions()]).then(([all, instructionText]) => {
      if (!active) return;
      setConnections(all.filter((v) => v.connected));
      setInstructions(instructionText);
      setSaved(instructionText);
    }).catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [api]);
  useEffect(() => {
    let active = true;
    if (request.saved !== null) {
      void api.previewAsk(request.scope, request.question).then((value) => {
        if (active) setReview({ request, preview: value });
      }).catch((e: Error) => { if (active) setError(e.message); });
    }
    return () => { active = false; };
  }, [api, request]);

  async function saveInstructions() {
    setBusy(true);
    setError("");
    try {
      await api.writeInstructions(instructions);
      setSaved(instructions);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!preview || busy) return;
    setError("");
    setFailure(null);
    setBusy(true);
    try {
      const id = await api.ask(scope, question, { provider, model }, preview.fingerprint);
      setCallId(id);
      const result = await api.callResult(id);
      setFailure(result.failure);
      await onResult(result);
      if (result.answer) close();
    } catch (e) {
      setError((e as Error).message);
      setRevision((n) => n + 1);
    } finally {
      setBusy(false);
      setCallId("");
    }
  }
  const ready = !busy && preview && instructions === saved && question.trim() && connection && model;
  return <Surface title="Ask about the manuscript" busy={busy} close={close}>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy || !!failure}>
      <label>Scope<select value={kind} onChange={(e) => setKind(e.target.value as Scope["kind"])}>
        {passage && <option value="passage">Selected passage in {title}</option>}
        {unit && <option value="unit">Current unit · {title}</option>}
        <option value="project">Whole project</option>
      </select></label>
      <div className="choice-row">
        <label>Connection<select value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }}>
          <option value="">Choose a connection</option>{connections.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select></label>
        <label>Model<select disabled={!connection?.models.length} value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="">Choose a model</option>{connection?.models.map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
        </select></label>
      </div>
      {saved !== null && (!connections.length || (connection && !connection.models.length)) &&
        <p className="storage-note">Open Providers to connect a key and test its models.</p>}
      <label>Question<textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
      <details className="instructions"><summary>Project instructions</summary>
        <label>Instructions<textarea rows={3} value={instructions} disabled={saved === null} onChange={(e) => setInstructions(e.target.value)} /></label>
        <button disabled={saved === instructions || saved === null} onClick={() => void saveInstructions()}>Save instructions</button>
      </details>
    </fieldset>
    <section aria-label="Material to send" className="preview"><h3>Material to send</h3>
      {preview ? <Material preview={preview} /> : <p>{error ? "Preview unavailable" : "Preparing preview"}</p>}
    </section>
    {failure && <div className="failure-card" role="alert"><strong>{failure.state}</strong><p>{failure.message}</p>
      {failure.retryAfterSeconds !== null && <p>Retry after {failure.retryAfterSeconds} seconds.</p>}</div>}
    <div className="actions">
      {callId ? <button onClick={() => void api.cancelCall(callId).catch((e: Error) => setError(e.message))}>Cancel call</button> :
        <button className="primary" disabled={!ready} onClick={() => void send()}>{failure ? "Retry" : "Send question"}</button>}
      {failure && <button onClick={close}>Abandon</button>}
      {busy && <span role="status">{callId ? "Waiting for the provider" : "Working"}</span>}
    </div>
  </Surface>;
}
