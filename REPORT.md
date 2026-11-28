## Result

FAIL

1. Met. TST-PRV-001a and both transport cases of TST-PRV-001b cover connection testing, storage disclosure, restart and disconnection. The key-store unit test covers encrypted restoration and erasure.
2. Met. TST-AST-001a, TST-PRV-004a, the passage and project browser test, and the ten-state failure browser test cover preview, usage and cost, provider choice, provenance, author decisions, instructions, retry, abandon and cancellation.
3. Met. All four required identifiers ran in the browser against the test bridge. The Electron smoke test and the Electron case of TST-PRV-001b also passed.
4. Met. The browser tests captured the five gestures listed below.
5. Not met in full. The report, acceptance updates and documentation edits are present. The required committed delivery is unmet. Git could not create the worktree index lock on its read-only mount. The coordinator must preserve and commit these changes before integration.

## Requirements

### SPEC-PRV-001

The browser case scans the closed browser profile and project. The Electron case scans the actual application data folder and project after shutdown, then checks the advertised lifetime after restart. The desktop key-store unit test also exercises ciphertext restoration and erasure.

- `e2e/providers.spec.ts` | `TST-PRV-001a: connect, test, replace and disconnect a key as the provider changes state`
- `e2e/electron.spec.ts` | `TST-PRV-001b: the Electron key store leaves no clear key in project or application data and honours its stated lifetime`
- `e2e/providers.spec.ts` | `TST-PRV-001b: connecting a key leaves no clear copy in the project or browser application data`

### SPEC-PRV-002

The panel lists the reachable models with their catalogue source, date, capabilities, billing, price bands and stated limits. Call records supply the usage and cost. The browser cases TST-AST-001a and TST-PRV-004a exercise estimates and unpriced models. The passage and project test exercises missing usage.

- `packages/providers-claude/test/catalogue.test.ts` | `TST-PRV-002a: the capability table and the prices come from the catalogue, with the source and the date it states; an unknown model yields price not known`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-002b: after a call, the usage recorded equals the usage the provider reported; the estimate is marked as an estimate; a provider reporting no usage yields not reported`

### SPEC-PRV-003

The renderer includes the question before sending. The browser checks a chapter, a CRLF passage and the whole project. The service rejects a changed preview before creating a record.

- `packages/assistant/test/ask.test.ts` | `TST-PRV-003a: the request a fake provider captures holds every item of the scope and nothing outside it, for a passage, a unit and the whole project`
- `packages/providers/test/context.test.ts` | `TST-PRV-003b: the preview lists each item with its size and a total equal to the size of what is sent`

### SPEC-PRV-004

The project owns its instructions in `.ipe/instructions.md`. The second test provider receives the same instructions and question with its explicitly selected model. Existing object files retain their bytes. Disconnection retains the readable call record.

- `e2e/providers.spec.ts` | `TST-PRV-004a: switch providers without changing the instructions or existing objects and record the chosen model`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-004b: an action with no provider chosen is refused with code no_provider and the gesture named; nothing is sent`

### SPEC-PRV-006

All ten failure states have browser coverage for the reason and author controls. A running request can be cancelled using its actual record identifier. The author can retry or abandon. The cancellation window during creation of the answer itself remains as documented in ENG-0005.

- `packages/assistant/test/ask.test.ts` | `TST-PRV-006a: authentication refused, rate limited, timed out, overloaded and no network each yield their state and reason; the project is unchanged`
- `packages/assistant/test/ask.test.ts` | `TST-PRV-006b: a call cancelled by the author leaves a record with outcome cancelled and no derived object, before and after the provider answered`

### SPEC-AST-001

ENG-0009 owns the degraded case where scoped text changes during the call. The call record keeps the version sent. Creating an answer anchored to that version and marking it stale against the changed text still requires ENG-0009.

- `e2e/providers.spec.ts` | `TST-AST-001a: ask about a chapter, inspect the proposed answer and accept it with its provenance`
- `packages/assistant/test/ask.test.ts` | `TST-AST-001b: the answer object is proposed, of origin assistant, anchored to the scope's passages, depends on the call record, and the manuscript is unchanged`

## Gestures in the running application

| Gesture | Screenshot |
| --- | --- |
| Connect a key and read its storage mode and available models | `e2e/screenshots/11-provider-connected.png` |
| Ask about the Harbour chapter and review the outgoing material | `e2e/screenshots/12-ask-preview.png` |
| Inspect the proposed answer, model, version sent and material considered | `e2e/screenshots/13-answer-provenance.png` |
| Read capabilities, billing, reported usage and the dated call estimate | `e2e/screenshots/14-call-cost.png` |
| Choose the second provider and its unpriced model | `e2e/screenshots/15-switch-provider.png` |

