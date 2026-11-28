import { useEffect, useState, type FormEvent } from "react";
import type { CallRecordBody } from "@ipe/assistant";
import type { CatalogueModel } from "@ipe/providers";
import { findModel } from "@ipe/providers";
import type { ConnectionView, IpeApi } from "../api.js";
import { callBody, Usage } from "./CallDetails.js";
import { Surface } from "./Surface.js";

function Capabilities({ model }: { model: CatalogueModel | null }) {
  if (!model) return <td colSpan={3}>Capabilities, billing, limits and price unknown</td>;
  const supported = new Set(model.capabilities);
  return <>
    <td>{(["text", "transcription", "image"] as const).map((kind) =>
      <div key={kind}>{({ text: "Text assistance", transcription: "Transcription", image: "Image generation" })[kind]}: {supported.has(kind) ? "yes" : "no"}</div>)}</td>
    <td>{model.billing === "subscription_allowance" ? "Subscription allowance" : "Separately charged balance"}
      {model.contextWindowTokens !== null && <div>Context: {model.contextWindowTokens.toLocaleString("en-US")} tokens</div>}
      {model.maxOutputTokens !== null && <div>Output: {model.maxOutputTokens.toLocaleString("en-US")} tokens</div>}
      <div>{model.limits ?? (model.contextWindowTokens === null && model.maxOutputTokens === null ? "Limits not stated" : "")}</div>
    </td>
    <td>{model.tiers?.map((tier, index) => <div key={index}>
      {model.tiers && model.tiers.length > 1 && <small>{tier.maxInputTokens === null ? "Remaining band" : `Up to ${tier.maxInputTokens} input tokens`}</small>}
      ${tier.inputPerMillion} in / ${tier.outputPerMillion} out
    </div>) ?? "Price not known"}</td>
  </>;
}

export function Providers({ api, hasProject, close }: { api: IpeApi; hasProject: boolean; close: () => void }) {
  const [views, setViews] = useState<ConnectionView[]>([]);
  const [history, setHistory] = useState<CallRecordBody[]>([]);
  const [id, setId] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    void Promise.all([api.providers(), hasProject ? api.calls() : []]).then(([all, records]) => {
      if (!current) return;
      setViews(all);
      setId(all.find((v) => v.connected)?.id ?? all[0]?.id ?? "");
      setHistory(records.map(callBody).filter((b): b is CallRecordBody => b !== null).reverse());
    }).catch((e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [api, hasProject]);
  const view = views.find((v) => v.id === id);
  async function act(action: "connect" | "test" | "disconnect") {
    setBusy(true);
    setError("");
    setKey("");
    try {
      if (action === "connect") await api.connectProvider(id, key);
      if (action === "test") await api.testProvider(id);
      if (action === "disconnect") await api.disconnectProvider(id);
      setViews(await api.providers());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const calls = history.filter((r) => r.provider === id);
  return <Surface title="Providers" busy={busy} close={close}>
    {error && <p role="alert">{error}</p>}
    {view ? <>
      <div className="connection-header">
        <label>Provider<select value={id} disabled={busy} onChange={(e) => { setId(e.target.value); setKey(""); setError(""); }}>
          {views.map((v) => <option value={v.id} key={v.id}>{v.name}</option>)}
        </select></label>
        <span role="status" className="connection-state">{busy ? "untested · Checking connection" : view.connected ? view.state : "Disconnected"}</span>
      </div>
      {view.reason && <p className="failure-reason">{view.reason}</p>}
      <form autoComplete="off" onSubmit={(e: FormEvent) => { e.preventDefault(); void act("connect"); }}>
        <label>Access key<input type="password" autoComplete="new-password" spellCheck={false} value={key} disabled={busy}
          onChange={(e) => setKey(e.target.value)} placeholder={view.connected ? "Enter a replacement key" : "Enter your provider key"} /></label>
        <p className="storage-note">{view.keyStore === "os" ? "Operating system secret store" : "Session memory · Enter the key again after closing the application."}</p>
        <div className="actions">
          <button className="primary" disabled={busy || !key.trim()}>Connect and test</button>
          <button type="button" disabled={busy || !view.connected} onClick={() => void act("test")}>Test connection</button>
          <button type="button" disabled={busy || !view.connected} onClick={() => void act("disconnect")}>Disconnect</button>
        </div>
      </form>
      <h3>Models and capabilities</h3>
      <p className="catalogue-source">Catalogue of {view.catalogue.consultedOn}<br />{view.catalogue.source.join(" · ")}</p>
      {view.models.length ? <table><thead><tr><th>Available model</th><th>Capabilities</th><th>Billing and limits</th><th>USD per million tokens</th></tr></thead>
        <tbody>{view.models.map((model) => <tr key={model.id}><td>{model.displayName}<small>{model.id}</small></td>
          <Capabilities model={findModel(view.catalogue, model.id, model.displayName)} /></tr>)}</tbody></table>
        : <p>Test a connection to list its available models.</p>}
      {hasProject && <><h3>Call history</h3>{calls.length ? <ol className="call-history">{calls.map((call, i) =>
        <li key={i}><strong>{call.question}</strong><small>{call.model} · {call.outcome}</small><Usage call={call} /></li>)}</ol>
        : <p>No calls to this provider in this project.</p>}</>}
    </> : !error && <p role="status">Loading connections</p>}
  </Surface>;
}
