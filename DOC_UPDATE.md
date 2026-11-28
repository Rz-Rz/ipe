# ENG-0009: documentation impacts, one block per requirement

## SPEC-AST-001

impact : docs/PROVIDER_DESIGN.md, Section 5: replace the section with the call and answer lifecycle below.

## SPEC-KER-004

impact : docs/KERNEL_DESIGN.md, Section 2: insert subsection 2.1 after the model and before Section 3.

# Replacement text

**docs/PROVIDER_DESIGN.md, Section 5**

```markdown
## 5. The call record

Before sending a request, the ask action captures the manuscript version and the anchor ranges of the passages in scope. It creates an accepted object of kind `call`, with origin `author` and action `call`. The body records the provider, model, scope, version, question, preview (`sent`), instruction character count and start time. The preview lists item identifiers, titles and sizes. The manuscript version supplies the passage text.

The record starts with outcome `running`. At completion it records the finish time and an outcome of `completed`, `failed` or `cancelled`. When the provider answers, the record carries the reported usage, cost result and request identifier. A failure records its state, message, provider message and retry delay.

A successful call creates a proposed object of kind `answer`, with origin `assistant`, action `ask` and the call record in `dependsOn`. Its body holds the question, answer text, provider, model, usage, cost and stop reason. The kernel creates the answer against the manuscript version read for the request. Each anchor retains the passage sent. If the passage is rewritten in place during the call, the anchor also records its current text and the answer is stale at creation. An ambiguous or orphaned passage also makes the answer stale. A provider failure or a cancellation recorded before answer creation leaves only the call record.

The call and answer titles use the question with whitespace trimmed and collapsed. A question longer than 60 characters contributes its first 57 characters to the title, with no truncation marker. Both bodies retain the full question.
```

**docs/KERNEL_DESIGN.md, Section 2**

```markdown
### 2.1 Creating an object against a manuscript version

`createObject(input, actor)` accepts an optional `input.version`, the identifier of the manuscript version in which the caller selected the anchor ranges. Omitting it grounds the object in the current version. The kernel checks the ranges in the source text and stores that version on the object. It resolves each anchor against the current manuscript using the rules in Section 3. At creation, an object is stale if any anchor is changed, ambiguous or orphaned, or if any dependency is stale.

The kernel refuses creation with `unknown_version` when the named version is absent, `unknown_unit` when the version lacks an anchor's unit, `range_out_of_bounds` when the range does not fit the source text, and `missing_blob` when the referenced unit contents are missing. Editing an object's anchors or refreshing it grounds it in the current version.
```
