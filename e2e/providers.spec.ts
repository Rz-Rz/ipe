import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { chromium, expect, test, type Page } from "@playwright/test";
import { configure, requests, resetFixture } from "./provider-fixture.js";
import { scanForKey } from "./scan-key.js";

import { bridgeURL as bridge, rendererURL } from "./addresses.js";
const chapter = "Mara reached the harbour. She counted the boats twice.\r\nThen the bell rang.";
const question = "What does Mara do at the harbour?";
let root: string;

test.beforeEach(async ({ request }) => {
  resetFixture();
  root = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-provider-"));
  await fs.writeFile(path.join(root, "Harbour.md"), chapter);
  await fs.writeFile(path.join(root, "Island.md"), "A light on the island.");
  for (const id of ["fake", "second"]) {
    const response = await request.post(bridge + "/api/disconnectProvider", { data: { args: [id] } });
    expect((await response.json()).ok).toBe(true);
  }
});

test.afterEach(async () => {
  resetFixture();
  await fs.rm(root, { recursive: true, force: true });
});

async function open(page: Page) {
  await page.goto("/?bridge=" + bridge);
  await page.getByTestId("folder").fill(root);
  await page.getByTestId("open").click();
  await expect(page.locator(".cm-content")).toContainText("Mara reached");
}

async function connect(page: Page, id = "fake", key: string = randomUUID()) {
  await page.getByRole("button", { name: "Providers", exact: true }).click();
  await page.getByRole("combobox", { name: "Provider", exact: true }).selectOption(id);
  await page.getByLabel("Access key").fill(key);
  await page.getByRole("button", { name: "Connect and test" }).click();
}

const close = (page: Page) => page.getByRole("button", { name: "Close", exact: true }).click();
const shot = (page: Page, name: string) => page.screenshot({ path: "e2e/screenshots/" + name + ".png" });

async function prepare(page: Page, provider = "fake", model = "fake-priced") {
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByRole("combobox", { name: "Connection", exact: true }).selectOption(provider);
  await page.getByRole("combobox", { name: "Model", exact: true }).selectOption(model);
  await page.getByLabel("Question", { exact: true }).fill(question);
  await expect(page.getByRole("button", { name: "Send question" })).toBeEnabled();
}

async function send(page: Page) {
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByTestId("inspector")).toContainText("Version sent");
}

test("TST-PRV-001a: connect, test, replace and disconnect a key as the provider changes state", async ({ page }) => {
  await open(page);
  await connect(page, "fake", "bad-key");
  await expect(page.getByRole("status")).toContainText("refused");
  await expect(page.getByRole("dialog")).toContainText("invalid x-api-key");
  await expect(page.getByLabel("Access key")).toHaveValue("");
  configure({ offline: true });
  await page.getByLabel("Access key").fill(randomUUID());
  await page.getByRole("button", { name: "Connect and test" }).click();
  await expect(page.getByRole("status")).toContainText("unreachable");
  await expect(page.getByRole("dialog")).toContainText("The test provider is offline.");
  configure({});
  await page.getByRole("button", { name: "Test connection" }).click();
  await expect(page.getByRole("status")).toContainText("working");
  await expect(page.getByRole("dialog")).toContainText("Session memory");
  await expect(page.getByRole("table")).toContainText("Fake priced");
  await expect(page.getByRole("table")).toContainText("Subscription allowance");
  await expect(page.getByRole("table")).toContainText("Separately charged balance");
  await expect(page.getByRole("dialog")).toContainText("2026-01-01");
  await expect(page.getByRole("dialog")).toContainText("test fixture: no real provider");
  await shot(page, "11-provider-connected");
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByRole("status")).toContainText("Disconnected");
  await expect(page.getByRole("button", { name: "Test connection" })).toBeDisabled();
});

test("TST-PRV-001b: connecting a key leaves no clear copy in the project or browser application data", async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), "ipe-browser-data-"));
  const key = randomUUID();
  try {
    const context = await chromium.launchPersistentContext(data, { baseURL: rendererURL });
    try {
      const page = await context.newPage();
      await open(page);
      await connect(page, "fake", key);
      await expect(page.getByRole("status")).toContainText("working");
      await expect(page.getByLabel("Access key")).toHaveValue("");
    } finally {
      await context.close();
    }
    await scanForKey(root, key);
    await scanForKey(data, key);
  } finally {
    await fs.rm(data, { recursive: true, force: true });
  }
});

test("TST-AST-001a: ask about a chapter, inspect the proposed answer and accept it with its provenance", async ({ page }) => {
  await open(page);
  await connect(page);
  await expect(page.getByRole("status")).toContainText("working");
  await close(page);
  await prepare(page);
  const preview = page.getByRole("region", { name: "Material to send" });
  await expect(preview).toContainText("Harbour");
  await expect(preview).not.toContainText("Island");
  await expect(preview).toContainText("Question");
  expect(requests()).toHaveLength(0);
  const state = JSON.parse(await fs.readFile(path.join(root, ".ipe", "state.json"), "utf8"));
  await shot(page, "12-ask-preview");
  await send(page);
  const inspector = page.getByTestId("inspector");
  await expect(inspector).toContainText("Mara counts the boats twice.");
  await expect(inspector).toContainText("fake-priced");
  await expect(inspector).toContainText(state.version);
  await expect(inspector).toContainText("Harbour");
  await expect(page.getByTestId("objects")).toContainText("proposed");
  await shot(page, "13-answer-provenance");
  await inspector.getByRole("button", { name: "Accept" }).click();
  await expect(inspector).toContainText("accepted");
  expect(await fs.readFile(path.join(root, "Harbour.md"), "utf8")).toBe(chapter);
  await page.getByRole("button", { name: "Providers", exact: true }).click();
  await page.getByRole("combobox", { name: "Provider", exact: true }).selectOption("fake");
  await expect(page.getByRole("dialog")).toContainText("80 input tokens");
  await expect(page.getByRole("dialog")).toContainText("12 output tokens");
  await expect(page.getByRole("dialog")).toContainText("about $0.00010, estimated from the catalogue of 2026-01-01");
  await shot(page, "14-call-cost");
});

