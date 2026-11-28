// SPEC-KER-004: Manuscript versions.
import { describe, expect, it } from "vitest";
import { Kernel, VERSIONS_INDEX, blobPath, objectPath, sha256Hex } from "../src/index.js";
import { noteOn, withUnit } from "./support/project.js";
import { Random } from "./support/random.js";

const note = { kind: "note", title: "The passage", origin: "author", action: "note" } as const;

describe("SPEC-KER-004 Manuscript versions", () => {
  it("TST-KER-004a: any earlier version of a unit is recovered byte for byte", async () => {
    const { kernel, unit } = await withUnit("first draft\n");
    const v1 = kernel.currentVersion();
    await kernel.writeUnit(unit.id, "second draft, longer\n");
    const v2 = kernel.currentVersion();
    await kernel.writeUnit(unit.id, "third\n");
    const v3 = kernel.currentVersion();
    expect(await kernel.readVersion(unit.id, v1?.id ?? "")).toBe("first draft\n");
    expect(await kernel.readVersion(unit.id, v2?.id ?? "")).toBe("second draft, longer\n");
    expect(await kernel.readVersion(unit.id, v3?.id ?? "")).toBe("third\n");
    expect(kernel.versions().length).toBeGreaterThanOrEqual(4);
    expect(await kernel.readVersion(unit.id, "no-such-version")).toBeNull();
  });

  it("TST-KER-004b: an object naming a missing version is reported unverifiable and kept", async () => {
    const { kernel, storage, adapters, unit } = await withUnit("A passage to note.");
    const o = await noteOn(kernel, unit.id, "passage");
    const path = objectPath(o.id);
    storage.files.set(path, (storage.files.get(path) ?? "").replace(o.version, "version-that-never-was"));
    const reopened = await Kernel.open(adapters);
    const chain = reopened.explain(o.id);
    expect(chain.versionFound).toBe(false);
    expect(chain.version).toBeNull();
    expect(chain.object.id).toBe(o.id);
    expect(reopened.listObjects().map((x) => x.id)).toEqual([o.id]);
  });

  it("TST-KER-004c: a project with corrupted history opens with its current text editable", async () => {
    const { kernel, storage, adapters, unit } = await withUnit("still here\n");
    await noteOn(kernel, unit.id, "still");
    storage.files.set(VERSIONS_INDEX, "{ this is not json");
    const reopened = await Kernel.open(adapters);
    expect(reopened.openReport.historyUnreadable).toBe(true);
    expect(reopened.readUnit(unit.id)).toBe("still here\n");
    const result = await reopened.writeUnit(unit.id, "still here, and edited\n");
    expect(result.version).not.toBeNull();
    expect(reopened.readUnit(unit.id)).toBe("still here, and edited\n");
    expect(reopened.versions().length).toBe(1);
    // The unreadable index was kept under another name before the fresh one replaced it.
    const kept = [...storage.files.keys()].filter((p) => p.startsWith(`${VERSIONS_INDEX}.unreadable-`));
    expect(kept).toHaveLength(1);
    expect(storage.files.get(kept[0] ?? "")).toBe("{ this is not json");
  });

  it("TST-KER-004d: omitting the version grounds a new object in the current text", async () => {
    const { kernel, unit } = await withUnit("old draft");
    const { version } = await kernel.writeUnit(unit.id, "new draft");
    const object = await kernel.createObject({ ...note, anchors: [{ unit: unit.id, start: 0, end: 3 }] }, "author");
    expect(object).toMatchObject({
      version: version?.id, stale: false, anchors: [{ unit: unit.id, text: "new", state: "intact", current: null }],
    });
  });

  it("TST-KER-004e: creating against an earlier version resolves the passage as a subsequent edit would", async () => {
    const random = new Random(9);
    for (let round = 0; round < 5; round++) {
      const passage = random.word();
      const before = random.word() + " ";
      const after = " " + random.word();
      const original = before + passage + after;
      const replacement = "Revised passage";
      const cases = [
        { text: "New opening. " + original, start: "New opening. ".length + before.length, state: "intact", current: null },
        { text: before + replacement + after, start: before.length, state: "changed", current: replacement },
        { text: "", start: before.length, state: "orphaned", current: null },
        { text: passage + " or " + passage, start: before.length, state: "ambiguous", current: null },
      ];
      for (const edit of cases) {
        const { kernel, unit } = await withUnit(original);
        const input = { ...note, anchors: [{ unit: unit.id, start: before.length, end: before.length + passage.length }] };
        const early = await kernel.createObject(input, "author");
        await kernel.writeUnit(unit.id, edit.text);
        const late = await kernel.createObject({ ...input, version: early.version }, "author");
        expect(late).toMatchObject({
          version: early.version, stale: edit.state !== "intact",
          anchors: [{
            unit: unit.id, start: edit.start, end: edit.start + (edit.current ?? passage).length,
            text: passage, state: edit.state, current: edit.current,
          }],
        });
        expect(late.anchors).toEqual(kernel.getObject(early.id).anchors);
      }
    }
  });

  it("TST-KER-004f: an unknown version is refused before an object or a journal entry is written", async () => {
    const { kernel, storage } = await withUnit("A passage");
    const before = storage.snapshot();
    await expect(kernel.createObject({ ...note, version: "unknown" }, "author"))
      .rejects.toMatchObject({ name: "KernelError", code: "unknown_version" });
    expect(kernel.listObjects()).toEqual([]);
    expect(storage.snapshot()).toEqual(before);
  });

  it("TST-KER-004g: anchor units, ranges and missing text are checked in the named version", async () => {
    const { kernel, storage, unit } = await withUnit("old");
    const version = kernel.currentVersion()?.id ?? "";
    const later = await kernel.addUnit("New unit");
    await kernel.writeUnit(unit.id, "longer text");
    const create = (unitId: string, end: number) =>
      kernel.createObject({ ...note, version, anchors: [{ unit: unitId, start: 0, end }] }, "author");
    await expect(create(later.id, 0)).rejects.toMatchObject({ code: "unknown_unit" });
    await expect(create(unit.id, 4)).rejects.toMatchObject({ code: "range_out_of_bounds" });
    await storage.remove(blobPath(sha256Hex("old")));
    await expect(create(unit.id, 3)).rejects.toMatchObject({ code: "missing_blob" });
    expect(kernel.listObjects()).toEqual([]);
  });

  it("TST-KER-004h: an unchanged repeated passage keeps its range while a stale dependency makes the new object stale", async () => {
    const { kernel, unit } = await withUnit("a".repeat(160));
    const other = await kernel.addUnit("Notes");
    await kernel.writeUnit(other.id, "The gate was open.");
    const dependency = await noteOn(kernel, other.id, "open");
    await kernel.writeUnit(other.id, "The gate was locked.");
    const input = { ...note, version: dependency.version, anchors: [{ unit: unit.id, start: 70, end: 71 }] };
    const independent = await kernel.createObject(input, "author");
    expect(independent).toMatchObject({
      version: dependency.version, anchors: [{ start: 70, end: 71, state: "intact", text: "a" }], stale: false,
    });
    const dependent = await kernel.createObject({ ...input, dependsOn: [dependency.id] }, "author");
    expect(dependent.stale).toBe(true);
  });
});
