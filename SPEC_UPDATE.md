# ENG-0009 requirement updates

### SPEC-AST-001

Status to set: IMPLEMENTED. ENG-0006 verified the interface. ENG-0009 verifies the outstanding degraded case through the ask action.

Implementation: `packages/assistant/src/index.ts`, `packages/providers/src/context.ts`, `packages/kernel/src/kernel.ts`, `apps/desktop/src/main/service.ts`, `apps/desktop/src/renderer/Ask.tsx`, `apps/desktop/src/renderer/CallDetails.tsx`.

**Replacement coverage note.** Nominal: the author chooses a connection and a scope. The answer appears as a proposed object anchored to the passages sent, with the call record as a dependency. The inspector shows the model, the material considered and the manuscript version. A project scope anchors the answer to each unit with text. Accepting, rejecting or deleting the answer leaves the manuscript unchanged. Limit: the product records an empty answer and reports it in the inspector. Error: a failed call leaves its failure on the record and creates no answer (SPEC-PRV-006). Degraded: when the unit is rewritten during the call, the answer rests on the version sent. Its anchor keeps the text the fake provider received, reports the current passage as changed and marks the answer stale (`packages/assistant/test/ask.test.ts` | `TST-AST-001c: when the unit changes during the call, the proposed answer keeps the text sent and is stale`). Exclusion: manuscript edits proposed by the assistant (J-GEN), proactive suggestions and several providers in one action.

| File | Exact test title |
|---|---|
| `e2e/providers.spec.ts` | `TST-AST-001a: ask about a chapter, inspect the proposed answer and accept it with its provenance` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001b: the answer object is proposed, of origin assistant, anchored to the scope's passages, depends on the call record, and the manuscript is unchanged` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001c: when the unit changes during the call, the proposed answer keeps the text sent and is stale` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001d: call and answer titles keep a question at the limit and cut three characters from the limit on overflow` |
| `e2e/providers.spec.ts` | `passage and project previews match the sent material and empty answers can be rejected or deleted` |

### SPEC-KER-004

Status to set: IMPLEMENTED. Keep the existing coverage of recovery, unreadable history and the unconfirmed folder bound. Add to the nominal and error cases: object creation accepts anchor ranges in a named manuscript version. Omitting the version selects the current one. The kernel refuses a new object naming an unknown version with `unknown_version`. An existing object whose recorded version is missing remains available through its provenance chain.

Implementation: `packages/kernel/src/types.ts`, `packages/kernel/src/kernel.ts`, `packages/kernel/src/anchors.ts`.

| File | Exact test title |
|---|---|
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004a: any earlier version of a unit is recovered byte for byte` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004b: an object naming a missing version is reported unverifiable and kept` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004c: a project with corrupted history opens with its current text editable` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004d: omitting the version grounds a new object in the current text` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004e: creating against an earlier version resolves the passage as a subsequent edit would` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004f: an unknown version is refused before an object or a journal entry is written` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004g: anchor units, ranges and missing text are checked in the named version` |
| `packages/kernel/test/ker-004.test.ts` | `TST-KER-004h: an unchanged repeated passage keeps its range while a stale dependency makes the new object stale` |
