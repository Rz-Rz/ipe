# Acceptance updates for ENG-0006

Apply these statuses with the verified worktree changes at integration.

### SPEC-PRV-001

Set the status to **IMPLEMENTED**.

Implementation paths

- `apps/desktop/src/main/key-store.ts`
- `apps/desktop/src/main/connections.ts`
- `apps/desktop/src/main/main.ts`
- `apps/desktop/src/renderer/Providers.tsx`
- `apps/desktop/src/api.ts`

Planned tests

- `e2e/providers.spec.ts` | `TST-PRV-001a: connect, test, replace and disconnect a key as the provider changes state`
- `e2e/electron.spec.ts` | `TST-PRV-001b: the Electron key store leaves no clear key in project or application data and honours its stated lifetime`
- `e2e/providers.spec.ts` | `TST-PRV-001b: connecting a key leaves no clear copy in the project or browser application data`

The browser case scans the closed browser profile and project. The Electron case scans the actual application data folder and project after shutdown, then checks the advertised lifetime after restart. The desktop key-store unit test also exercises ciphertext restoration and erasure.

### SPEC-PRV-002

Set the status to **IMPLEMENTED**.

Implementation paths

- `packages/providers/src/catalogue.ts`
- `packages/providers-claude/src/catalogue.ts`
- `packages/assistant/src/index.ts`
- `apps/desktop/src/main/connections.ts`
- `apps/desktop/src/renderer/Providers.tsx`
- `apps/desktop/src/renderer/CallDetails.tsx`

Planned tests

- `packages/providers-claude/test/catalogue.test.ts` | `TST-PRV-002a: the capability table and the prices come from the catalogue, with the source and the date it states; an unknown model yields price not known`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-002b: after a call, the usage recorded equals the usage the provider reported; the estimate is marked as an estimate; a provider reporting no usage yields not reported`

The panel lists the reachable models with their catalogue source, date, capabilities, billing, price bands and stated limits. Call records supply the usage and cost. The browser cases TST-AST-001a and TST-PRV-004a exercise estimates and unpriced models. The passage and project test exercises missing usage.

### SPEC-PRV-003

Set the status to **IMPLEMENTED**.

Implementation paths

- `packages/providers/src/context.ts`
- `packages/assistant/src/index.ts`
- `apps/desktop/src/main/ask.ts`
- `apps/desktop/src/main/service.ts`
- `apps/desktop/src/renderer/Ask.tsx`

Planned tests

- `packages/assistant/test/ask.test.ts` | `TST-PRV-003a: the request a fake provider captures holds every item of the scope and nothing outside it, for a passage, a unit and the whole project`
- `packages/providers/test/context.test.ts` | `TST-PRV-003b: the preview lists each item with its size and a total equal to the size of what is sent`

The renderer includes the question before sending. The browser checks a chapter, a CRLF passage and the whole project. The service rejects a changed preview before creating a record.

### SPEC-PRV-004

Set the status to **IMPLEMENTED**.

Implementation paths

- `packages/assistant/src/index.ts`
- `apps/desktop/src/main/service.ts`
- `apps/desktop/src/main/connections.ts`
- `apps/desktop/src/renderer/Ask.tsx`
- `apps/desktop/src/renderer/Providers.tsx`

Planned tests

- `e2e/providers.spec.ts` | `TST-PRV-004a: switch providers without changing the instructions or existing objects and record the chosen model`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-004b: an action with no provider chosen is refused with code no_provider and the gesture named; nothing is sent`

The project owns its instructions in `.ipe/instructions.md`. The second test provider receives the same instructions and question with its explicitly selected model. Existing object files retain their bytes. Disconnection retains the readable call record.

### SPEC-PRV-006

Set the status to **IMPLEMENTED**.

Implementation paths

- `packages/providers/src/failures.ts`
- `packages/providers-claude/src/index.ts`
- `packages/assistant/src/index.ts`
- `apps/desktop/src/main/ask.ts`
- `apps/desktop/src/main/connections.ts`
- `apps/desktop/src/renderer/Ask.tsx`

Planned tests

- `packages/assistant/test/ask.test.ts` | `TST-PRV-006a: authentication refused, rate limited, timed out, overloaded and no network each yield their state and reason; the project is unchanged`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-006b: a call cancelled by the author leaves a record with outcome cancelled and no derived object, before and after the provider answered`

All ten failure states have browser coverage for the reason and author controls. A running request can be cancelled using its actual record identifier. The author can retry or abandon. The cancellation window during creation of the answer itself remains as documented in ENG-0005.

### SPEC-AST-001

Set the status to **PARTIAL**.

Implementation paths

- `packages/assistant/src/index.ts`
- `packages/providers/src/context.ts`
- `apps/desktop/src/renderer/Ask.tsx`
- `apps/desktop/src/renderer/App.tsx`
- `apps/desktop/src/renderer/CallDetails.tsx`

Planned tests

- `e2e/providers.spec.ts` | `TST-AST-001a: ask about a chapter, inspect the proposed answer and accept it with its provenance`
- `packages/assistant/test/ask.test.ts` | `TST-AST-001b: the answer object is proposed, of origin assistant, anchored to the scope's passages, depends on the call record, and the manuscript is unchanged`

ENG-0009 owns the degraded case where scoped text changes during the call. The call record keeps the version sent. Creating an answer anchored to that version and marking it stale against the changed text still requires ENG-0009.
