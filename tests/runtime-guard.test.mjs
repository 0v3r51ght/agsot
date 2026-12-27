#!/usr/bin/env node
// End-to-end checks for the malformed tool-call guard and session repair.
// Needs an installed AGSOT runtime; prints SKIP when absent.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { repairSessionText } from "../scripts/repair-sessions.mjs";

const home = process.env.AGSOT_HOME || path.join(os.homedir(), ".agsot");
const cli = process.env.AGSOT_CLI || path.join(home, "runtime", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "cli.js");
if (!fs.existsSync(cli)) {
  console.log(`SKIP: runtime CLI not found at ${cli}`);
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agsot-guard-"));
const agentDir = path.join(tmp, "agent");
const sessionsDir = path.join(tmp, "sessions");
fs.mkdirSync(agentDir, { recursive: true });
fs.mkdirSync(sessionsDir, { recursive: true });

let seq = 0;
const counts = new Map();
let server;
const issues = [];

function chunk(delta, finish = null) {
  return {
    id: `chatcmpl-guard-${seq}`,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model: "mock-1",
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
}

function sendStream(res, parts) {
  seq++;
  const id = `chatcmpl-guard-${seq}`;
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "connection": "keep-alive" });
  for (const part of parts) {
    res.write(`data: ${JSON.stringify({ ...chunk(part.delta, part.finish ?? null), id })}\n\n`);
  }
  res.write("data: [DONE]\n\n");
  res.end();
}

function failRequest(res, message) {
  issues.push(message);
  res.writeHead(400, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: { message, type: "invalid_request_error" } }));
}

function historyProblem(messages) {
  if (!Array.isArray(messages)) return "messages missing";
  for (const msg of messages) {
    if (Array.isArray(msg.tool_calls)) {
      for (const tc of msg.tool_calls) {
        if (typeof tc.id !== "string" || !tc.id.trim()) return `empty tool_call id on assistant message`;
        if (!tc.function || typeof tc.function.name !== "string" || !tc.function.name.trim()) return "empty tool_call name";
      }
    }
    if (msg.role === "tool") {
      if (typeof msg.tool_call_id !== "string" || !msg.tool_call_id.trim()) return "missing tool_call_id on tool message";
    }
  }
  return null;
}

