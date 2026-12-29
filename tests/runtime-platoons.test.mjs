#!/usr/bin/env node
// End-to-end checks for the runtime platoon gate.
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

const extensionsDir = path.join(repo, "config", "extensions");
for (const file of ["agsot-platoons.ts", "agsot-platoon-guard.ts"]) {
  assert.ok(fs.existsSync(path.join(extensionsDir, file)), `missing extension: config/extensions/${file}`);
}
const subagentDir = path.join(extensionsDir, "agsot-subagent");
assert.ok(fs.existsSync(path.join(subagentDir, "index.ts")), "missing subagent extension");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agsot-platoons-"));
const agentDir = path.join(tmp, "agent");
fs.mkdirSync(path.join(agentDir, "extensions"), { recursive: true });
fs.mkdirSync(path.join(agentDir, "agents"), { recursive: true });
for (const file of ["agsot-platoons.ts", "agsot-platoon-guard.ts"]) {
  fs.copyFileSync(path.join(extensionsDir, file), path.join(agentDir, "extensions", file));
}
fs.cpSync(subagentDir, path.join(agentDir, "extensions", "agsot-subagent"), { recursive: true });
fs.symlinkSync(path.resolve(path.dirname(cli), "../../.."), path.join(agentDir, "node_modules"), "dir");
for (const entry of fs.readdirSync(path.join(repo, "config", "agents"))) {
  if (entry.endsWith(".md")) {
    fs.copyFileSync(path.join(repo, "config", "agents", entry), path.join(agentDir, "agents", entry));
  }
}

const authPath = path.join(agentDir, "auth.json");
fs.writeFileSync(
  path.join(agentDir, "models.json"),
  JSON.stringify({
    providers: {
      mock: {
        baseUrl: "http://127.0.0.1:0/v1",
        api: "openai-completions",
        models: [{
          id: "mock-1",
          name: "Mock 1",
          input: ["text"],
          reasoning: false,
          contextWindow: 64000,
          maxTokens: 4096,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        }],
      },
    },
  }, null, 2)
);

let seq = 0;
const requestCounts = new Map();
const records = new Map();
const issues = [];

function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => (part && typeof part === "object" && typeof part.text === "string" ? part.text : "")).join("\n");
}

function sendStream(res, delta, finish = null) {
  seq++;
  const id = `chatcmpl-platoons-${seq}`;
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "connection": "keep-alive" });
  res.write(`data: ${JSON.stringify({
    id,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model: "mock-1",
    choices: [{ index: 0, delta, finish_reason: finish }],
  })}\n\n`);
  res.write("data: [DONE]\n\n");
  res.end();
}

function sendTool(res, name, args, callId) {
  sendStream(res, {
    tool_calls: [{
      index: 0,
      id: callId,
      type: "function",
      function: { name, arguments: JSON.stringify(args) },
    }],
  }, "tool_calls");
}

function sendText(res, text) {
  sendStream(res, { content: text }, "stop");
}

function lastToolText(messages) {
  const tool = [...messages].reverse().find((message) => message.role === "tool");
  return tool ? textOf(tool.content) : "";
}

function record(token) {
  if (!records.has(token)) records.set(token, {});
  return records.get(token);
}

function fail(res, message) {
  issues.push(message);
  res.writeHead(400, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: { message, type: "invalid_request_error" } }));
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) {
    res.writeHead(404);
    res.end();
    return;
  }
  const raw = [];
  for await (const data of req) raw.push(data);
  let body;
  try {
    body = JSON.parse(Buffer.concat(raw).toString("utf8"));
  } catch {
    fail(res, "invalid request JSON");
    return;
  }
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const messages = body.messages || [];
  const users = messages.filter((message) => message.role === "user").map((message) => textOf(message.content));
  const childTask = users.find((text) => text.includes("Task: Map the local fixture"));

  if (childTask) {
    const child = record(`${token}:child`);
    child.seen = true;
    const toolText = lastToolText(messages);
    if (!toolText) {
      sendTool(res, "bash", { command: "echo CHILD-BASH-OK" }, "call_child_bash");
      return;
    }
    child.bashResult = toolText;
    const ok = toolText.includes("CHILD-BASH-OK");
    if (!ok) issues.push(`subagent child bash was not executed: ${toolText}`);
    sendText(res, ok ? "SCOUT-CHILD-REPORT CHILD-BASH-CONFIRMED" : "SCOUT-CHILD-REPORT CHILD-BASH-FAILED");
    return;
  }

  const n = (requestCounts.get(token) || 0) + 1;
  requestCounts.set(token, n);
  const rec = record(token);

  if (token === "direct-bash") {
    if (n === 1) {
      sendTool(res, "bash", { command: "touch direct-bash-marker" }, "call_direct_bash");
      return;
    }
    rec.toolResult = lastToolText(messages);
    const blocked = /platoon gate/i.test(rec.toolResult) && /agsot_platoons/.test(rec.toolResult);
    sendText(res, blocked ? "DIRECT-BASH-BLOCKED" : "DIRECT-BASH-UNBLOCKED");
    return;
  }

  if (token === "skip-registry") {
    if (n === 1) {
      sendTool(res, "subagent", { agent: "scout", task: "Inspect the local fixture" }, "call_skip_registry");
      return;
    }
    rec.toolResult = lastToolText(messages);
    const blocked = /platoon gate/i.test(rec.toolResult) && /agsot_platoons/.test(rec.toolResult);
    sendText(res, blocked ? "SKIP-REGISTRY-BLOCKED" : "SKIP-REGISTRY-UNBLOCKED");
    return;
  }

  if (token === "missing-subagent") {
    if (n === 1) {
      sendTool(res, "agsot_platoons", {}, "call_platoons_only");
      return;
    }
    if (n === 2) {
      sendTool(res, "bash", { command: "touch missing-subagent-marker" }, "call_shell_without_platoon");
      return;
    }
    rec.toolResult = lastToolText(messages);
    const blocked = /platoon gate/i.test(rec.toolResult) && /subagent/.test(rec.toolResult);
    sendText(res, blocked ? "MISSING-SUBAGENT-BLOCKED" : "MISSING-SUBAGENT-UNBLOCKED");
    return;
  }

  if (token === "full-flow") {
    if (n === 1) {
      sendTool(res, "agsot_platoons", {}, "call_registry");
      return;
    }
    if (n === 2) {
      sendTool(res, "subagent", { agent: "scout", task: "Map the local fixture" }, "call_scout");
      return;
    }
    if (n === 3) {
      rec.subagentResult = lastToolText(messages);
      sendTool(res, "bash", { command: "echo PLATOON-GATE-BASH-OK" }, "call_after_platoon");
      return;
    }
    rec.bashResult = lastToolText(messages);
    const ok = rec.bashResult.includes("PLATOON-GATE-BASH-OK");
    if (!ok) issues.push(`authorized bash was not executed: ${rec.bashResult}`);
    sendText(res, ok ? "FULL-FLOW-PASS" : "FULL-FLOW-FAILED");
    return;
  }

  fail(res, `unknown test token ${token}`);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const modelsPath = path.join(agentDir, "models.json");
