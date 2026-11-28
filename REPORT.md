# ENG-0009: delivery report

## Result

PASS against the definition_of_done of ENG-0009

1. Met. Creation reads anchor ranges in the named version, resolves them against current text and includes stale dependencies. TST-KER-004d through TST-KER-004h cover the default, historical passages and refusals.
2. Met. The ask action captures the version and anchor ranges with the outgoing scope. TST-AST-001c checks the captured request and the resulting answer after an in-flight rewrite.
3. Met. TST-AST-001c reproduces the degraded case through the fake provider. TST-KER-004e compares creation on both sides of an edit against independent expected states and ranges. The mutation results are below.
4. Met. TST-AST-001d checks both complete titles at the length limit and one character beyond it. A truncated question contributes 57 characters and no marker.
5. Met. SPEC_UPDATE.md gives the corrected coverage and exact TST-AST-001c reference. DOC_UPDATE.md supplies the provider and kernel design text. The delivery check matches the test references against their files, checks both status proposals and verifies the document sections.

## Requirements

### SPEC-AST-001

Set the status to IMPLEMENTED. ENG-0006 verified the interface. This delivery closes the degraded case left by ENG-0005. The fake provider receives the original 52-character unit. Its injected delay completes a save of a 10-character rewrite before it answers. The answer retains the original version and passage, reports the new range and text, and is stale.

| File | Exact test title |
|---|---|
| `e2e/providers.spec.ts` | `TST-AST-001a: ask about a chapter, inspect the proposed answer and accept it with its provenance` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001b: the answer object is proposed, of origin assistant, anchored to the scope's passages, depends on the call record, and the manuscript is unchanged` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001c: when the unit changes during the call, the proposed answer keeps the text sent and is stale` |
| `packages/assistant/test/ask.test.ts` | `TST-AST-001d: call and answer titles keep a question at the limit and cut three characters from the limit on overflow` |
| `e2e/providers.spec.ts` | `passage and project previews match the sent material and empty answers can be rejected or deleted` |

### SPEC-KER-004

Keep the status IMPLEMENTED. The new input names the source version even when a passage is still intact. TST-KER-004e covers moved, rewritten, removed and ambiguous passages using a seeded generator. It checks expected states, offsets, original text, current text and staleness, then compares the full anchors with those of an object present before the edit. The existing reservation on the project folder size bound remains in the requirement.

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

## Mutants

Each row is a separate source change. Vitest ran the indicated test with the mutant in place and exited with a test failure. The source was restored after each run.

| Mutant | Test | Observed failure |
|---|---|---|
| Default to the oldest version | TST-KER-004d | The object's version differed from the last save. |
| Store the current version on a historical object | TST-KER-004e | The version differed from the source version. |
| Read the passage from the live unit at the original offsets | TST-KER-004e | The anchor held part of the inserted opening. |
| Skip resolution after reading historical text | TST-KER-004e | The anchor retained its old range after the passage moved. |
| Exclude changed anchors from staleness | TST-KER-004e | The rewritten passage yielded a current object. |
| Exclude orphaned anchors from staleness | TST-KER-004e | The removed passage yielded a current object. |
| Exclude ambiguous anchors from staleness | TST-KER-004e | The two candidate passages yielded a current object. |
| Accept an unknown version | TST-KER-004f | Creation succeeded on an unknown identifier. |
| Append a journal entry before refusing the unknown version | TST-KER-004f | The storage snapshot changed after the refusal. |
| Use a live unit absent from the source version | TST-KER-004g | Creation succeeded for a unit added later. |
| Check the range against the live unit length | TST-KER-004g | Creation accepted an end offset beyond the source text. |
| Substitute live text for a missing blob | TST-KER-004g | Creation succeeded with the historical blob removed. |
| Choose the first occurrence of an unchanged repeated passage | TST-KER-004h | The expected range started at 70 and the mutant returned 0. |
| Ignore dependency staleness | TST-KER-004h | The dependent was current. |
| Pass the version after the reply | TST-AST-001c | The original end offset of 52 exceeded the new length of 10. |
| Calculate the ranges after the reply | TST-AST-001c | The anchor held only the first 10 characters of the sent unit. |
| Append an ellipsis to the truncated question | TST-AST-001d | The call title had a trailing marker. |
| Cut one character from the limit | TST-AST-001d | The call title included two extra characters. |
| Truncate a question exactly at the limit | TST-AST-001d | The 60-character question lost its final three characters in the call title. |
| Use the full question in the answer title | TST-AST-001d | The answer title retained the overlong question. |

A further probe resolved an unchanged repeated passage through the ordinary edit resolver. TST-KER-004h passed because the resolver retained the original position. Choosing the first occurrence changed the result and failed the test as recorded above.

## For information, no action required

- Historical creation reads each distinct anchored unit from the named version, then uses the kernel's edit resolver on units whose text differs. An intact passage can move and stay current.
- A missing source blob is reported separately from an unknown version or a unit absent in that version. Each refusal occurs before the creation event. Omitting the version preserves the existing in-memory creation path.
- The ask action captures project membership and whole-unit lengths before sending. The fake provider's injected sleep performs the edit deterministically. The title check uses the existing 60-character limit on the normalized question. No existing test asserted the old marker.
- Verification ran on the worktree at `b6cdea7913f8b601e52e0392390a42fd177c1f1f`. Sandra timed out over SSH. The local process affinity was CPUs 0 through 7. Vitest ran once per invocation with at most two workers and used the disk-backed temporary directory.
- The kernel, Node adapters, providers, provider adapter and assistant suites passed 75 tests across 23 files, with one skip. `pnpm typecheck` passed across the workspace. The final `pnpm exec vitest run --maxWorkers=2 --minWorkers=1` passed 90 tests across 27 files, with one skip. TST-PRV-007b, the live provider check, skipped because its key was absent. No e2e run was required for these package changes.
- The style audit found no refusal in the delivery files. The commit plan lists the working tree changes for the coordinator. No commits were made.

## Documentation updated

- SPEC_UPDATE.md gives the coordinator the coverage note, statuses and test references for `dossier-recette/15_ASSISTANT_ACTIONS.md` and `dossier-recette/10_PROVENANCE_KERNEL.md`.
- DOC_UPDATE.md supplies the coordinator with the replacement for Section 5 of `docs/PROVIDER_DESIGN.md` and a new subsection for Section 2 of `docs/KERNEL_DESIGN.md`. The persisted fields, their meanings and the project schema in `docs/FORMAT.md` still apply.
