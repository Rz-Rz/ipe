import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, it } from "vitest";
import { KeyStore } from "../src/main/key-store.js";

it("restores only encrypted keys and erases a disconnected or replaced credential across sessions", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-vault-"));
  const secret = randomBytes(32);
  const crypto = {
    encryptString(value: string) {
      const iv = randomBytes(16);
      const cipher = createCipheriv("aes-256-ctr", secret, iv);
      return Buffer.concat([iv, cipher.update(value), cipher.final()]);
    },
    decryptString(bytes: Buffer) {
      const cipher = createDecipheriv("aes-256-ctr", secret, bytes.subarray(0, 16));
      return Buffer.concat([cipher.update(bytes.subarray(16)), cipher.final()]).toString();
    },
  };
  const key = randomBytes(24).toString("hex");
  try {
    const store = new KeyStore(dir, crypto);
    store.set("first", key);
    store.set("second", "another fixture");
    const disk = await fs.readFile(path.join(dir, "providers.json"), "utf8");
    expect(disk.includes(key)).toBe(false);
    expect(crypto.decryptString(Buffer.from(JSON.parse(disk).first, "base64"))).toBe(key);
    expect(new KeyStore(dir, crypto).get("first")).toBe(key);
    store.remove("first");
    expect(new KeyStore(dir, crypto).get("first")).toBeNull();
    const session = new KeyStore(dir);
    session.set("second", key);
    expect(session.get("second")).toBe(key);
    expect(new KeyStore(dir, crypto).get("second")).toBeNull();
    expect(new KeyStore(dir).get("second")).toBeNull();
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
