// The service behind the channel: one open project, the kernel on the Node adapters. Shared by
// the Electron main process and the HTTP bridge, so that both surfaces run the same code.

import * as fs from "node:fs/promises";
import * as path from "node:path";
import { AUTHOR, Kernel, KernelError, MANIFEST, type Counts, type CreateObjectInput, type IpeObject, type ProvenanceChain, type UnitNode, type Version } from "@ipe/kernel";
import type { Scope } from "@ipe/providers";
import { NodeStorage, nodeAdapters, nodeHash } from "@ipe/adapters-node";
import { SEARCH_SHOWN, type ConflictResult, type IpeApi, type ProviderChoice, type MoveResult, type ProjectView, type SaveResult, type SearchResult, type UnitText } from "../api.js";
import { Connections } from "./connections.js";
import { RunningCalls, review } from "./ask.js";

interface ProjectSession {
  kernel: Kernel | null;
  root: string | null;
  applicationFolder?: string;
}

const INSTRUCTIONS = ".ipe/instructions.md";

function flatten(nodes: UnitNode[], out: UnitNode[] = []): UnitNode[] {
  for (const n of nodes) {
    out.push(n);
    flatten(n.children, out);
  }
  return out;
}

export class IpeService extends Connections implements IpeApi {
  private readonly running = new RunningCalls();

  constructor(private readonly project: ProjectSession = { kernel: null, root: null }, ...options: ConstructorParameters<typeof Connections>) {
    super(...options);
  }

  browserPeer(): IpeService {
    return new IpeService(this.project);
  }

  private async checkProjectFolder(folder: string): Promise<void> {
    if (!this.project.applicationFolder) return;
    const [root, data] = await Promise.all([fs.realpath(folder), fs.realpath(this.project.applicationFolder)]);
    if (root === data || data.startsWith(root + path.sep) || root === path.parse(root).root || root.startsWith(data + path.sep)) {
      throw new Error("Choose a project folder separate from the application data folder.");
    }
  }

  private open(): Kernel {
    if (this.project.kernel === null) throw new KernelError("no_project_open", "no project is open");
    return this.project.kernel;
  }

  private view(): ProjectView {
    const kernel = this.open();
    return { root: this.project.root ?? "", name: kernel.name(), units: kernel.units(), report: kernel.openReport };
  }

  async createProject(root: string, name: string): Promise<ProjectView> {
    const abs = path.resolve(root);
    await fs.mkdir(abs, { recursive: true });
    await this.checkProjectFolder(abs);
    this.project.kernel = await Kernel.create(nodeAdapters(abs), name);
    this.project.root = abs;
    return this.view();
  }

  /** Opens a project. A folder of Markdown files without a manifest is adopted: the files are registered as units, none is rewritten. */
  async openProject(root: string): Promise<ProjectView> {
    const abs = path.resolve(root);
    await this.checkProjectFolder(abs);
    const adapters = nodeAdapters(abs);
    if (!(await adapters.storage.exists(MANIFEST))) {
      const markdown = (await fs.readdir(abs, { withFileTypes: true })).filter((e) => e.isFile() && e.name.endsWith(".md")).map((e) => e.name).sort();
      if (markdown.length === 0) throw new KernelError("no_project", `${abs} holds neither a project nor Markdown files`);
      const kernel = await Kernel.create(adapters, path.basename(abs));
      for (const file of markdown) await kernel.adoptUnit(file.replace(/\.md$/, ""), file);
    }
    this.project.kernel = await Kernel.open(adapters);
    this.project.root = abs;
    return this.view();
  }

  async current(): Promise<ProjectView | null> {
    return this.project.kernel === null ? null : this.view();
  }

  async readUnit(unitId: string): Promise<UnitText> {
    const text = this.open().readUnit(unitId);
    return { unitId, text, hash: nodeHash.sha256(text) };
  }