const models = JSON.parse(fs.readFileSync(modelsPath, "utf8"));
models.providers.mock.baseUrl = `http://127.0.0.1:${port}/v1`;
fs.writeFileSync(modelsPath, JSON.stringify(models, null, 2));

const env = {
  ...process.env,
  HOME: tmp,
  AGSOT_HOME: path.join(tmp, ".agsot"),
  PI_CODING_AGENT_DIR: agentDir,
  AGSOT_CODING_AGENT_DIR: agentDir,
  PI_SKIP_VERSION_CHECK: "1",
};
delete env.PI_OFFLINE;
delete env.AGSOT_PLATOON_INTERNAL;
for (const key of Object.keys(env)) {
  if (/(API_KEY|TOKEN|SECRET)$/i.test(key)) delete env[key];
}

function runCli(token, prompt) {
  fs.writeFileSync(authPath, JSON.stringify({ mock: { type: "api_key", key: token } }));
  fs.chmodSync(authPath, 0o600);
  const args = [
    cli,
    "--agent-dir", agentDir,
    "--provider", "mock",
    "--model", "mock-1",
    "--no-mcp",
    "--no-skills",
    "--no-prompt-templates",
    "--no-themes",
    "--no-context-files",
    "--no-session",
    "--tools", "agsot_platoons,subagent,bash",
    "-p", prompt,
  ];
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: tmp,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    child.stdout.on("data", (data) => { stdout += data; });
    child.stderr.on("data", (data) => { stderr += data; });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, 60000);
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ status: null, stdout, stderr, error, timedOut });
    });
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      resolve({ status, signal, stdout, stderr, timedOut });
    });
  });
}

function assertCli(result, expected, label) {
  const output = `${result.stdout}\n${result.stderr}`;
  assert.equal(result.error, undefined, `${label}: spawn error ${result.error}`);
  assert.equal(result.timedOut, false, `${label}: timed out\n${output}`);
  assert.equal(result.status, 0, `${label}: exit ${result.status} (${result.signal || "no signal"})\n${output}`);
  assert.ok(output.includes(expected), `${label}: missing ${expected}\n${output}`);
}

try {
  const direct = await runCli("direct-bash", "Run a direct shell command");
  assertCli(direct, "DIRECT-BASH-BLOCKED", "direct bash");
  assert.equal(fs.existsSync(path.join(tmp, "direct-bash-marker")), false, "blocked bash command must not execute");

  const skip = await runCli("skip-registry", "Dispatch without reading the registry");
  assertCli(skip, "SKIP-REGISTRY-BLOCKED", "subagent before registry");
  assert.equal(records.get("skip-registry:child")?.seen, undefined, "blocked subagent must not spawn a child");

  const missing = await runCli("missing-subagent", "Use shell without a platoon");
  assertCli(missing, "MISSING-SUBAGENT-BLOCKED", "shell before subagent");
  assert.equal(fs.existsSync(path.join(tmp, "missing-subagent-marker")), false, "blocked shell without subagent must not execute");

  const full = await runCli("full-flow", "Route through the platoons, then verify");
  assertCli(full, "FULL-FLOW-PASS", "full platoon flow");

  const child = records.get("full-flow:child");
  assert.ok(child?.seen, "platoon subagent did not run");
  assert.ok(child.bashResult?.includes("CHILD-BASH-OK"), "subagent child must bypass the main-session gate");
  assert.ok(records.get("full-flow")?.subagentResult?.includes("CHILD-BASH-CONFIRMED"), "main session did not receive the platoon report");
  assert.ok(records.get("full-flow")?.bashResult?.includes("PLATOON-GATE-BASH-OK"), "bash must be allowed after a successful platoon dispatch");

  assert.deepEqual(issues, [], `mock server recorded issues:\n${issues.join("\n")}`);
  console.log("runtime-platoons tests passed: direct shell blocked, registry required, platoon dispatch unlocks shell, child agents bypass gate");
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