server = http.createServer(async (req, res) => {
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
    failRequest(res, "invalid request JSON");
    return;
  }
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const n = (counts.get(token) || 0) + 1;
  counts.set(token, n);
  const messages = body.messages || [];

  if (token === "malformed") {
    if (n === 1) {
      sendStream(res, [
        {
          delta: {
            tool_calls: [{
              index: 0,
              id: "",
              type: "function",
              function: { name: "", arguments: JSON.stringify({ command: "echo MALFORMED-SHOULD-NOT-RUN" }) },
            }],
          },
        },
        { delta: {}, finish: "tool_calls" },
      ]);
      return;
    }
    const problem = historyProblem(messages);
    if (problem) return failRequest(res, problem);
    const assistant = messages.find((m) => Array.isArray(m.tool_calls) && m.tool_calls.length);
    if (!assistant) return failRequest(res, "sanitized assistant tool call was not sent");
    const tc = assistant.tool_calls[0];
    if (tc.function.name !== "invalid_tool_call") return failRequest(res, `unexpected tool name ${tc.function.name}`);
    const tool = messages.find((m) => m.role === "tool" && m.tool_call_id === tc.id);
    if (!tool) return failRequest(res, "tool result does not match sanitized tool_call id");
    if (!String(tool.content).includes("invalid_tool_call")) return failRequest(res, "sanitized tool result lacks invalid_tool_call hint");
    sendStream(res, [{ delta: { content: "RECOVERED-FROM-MALFORMED" } }, { delta: {}, finish: "stop" }]);
    return;
  }

  if (token === "control") {
    if (n === 1) {
      sendStream(res, [
        {
          delta: {
            tool_calls: [{
              index: 0,
              id: "call_control_1",
              type: "function",
              function: { name: "bash", arguments: JSON.stringify({ command: "echo CONTROL-BASH-OK" }) },
            }],
          },
        },
        { delta: {}, finish: "tool_calls" },
      ]);
      return;
    }
    const problem = historyProblem(messages);
    if (problem) return failRequest(res, problem);
    const assistant = messages.find((m) => Array.isArray(m.tool_calls) && m.tool_calls.length);
    if (!assistant || assistant.tool_calls[0].id !== "call_control_1") return failRequest(res, "valid tool call id changed");
    const tool = messages.find((m) => m.role === "tool" && m.tool_call_id === "call_control_1");
    if (!tool || !String(tool.content).includes("CONTROL-BASH-OK")) return failRequest(res, "valid bash tool did not execute");
    sendStream(res, [{ delta: { content: "CONTROL-PASS" } }, { delta: {}, finish: "stop" }]);
    return;
  }

  if (token === "resume") {
    const problem = historyProblem(messages);
    if (problem) return failRequest(res, problem);
    const replayed = messages.some((m) => Array.isArray(m.tool_calls) && m.tool_calls.length);
    if (replayed) return failRequest(res, "poisoned tool call was replayed from session history");
    sendStream(res, [{ delta: { content: "RESUME-PASS" } }, { delta: {}, finish: "stop" }]);
    return;
  }

  failRequest(res, `unknown test token ${token}`);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
fs.writeFileSync(
  path.join(agentDir, "models.json"),
  JSON.stringify({
    providers: {
      mock: {
        baseUrl: `http://127.0.0.1:${port}/v1`,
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

function runCli(token, extraArgs) {
  const args = [
    cli,
    "--agent-dir", agentDir,
    "--provider", "mock",
    "--model", "mock-1",
    "--api-key", token,
    "--no-extensions",
    "--no-mcp",
    "--no-skills",
    "--no-prompt-templates",
    "--no-themes",
    "--no-context-files",
    "--tools", "bash",
    ...extraArgs,
  ];
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: tmp,
      env: {
        ...process.env,
        HOME: tmp,
        AGSOT_HOME: path.join(tmp, ".agsot"),
        PI_SKIP_VERSION_CHECK: "1",
      },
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
      resolve({ status, stdout, stderr, signal, timedOut, error: undefined });
    });
  });
}

function assertCli(result, expected, label) {
  const output = `${result.stdout || ""}\n${result.stderr || ""}`;
  assert.equal(result.error, undefined, `${label}: spawn error ${result.error}`);
  assert.equal(result.timedOut, false, `${label}: timed out\n${output}`);
  assert.equal(result.status, 0, `${label}: exit ${result.status} (${result.signal || "no signal"})\n${output}`);
  assert.ok(output.includes(expected), `${label}: missing ${expected}\n${output}`);
}

const now = Date.now();
const fixtureEntries = (prefix) => [
  { type: "session", version: 3, id: `guard-${prefix}`, timestamp: new Date(now).toISOString(), cwd: tmp },
  { type: "model_change", id: `${prefix}-m1`, parentId: null, timestamp: new Date(now).toISOString(), provider: "mock", modelId: "mock-1" },
  {
    type: "message",
    id: `${prefix}-u1`,
    parentId: `${prefix}-m1`,
    timestamp: new Date(now).toISOString(),
    message: { role: "user", content: [{ type: "text", text: "start" }], timestamp: now },
  },
  {
    type: "message",
    id: `${prefix}-a1`,
    parentId: `${prefix}-u1`,
    timestamp: new Date(now).toISOString(),
    message: {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "bad call next", thinkingSignature: "reasoning_content" },
        { type: "toolCall", id: "", name: "", arguments: { command: "echo POISON" } },
      ],
      api: "openai-completions",
      provider: "mock",
      model: "mock-1",
      usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
      stopReason: "toolUse",
      timestamp: now,
    },
  },
  {
    type: "message",
    id: `${prefix}-t1`,
    parentId: `${prefix}-a1`,
    timestamp: new Date(now).toISOString(),
    message: {
      role: "toolResult",
      toolCallId: "",
      toolName: "",
      content: [{ type: "text", text: "Tool  not found" }],
      isError: true,
      timestamp: now,
    },
  },
  {
    type: "message",
    id: `${prefix}-u2`,
    parentId: `${prefix}-t1`,
    timestamp: new Date(now).toISOString(),
    message: { role: "user", content: [{ type: "text", text: "continue" }], timestamp: now },
  },
];

