# ENG-0006: documentation impacts, one block per requirement

A block with `impact :` names what a document outside the scope of this session must say now; the coordinator applies it at integration. A block with `sans_impact :` states why no document changes. `apps/desktop/README.md`, inside the scope, is already updated: it describes connecting and testing a provider, key storage, scoped questions, project instructions, call review and the test bridge.

## SPEC-PRV-001

impact : docs/PROVIDER_DESIGN.md, Section 7, replaced by the text of "Replacement of Section 7" below: the encrypted map in the application data folder, the Linux basic text backend treated as no secret store, session memory and how the interface states it, the separation of the project folder from the application data folder, the bridges keeping keys in memory.

## SPEC-PRV-002

sans_impact : the capability table, the billing, the limits and the three answers of a cost are those Section 3 of docs/PROVIDER_DESIGN.md states; the providers panel and the call details display them as delivered by ENG-0005.

## SPEC-PRV-003

impact : docs/PROVIDER_DESIGN.md, Section 8, replaced by the text of "Replacement of Section 8" below: the preview includes the question in its items and total, and carries a fingerprint of the assembled material and of the version read, checked again before the ask action starts.

## SPEC-PRV-004

impact : docs/PROVIDER_DESIGN.md, Section 8 (below): the project's instructions are read from and written to `.ipe/instructions.md`. impact : docs/FORMAT.md, Section 1, item 3: the list of files under `.ipe/` that are not JSON becomes four, with this sentence appended: "and the project's instructions to the assistant, `.ipe/instructions.md`, a UTF-8 Markdown text in no provider's format, absent when the author wrote none (an absent file reads as empty instructions)." impact : docs/FORMAT.md, Section 8, a new item 7: "Read `.ipe/instructions.md`, when present, for the instructions the author gives the assistant."

## SPEC-PRV-006

impact : docs/PROVIDER_DESIGN.md, Section 8 (below): `ask` returns the identifier of the running call record as soon as it exists; `callResult` awaits the outcome, which carries the recorded failure state; `cancelCall` addresses the record by that identifier; a retry creates a new record.

## SPEC-AST-001

sans_impact : the answer object, its anchors and its provenance are those Section 5 of docs/PROVIDER_DESIGN.md states; the degraded case (the scoped text changed during the call) stays with ENG-0009, which corrects Section 5 when it is held.

# Replacement text

## Replacement of Section 7

## 7. The key store

Electron stores a JSON map from provider identifier to base64 ciphertext at `app.getPath("userData")/providers.json`. It encrypts and decrypts with `safeStorage` and replaces the file atomically. On Linux the basic text backend has no operating system secret store. That backend and unavailable encryption both select session memory. The interface identifies the store. A restored encrypted connection starts untested. Connecting stores the key and requests the provider's model list. Retesting uses the stored key. Disconnecting erases its entry. Project folders and the application data folder must be separate.

The standalone HTTP bridge and the optional bridge in Electron each use session memory for credentials. The optional bridge shares the open project with the desktop. Its browser clients connect their own keys. Only the explicit test bridge registers fake providers.

## Replacement of Section 8

## 8. Channel additions

```ts
providers(): Promise<ConnectionView[]>;
connectProvider(id: string, key: string): Promise<ConnectionView>;
testProvider(id: string): Promise<ConnectionView>;
disconnectProvider(id: string): Promise<void>;
readInstructions(): Promise<string>;
writeInstructions(text: string): Promise<void>;
previewAsk(scope: Scope, question: string): Promise<AskPreview>;
ask(scope: Scope, question: string, choice: ProviderChoice, fingerprint: string): Promise<string>;
callResult(callId: string): Promise<AskResult>;
cancelCall(callId: string): Promise<void>;
calls(): Promise<IpeObject[]>;
```

A connection view includes the provider identifier and name, whether it is connected, its test state and reason, live models, dated catalogue and key store (`os` or `session`). The model list and completion use a caller-armed network timeout. Project instructions are read from and written to `.ipe/instructions.md`. An absent file supplies empty instructions.

The preview includes the question in its item sizes and total. Its fingerprint covers the assembled material and the version read. The service checks the fingerprint again before starting the ask action on the chosen provider and model. A mismatch requires the author to review the preview again. The ask call returns the running call record's identifier as soon as the record exists. The renderer can then await the result and cancel by that identifier while it waits. A provider failure returns the recorded failure through the result. Retry creates a new record. The inspectable record and its dependent answer persist in the project after disconnection.