## Mutants

Each temporary change below ran against synthetic credentials. Each source was restored before final verification.

| Injected change | Test and observed failure |
| --- | --- |
| Copy the connected key into a project file | Browser TST-PRV-001b found the clear bytes in `.key-copy`. |
| Write the key beside the Electron credential file | Electron TST-PRV-001b found the clear bytes in `providers.json.copy`. |
| Persist the key directly as the encrypted map value | The key-store unit test found the clear value in `providers.json`. |
| Start a completion while preparing the question preview | TST-AST-001a found a captured request before the Send gesture. |
| Substitute the first provider for the selected second provider | TST-PRV-004a detected the wrong identifier in the captured request. |
| Always select the first listed model | TST-PRV-004a detected the wrong model in the second request. |
| Remove the fingerprint comparison before sending | The service test for changed preview material received a completed call where it required a refusal. Its first mutant run exposed a cleanup race in the test. After the test awaited settlement on unexpected success, repeating the mutant produced the intended assertion failure. |

## Open points that need someone else

**ENG draft for the coordinator, preserve and commit the ENG-0006 delivery.** Scope is the ENG-0006 worktree, its existing branch, Git worktree metadata and the locally extended lease. The sandbox mounts `/home/ultimatron/projects/solo/ipe/.git/worktrees/eng-0006` read-only. The first staging attempt failed on `index.lock`. The engine accepted the extension for two assistant files locally and reported that its publication failed. Preserve the working tree and use the coordinator's writable checkout or a corrected worktree mount. Definition of done is verified, scoped atomic commits on the existing branch, the three delivery documents and five screenshots included, a clean status and a published scope record through the coordinator's authorised workflow. Dependency is this verified worktree and access to its Git metadata. Independent verification and integration remain with the coordinator.

## For information, no action required

- Final verification passed the workspace typecheck. The full Vitest run passed 83 tests in 27 files. TST-PRV-007b skipped itself without a live key. The Electron build completed and Playwright passed all 16 tests with one worker, including both Electron launches tested by the storage case.
- Electron reported session memory on this workstation. The restart and byte scans exercised that native path. An injected encryption adapter exercised ciphertext encoding, restoration, disconnection and replacement in the desktop store. A live operating system keyring was unavailable for native encryption acceptance on this host.
- The engine's repository style scan resolves the lease to the main checkout. It reported 11 existing refusals under `.worktrees/drafts/`. The installed style guard separately examined all 33 changed worktree text files, including the reports, with no refusal. The test servers released the two loopback ports.

- ENG-0006 uses the existing coordinator-provided branch. The implementation uses the catalogue, context assembly, fake provider, Claude adapter, ask action and kernel object decisions already delivered.
- The author selects the provider and model independently for each question. Passage offsets come from the editor's text with its original line endings. The defined scopes select manuscript text. They offer no object selection. Instructions, scoped units or passages and the question make up the preview.
- A preview includes the question and a fingerprint of the assembled content and manuscript version. A stale preview is refused before any provider request. The action returns its running record identifier first. A second channel call awaits the result so cancellation can address the durable record.
- The scope extension covers `packages/assistant/src/index.ts` and `packages/assistant/test/ask.test.ts`. Two optional inputs expose record creation before sending and pass the selected model's live display name into the existing catalogue lookup.
- The network timeout is 120 seconds in the desktop and bridge. Linux basic text storage uses session memory. The optional Electron bridge shares the project and has a separate memory-only credential store. The two fake connections live in the test harness. The Electron storage test replaces the network response in the launched process.
- Sandra's SSH connection timed out. Verification used the workstation's inherited affinity on CPUs 0 through 7, two Vitest workers at most and one Playwright worker. Another service occupied the default loopback address. The tests used ports 4321 and 5173 on 127.0.0.2.

## Documentation updated

- `apps/desktop/README.md` describes connecting, testing, key storage, scoped questions, project instructions, review and the test bridge.
- `DOC_UPDATE.md` supplies the verbatim replacements for Sections 7 and 8 of `docs/PROVIDER_DESIGN.md` for the coordinator.
- `SPEC_UPDATE.md` supplies the six statuses, implementation paths and exact planned test titles for the coordinator.
