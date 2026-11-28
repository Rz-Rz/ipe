// A local HTTP bridge that carries the channel for a browser: the Playwright tests drive the
// interface served by Vite against it, and the later browser surface starts from it. One
// endpoint per call: POST /api/<method> with a JSON body { "args": [...] }.

import * as http from "node:http";
import { KernelError } from "@ipe/kernel";
import { API_METHODS, type IpeApi } from "../api.js";

export interface Bridge {
  port: number;
  close(): Promise<void>;
}

function readBody(request: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (c: Buffer) => chunks.push(c));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

export function startBridge(api: IpeApi, port = 0, host = "127.0.0.1"): Promise<Bridge> {
  const server = http.createServer(async (request, response) => {
    const origin = request.headers.origin;
    const hostNames = new Set([host, "localhost"]);
    const authority = request.headers.host?.split(":")[0] ?? "";
    const source = origin && URL.canParse(origin) ? new URL(origin) : null;
    if (!hostNames.has(authority) || (origin && (!source || !["http:", "https:"].includes(source.protocol) || !hostNames.has(source.hostname)))) {
      response.writeHead(403);
      response.end();
      return;
    }
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Vary", "Origin");
    if (origin) response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Headers", "content-type");
    response.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
      return;
    }
    if (request.method === "POST" && request.headers["content-type"]?.split(";")[0] !== "application/json") {
      response.writeHead(415);
      response.end();
      return;
    }
    const match = /^\/api\/([a-zA-Z]+)$/.exec(request.url ?? "");
    const method = match?.[1] as keyof IpeApi | undefined;
    if (request.method !== "POST" || method === undefined || !API_METHODS.includes(method)) {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: false, error: { code: "not_found", message: `no call ${request.url ?? ""}` } }));
      return;
    }
    try {
      const body = await readBody(request);
      const args = body.trim() === "" ? [] : ((JSON.parse(body) as { args?: unknown[] }).args ?? []);
      const fn = api[method] as (...a: unknown[]) => Promise<unknown>;
      const result = await fn.apply(api, args);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: true, result: result ?? null }));
    } catch (e) {
      const code = e instanceof KernelError ? e.code : ((e as { code?: string }).code ?? "error");
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: false, error: { code, message: String((e as Error).message ?? e) } }));
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const address = server.address();
      const bound = typeof address === "object" && address !== null ? address.port : port;
      resolve({
        port: bound,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}
