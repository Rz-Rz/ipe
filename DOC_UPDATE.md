# Documentation update for ENG-0006

The desktop README now describes key storage, provider testing, capability and price disclosure, question previews, project instructions, call outcomes and answer review. The edits are present in `apps/desktop/README.md`.

For the coordinator, replace Sections 7 and 8 of `docs/PROVIDER_DESIGN.md` with the following text.

## 7. The key store

Electron stores a JSON map from provider identifier to base64 ciphertext at `app.getPath("userData")/providers.json`. It encrypts and decrypts with `safeStorage` and replaces the file atomically. On Linux the basic text backend has no operating system secret store. That backend and unavailable encryption both select session memory. The interface identifies the store. A restored encrypted connection starts untested. Connecting stores the key and requests the provider's model list. Retesting uses the stored key. Disconnecting erases its entry. Project folders and the application data folder must be separate.

The standalone HTTP bridge and the optional bridge in Electron each use session memory for credentials. The optional bridge shares the open project with the desktop. Its browser clients connect their own keys. Only the explicit test bridge registers fake providers.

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