  async writeUnit(unitId: string, text: string, options: { force?: boolean } = {}): Promise<SaveResult | ConflictResult> {
    const kernel = this.open();
    try {
      const result = await kernel.writeUnit(unitId, text, options);
      return { ...result, hash: nodeHash.sha256(text) };
    } catch (e) {
      if (e instanceof KernelError && e.code === "conflict") {
        return { conflict: true, unitId, disk: (await kernel.externalText(unitId)) ?? "", mine: text };
      }
      throw e;
    }
  }

  async takeDisk(unitId: string): Promise<UnitText> {
    const taken = await this.open().takeExternal(unitId);
    return { unitId, text: taken.text, hash: nodeHash.sha256(taken.text) };
  }

  async addUnit(title: string, parentId: string | null): Promise<UnitNode> {
    return this.open().addUnit(title, { parentId });
  }

  async renameUnit(unitId: string, title: string): Promise<UnitNode[]> {
    const kernel = this.open();
    await kernel.renameUnit(unitId, title);
    return kernel.units();
  }

  async moveUnit(unitId: string, parentId: string | null, index: number): Promise<MoveResult> {
    const kernel = this.open();
    const subtree = new Set(flatten(flatten(kernel.units()).filter((u) => u.id === unitId)).map((u) => u.id));
    await kernel.moveUnit(unitId, parentId, index);
    const carried = kernel.listObjects().filter((o) => o.anchors.some((a) => subtree.has(a.unit))).length;
    return { units: kernel.units(), carried };
  }

  /** Every occurrence counted; the first SEARCH_SHOWN returned, so the interface can say what it cut. */
  async search(term: string): Promise<SearchResult> {
    const all = this.open().search(term);
    return { hits: all.slice(0, SEARCH_SHOWN), total: all.length };
  }

  async objects(): Promise<IpeObject[]> {
    return this.open().listObjects();
  }

  async createObject(input: CreateObjectInput, actor: string): Promise<IpeObject> {
    return this.open().createObject(input, actor);
  }

  async acceptObject(objectId: string): Promise<IpeObject> {
    return this.open().accept(objectId, AUTHOR);
  }

  async rejectObject(objectId: string): Promise<IpeObject> {
    return this.open().reject(objectId, AUTHOR);
  }

  async deleteObject(objectId: string): Promise<void> {
    await this.open().deleteObject(objectId, AUTHOR);
  }

  async explain(objectId: string): Promise<ProvenanceChain> {
    return this.open().explain(objectId);
  }

  private storage(): NodeStorage {
    if (this.project.root === null) throw new KernelError("no_project_open", "no project is open");
    return new NodeStorage(this.project.root);
  }

  async readInstructions(): Promise<string> {
    return (await this.storage().read(INSTRUCTIONS)) ?? "";
  }

  async writeInstructions(text: string): Promise<void> {
    await this.storage().write(INSTRUCTIONS, text);
  }

  async previewAsk(scope: Scope, question: string) {
    const kernel = this.open();
    return review(kernel, scope, question, await this.readInstructions());
  }

  async ask(scope: Scope, question: string, choice: ProviderChoice, fingerprint: string) {
    const kernel = this.open();
    const instructions = await this.readInstructions();
    const connection = this.choice(choice);
    if (kernel !== this.open() || review(kernel, scope, question, instructions).fingerprint !== fingerprint) {
      throw new Error("The material changed. Review the preview again before sending.");
    }
    return this.running.start(kernel, connection, scope, question, instructions);
  }

  callResult(id: string) {
    return this.running.result(id);
  }

  async cancelCall(id: string): Promise<void> {
    this.running.cancel(id);
  }

  async calls(): Promise<IpeObject[]> {
    return this.open().listObjects({ kind: "call" });
  }

  async counts(): Promise<Counts> {
    return this.open().counts();
  }

  async versions(): Promise<Version[]> {
    return this.open().versions();
  }
}