test("TST-PRV-004a: switch providers without changing the instructions or existing objects and record the chosen model", async ({ page }) => {
  await open(page);
  await connect(page);
  await close(page);
  await prepare(page);
  await page.getByText("Project instructions", { exact: true }).click();
  await page.getByLabel("Instructions", { exact: true }).fill("Quote the chapter.");
  await page.getByRole("button", { name: "Save instructions" }).click();
  await send(page);
  const objectDir = path.join(root, ".ipe", "objects");
  const originals = new Map<string, Buffer>();
  for (const file of await fs.readdir(objectDir)) originals.set(file, await fs.readFile(path.join(objectDir, file)));
  await connect(page, "second");
  await close(page);
  await prepare(page, "second", "fake-unpriced");
  await shot(page, "15-switch-provider");
  for (const [file, bytes] of originals) expect(await fs.readFile(path.join(objectDir, file))).toEqual(bytes);
  expect(await fs.readFile(path.join(root, ".ipe", "instructions.md"), "utf8")).toBe("Quote the chapter.");
  await send(page);
  const sent = requests();
  expect(sent.map((r) => [r.provider, r.model])).toEqual([["fake", "fake-priced"], ["second", "fake-unpriced"]]);
  expect(sent[0]?.system).toContain("Quote the chapter.");
  expect(sent[1]?.system).toBe(sent[0]?.system);
  expect(sent[1]?.input).toBe(sent[0]?.input);
  for (const [file, bytes] of originals) expect(await fs.readFile(path.join(objectDir, file))).toEqual(bytes);
  await expect(page.getByTestId("inspector")).toContainText("price not known");
  await page.getByRole("button", { name: "Providers", exact: true }).click();
  await page.getByRole("combobox", { name: "Provider", exact: true }).selectOption("second");
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByRole("dialog")).toContainText("fake-unpriced");
  await close(page);
  const record = page.getByTestId("object").filter({ hasText: "Call to Second provider" });
  await record.click();
  await expect(page.getByTestId("inspector")).toContainText("fake-unpriced");
});

test("each provider failure offers its reason, retry and abandon, and a running call can be cancelled", async ({ page }) => {
  await open(page);
  await connect(page);
  await close(page);
  await prepare(page);
  const states = ["no_network", "auth_refused", "billing_refused", "rate_limited", "timed_out", "cancelled", "overloaded", "invalid_request", "provider_error", "unparseable"] as const;
  for (const [index, state] of states.entries()) {
    configure({ failure: { state, message: "Fixture reason for " + state, retryAfterSeconds: 7 } });
    await page.getByRole("button", { name: index ? "Retry" : "Send question", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Fixture reason for " + state);
    if (state === "rate_limited") await expect(page.getByRole("alert")).toContainText("7 seconds");
    await expect(page.getByRole("button", { name: "Abandon" })).toBeVisible();
  }
  configure({ delay: 30_000 });
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByRole("button", { name: "Cancel call" }).click();
  await expect(page.getByRole("alert")).toContainText("cancelled");
  await page.getByRole("button", { name: "Abandon" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("object")).toHaveCount(states.length + 1);
  expect(requests()).toHaveLength(states.length + 1);
  expect(await fs.readFile(path.join(root, "Harbour.md"), "utf8")).toBe(chapter);
});

test("passage and project previews match the sent material and empty answers can be rejected or deleted", async ({ page }) => {
  await open(page);
  await connect(page);
  await close(page);
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Shift+Home");
  await prepare(page);
  const scope = page.getByRole("combobox", { name: "Scope" });
  await expect(scope).toHaveValue("passage");
  const preview = page.getByRole("region", { name: "Material to send" });
  await expect(preview).toContainText("passage");
  await expect(preview).not.toContainText("Island");
  configure({ answer: "", usage: null });
  await send(page);
  const inspector = page.getByTestId("inspector");
  await expect(inspector).toContainText("The provider returned an empty answer.");
  await expect(inspector).toContainText("Usage not reported");
  expect(requests()[0]?.input).toBe("## Harbour\n\nThen the bell rang.\n\nQuestion: " + question + "\n");
  await inspector.getByRole("button", { name: "Reject" }).click();
  await expect(inspector).toContainText("rejected");
  await inspector.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("object")).toHaveCount(1);
  await prepare(page);
  await scope.selectOption("project");
  await expect(preview).toContainText("Island");
  const before = await preview.innerText();
  configure({});
  await send(page);
  const [ , second] = requests();
  if (!second) throw new Error("The fake did not receive the project request.");
  expect(second.input).toBe("## Harbour\n\n" + chapter + "\n\n## Island\n\nA light on the island.\n\nQuestion: " + question + "\n");
  expect(before).toContain((second.system.length + second.input.length) + " characters");
});
