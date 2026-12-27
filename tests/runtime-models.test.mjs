#!/usr/bin/env node
// End-to-end checks for provider model listing and FREE/PAID billing labels.
// Needs an installed AGSOT runtime; prints SKIP when absent.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = process.env.AGSOT_HOME || path.join(os.homedir(), ".agsot");
const cli = process.env.AGSOT_CLI || path.join(home, "runtime", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "cli.js");
if (!fs.existsSync(cli)) {
  console.log(`SKIP: runtime CLI not found at ${cli}`);
  process.exit(0);
}
const selector = path.resolve(path.dirname(cli), "modes/interactive/components/model-selector.js");
assert.ok(fs.existsSync(selector), "runtime model selector is missing");
const selectorSource = fs.readFileSync(selector, "utf8");
assert.ok(selectorSource.includes("AGSOT_MODEL_BILLING_V1_SELECTOR") && selectorSource.includes("AGSOT_MODEL_BILLING_FILTER_V1") && selectorSource.includes("[FREE]") && selectorSource.includes("[PAID]"), "runtime model selector is not patched with FREE/PAID labels");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agsot-models-"));
const agentDir = path.join(tmp, "agent");
fs.mkdirSync(path.join(agentDir, "extensions"), { recursive: true });
fs.copyFileSync(path.join(repo, "config", "extensions", "agsot-models.ts"), path.join(agentDir, "extensions", "agsot-models.ts"));
fs.symlinkSync(path.resolve(path.dirname(cli), "../../.."), path.join(agentDir, "node_modules"), "dir");

let catalogHits = 0;
const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/v1/models") {
    catalogHits++;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      object: "list",
      data: [
        {
          id: "mock-free",
          name: "Mock Free",
          context_length: 128000,
          max_output_tokens: 8192,
          pricing: { currency: "USD", input_per_m: 0, cached_input_per_m: 0, output_per_m: 0 },
        },
        {
          id: "mock-paid",
          name: "Mock Paid",
          context_length: 256000,
          max_output_tokens: 16384,
          pricing: { currency: "USD", input_per_m: 1, cached_input_per_m: 0.1, output_per_m: 2 },
        },
        {
          id: "mock-unpriced",
          name: "Mock Unpriced",
          context_length: 64000,
          max_output_tokens: 4096,
        },
        {
          id: "mock-image",
          name: "Mock Image",
          pricing: { currency: "USD", input_per_m: 0, cached_input_per_m: 0, output_per_m: 0 },
        },
      ],
    }));
    return;
  }
  res.writeHead(404);
  res.end();
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
fs.writeFileSync(
  path.join(agentDir, "models.json"),
  JSON.stringify({
    providers: {
      refuseless: {
        baseUrl: `http://127.0.0.1:${port}/v1`,
        api: "openai-completions",
        models: [{
          id: "mock-static",
          name: "Mock Static",
          input: ["text"],
          reasoning: false,
          contextWindow: 64000,
          maxTokens: 4096,
        }],
      },
    },
  }, null, 2)
);
fs.writeFileSync(path.join(agentDir, "auth.json"), JSON.stringify({ refuseless: { type: "api_key", key: "mock-test-key" } }));
fs.chmodSync(path.join(agentDir, "auth.json"), 0o600);

const env = { ...process.env, HOME: tmp, AGSOT_HOME: path.join(tmp, ".agsot"), PI_SKIP_VERSION_CHECK: "1" };
delete env.PI_OFFLINE;
for (const key of Object.keys(env)) {
  if (/(API_KEY|TOKEN|SECRET)$/i.test(key)) delete env[key];
}

function runList(extraArgs = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, "--agent-dir", agentDir, "--list-models", ...extraArgs], {
      cwd: tmp,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (data) => { stdout += data; });
    child.stderr.on("data", (data) => { stderr += data; });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`list-models timed out for args ${JSON.stringify(extraArgs)}`));
    }, 60000);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`list-models exited ${code}: ${stderr.trim() || stdout.trim()}`));
        return;
      }
      resolve(stdout);
    });
  });
}

function parseRows(output) {
  const lines = output.trim().split(/\r?\n/);
  const header = lines[0].trim().split(/\s+/);
  assert.deepEqual(header.slice(0, 3), ["provider", "model", "billing"], "billing column must be present");
  return lines.slice(1).map((line) => {
    const fields = line.trim().split(/\s+/);
    return { provider: fields[0], model: fields[1], billing: fields[2] };
  });
}

try {
  const all = parseRows(await runList());
  const byId = new Map(all.map((row) => [row.model, row]));
  assert.ok(catalogHits > 0, "live /models catalog was not fetched");
  assert.ok(all.every((row) => row.provider === "refuseless"), "models must come from the configured provider");
  assert.equal(byId.get("mock-free")?.billing, "FREE", "zero-cost model must be FREE");
  assert.equal(byId.get("mock-paid")?.billing, "PAID", "priced model must be PAID");
  assert.equal(byId.get("mock-unpriced")?.billing, "PAID", "unpriced model must be PAID");
  assert.equal(byId.get("mock-static")?.billing, "PAID", "static model without pricing must be PAID");
  assert.equal(byId.has("mock-image"), false, "image model must not be listed as chat");

  const free = parseRows(await runList(["free"]));
  assert.deepEqual(free.map((row) => row.model), ["mock-free"], "free filter must match only FREE models");

  const paid = parseRows(await runList(["paid"]));
  assert.deepEqual(paid.map((row) => row.model).sort(), ["mock-paid", "mock-static", "mock-unpriced"], "paid filter must match only PAID models");

  console.log(`PASS: runtime model billing checks (${all.length} models, ${catalogHits} catalog fetches)`);
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
