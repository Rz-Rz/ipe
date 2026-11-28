// The Electron application launches under the display of the machine, opens a project, and shows
// a unit: the smoke test of the desktop surface (definition of done of ENG-0003, criterion 2).
import { randomUUID } from "node:crypto";
import { scanForKey } from "./scan-key.js";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";

test("the application opens a project given on its environment and shows the first unit", async () => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-electron-"));
  await fs.writeFile(path.join(folder, "chapter-1.md"), "The harbour was quiet.\n", "utf8");
  const data = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-user-data-"));
  const app = await electron.launch({
    args: [path.resolve("apps/desktop/dist/main/main.cjs"), "--no-sandbox", `--user-data-dir=${data}`],
    env: { ...process.env, IPE_OPEN_PROJECT: folder },
  });
  try {
    const window = await app.firstWindow();
    await window.waitForLoadState("domcontentloaded");
    await expect(window).toHaveTitle("IPE");
    // Nothing is typed: the shell names the project, the interface opens it through the channel.
    await expect(window.getByTestId("project-title")).toHaveText(path.basename(folder));
    await expect(window.getByTestId("folder")).toHaveValue(folder);
    await expect(window.getByTestId("unit-title")).toHaveText(["chapter-1"]);
    await expect(window.locator(".cm-content")).toContainText("The harbour was quiet.");
    await expect(window.getByTestId("save-state")).toHaveText("saved");
    await window.screenshot({ path: "test-results/screenshots/10-electron-application.png" });
    const usesChannel = await window.evaluate(() => typeof (window as unknown as { ipe?: unknown }).ipe === "object");
    expect(usesChannel, "the interface talks through the message channel, not the bridge").toBe(true);
  } finally {
    await app.close();
    await fs.rm(data, { recursive: true, force: true });
    await fs.rm(folder, { recursive: true, force: true });
  }
});

test("TST-PRV-001b: the Electron key store leaves no clear key in project or application data and honours its stated lifetime", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-electron-keys-"));
  const folder = path.join(root, "project");
  const data = path.join(root, "profile");
  const key = randomUUID();
  const launch = () => electron.launch({
    args: [path.resolve("apps/desktop/dist/main/main.cjs"), "--no-sandbox", `--user-data-dir=${data}`],
    env: { ...process.env, IPE_OPEN_PROJECT: folder },
  });
  try {
    await fs.mkdir(folder);
    await fs.writeFile(path.join(folder, "Harbour.md"), "A small boat.");
    const app = await launch();
    let encrypted = false;
    try {
      encrypted = await app.evaluate(({ app, safeStorage }, profile) => {
        if (app.getPath("userData") !== profile) throw new Error("Unexpected application data folder");
        globalThis.fetch = async () => new Response(JSON.stringify({ data: [{ id: "fixture", display_name: "Test model" }] }));
        return safeStorage.isEncryptionAvailable() &&
          (process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text");
      }, data);
      const page = await app.firstWindow();
      await expect(page.getByTestId("project-title")).toBeVisible();
      await page.getByRole("button", { name: "Providers", exact: true }).click();
      await expect(page.getByRole("combobox", { name: "Provider", exact: true }).locator("option")).toHaveText(["Claude"]);
      await page.getByLabel("Access key").fill(key);
      await page.getByRole("button", { name: "Connect and test" }).click();
      await expect(page.getByRole("status")).toContainText("working");
      test.info().annotations.push({ type: "key store", description: encrypted ? "os" : "session" });
      await expect(page.getByRole("dialog")).toContainText(encrypted ? "Operating system secret store" : "Session memory");
      if (encrypted) {
        const entries = JSON.parse(await fs.readFile(path.join(data, "providers.json"), "utf8"));
        const restored = await app.evaluate(({ safeStorage }, ciphertext) => safeStorage.decryptString(Buffer.from(ciphertext, "base64")), entries.claude);
        expect(restored === key).toBe(true);
      }
    } finally {
      await app.close();
    }
    await scanForKey(folder, key);
    await scanForKey(data, key);
    const reopened = await launch();
    try {
      const page = await reopened.firstWindow();
      await page.getByRole("button", { name: "Providers", exact: true }).click();
      await expect(page.getByRole("status")).toHaveText(encrypted ? "untested" : "Disconnected");
      if (encrypted) {
        await page.getByRole("button", { name: "Disconnect" }).click();
        await expect(page.getByRole("status")).toContainText("Disconnected");
        const entries = JSON.parse(await fs.readFile(path.join(data, "providers.json"), "utf8"));
        expect(entries).not.toHaveProperty("claude");
      }
    } finally {
      await reopened.close();
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
