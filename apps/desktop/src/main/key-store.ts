import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

interface Encryption {
  encryptString(text: string): Buffer;
  decryptString(ciphertext: Buffer): string;
}

export class KeyStore {
  private readonly session = new Map<string, string>();
  private readonly file: string | null;
  readonly mode: "os" | "session";

  constructor(folder?: string, private readonly encryption?: Encryption) {
    this.file = folder ? path.join(folder, "providers.json") : null;
    this.mode = encryption && this.file ? "os" : "session";
  }

  private ciphertexts(): Record<string, string> {
    if (!this.file) return {};
    try {
      const entries: unknown = JSON.parse(fs.readFileSync(this.file, "utf8"));
      if (!entries || Array.isArray(entries) || typeof entries !== "object" ||
          Object.values(entries).some((v) => typeof v !== "string")) throw new Error();
      return entries as Record<string, string>;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw new Error("Cannot read the stored provider credentials.");
    }
  }

  private persist(entries: Record<string, string>): void {
    if (!this.file) return;
    const temporary = this.file + "." + randomUUID();
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(temporary, JSON.stringify(entries), { mode: 0o600, flag: "wx" });
      fs.renameSync(temporary, this.file);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
  }

  has(id: string): boolean {
    return this.mode === "os" ? Object.hasOwn(this.ciphertexts(), id) : this.session.has(id);
  }

  get(id: string): string | null {
    if (!this.encryption) return this.session.get(id) ?? null;
    const value = this.ciphertexts()[id];
    return value ? this.encryption.decryptString(Buffer.from(value, "base64")) : null;
  }

  set(id: string, key: string): void {
    if (this.encryption) {
      this.persist({ ...this.ciphertexts(), [id]: this.encryption.encryptString(key).toString("base64") });
    } else {
      this.remove(id);
      this.session.set(id, key);
    }
  }

  remove(id: string): void {
    const entries = this.ciphertexts();
    if (Object.hasOwn(entries, id)) {
      delete entries[id];
      this.persist(entries);
    }
    this.session.delete(id);
  }
}
