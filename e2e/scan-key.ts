import * as fs from "node:fs/promises";
import * as path from "node:path";
import { expect } from "@playwright/test";

export async function scanForKey(folder: string, key: string): Promise<void> {
  let count = 0;
  async function scan(dir: string): Promise<void> {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await scan(file);
      if (entry.isFile()) {
        const bytes = await fs.readFile(file);
        for (const encoding of ["utf8", "utf16le"] as const) {
          expect(bytes.includes(Buffer.from(key, encoding)), "clear credential in " + file).toBe(false);
        }
        count++;
      }
    }
  }
  await scan(folder);
  expect(count, folder + " contained files to scan").toBeGreaterThan(0);
}