try {
  // 1. Malformed streamed tool call is sanitized before execution and replay.
  assertCli(await runCli("malformed", ["--no-session", "-p", "test malformed"]), "RECOVERED-FROM-MALFORMED", "malformed stream");

  // 2. Valid tool calls and their outputs still pass through untouched.
  assertCli(await runCli("control", ["--no-session", "-p", "test control"]), "CONTROL-PASS", "valid tool call");

  // 3. An already-poisoned session JSONL can be resumed because replay filters it.
  const poisonedFile = path.join(sessionsDir, "2026-12-27T10-07-10-615Z_poison-guard.jsonl");
  fs.writeFileSync(poisonedFile, fixtureEntries("resume").map((e) => JSON.stringify(e)).join("\n") + "\n");
  const resumed = await runCli("resume", ["--session-dir", sessionsDir, "--session", poisonedFile, "-p", "continue"]);
  assertCli(resumed, "RESUME-PASS", "poisoned session resume");

  // 4. Session repair script removes bad entries, keeps valid ones, re-parents children.
  const parsedBefore = fixtureEntries("unit");
  const unit = repairSessionText(parsedBefore.map((e) => JSON.stringify(e)).join("\n") + "\n");
  assert.ok(unit.repaired >= 2, "repair should flag malformed toolCall and toolResult");
  const repairedEntries = unit.text.trim().split("\n").map((line) => JSON.parse(line));
  assert.ok(!JSON.stringify(repairedEntries).includes('"id":""'), "empty tool call id remains");
  assert.ok(!JSON.stringify(repairedEntries).includes('"toolCallId":""'), "empty tool result id remains");
  const followup = repairedEntries.find((e) => e.id === "unit-u2");
  assert.equal(followup.parentId, "unit-a1", "follow-up user entry should be re-parented to surviving assistant entry");
  const droppedAssistant = repairSessionText([
    { type: "session", version: 3, id: "x", timestamp: new Date(now).toISOString(), cwd: tmp },
    { type: "message", id: "a", parentId: null, timestamp: new Date(now).toISOString(), message: { role: "assistant", content: [{ type: "toolCall", id: "", name: "", arguments: {} }], stopReason: "toolUse" } },
    { type: "message", id: "b", parentId: "a", timestamp: new Date(now).toISOString(), message: { role: "user", content: [{ type: "text", text: "after" }] } },
  ].map((e) => JSON.stringify(e)).join("\n") + "\n");
  assert.equal(JSON.parse(droppedAssistant.text.trim().split("\n")[1]).parentId, null, "child should re-parent past dropped assistant entry");

  const repairDir = path.join(tmp, "repair-fixture");
  fs.mkdirSync(repairDir, { recursive: true });
  const repairFile = path.join(repairDir, "bad.jsonl");
  fs.writeFileSync(repairFile, fixtureEntries("cli").map((e) => JSON.stringify(e)).join("\n") + "\n");
  const repairScript = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "scripts", "repair-sessions.mjs");
  const checkBad = spawnSync(process.execPath, [repairScript, "--check", repairDir], { encoding: "utf8" });
  assert.equal(checkBad.status, 1, `--check should report dirty session\n${checkBad.stdout}${checkBad.stderr}`);
  assert.ok(!fs.existsSync(`${repairFile}.pre-repair.bak`), "--check must not write a backup");
  const fix = spawnSync(process.execPath, [repairScript, "--fix", repairDir], { encoding: "utf8" });
  assert.equal(fix.status, 0, `--fix failed\n${fix.stdout}${fix.stderr}`);
  assert.ok(fs.existsSync(`${repairFile}.pre-repair.bak`), "backup missing after --fix");
  const checkGood = spawnSync(process.execPath, [repairScript, "--check", repairDir], { encoding: "utf8" });
  assert.equal(checkGood.status, 0, `--check should pass after repair\n${checkGood.stdout}${checkGood.stderr}`);

  assert.deepEqual(issues, [], `mock server recorded issues:\n${issues.join("\n")}`);
  console.log("runtime-guard tests passed: malformed stream, valid tool call, poisoned resume, session repair");
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
