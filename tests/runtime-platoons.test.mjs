#!/usr/bin/env node
// End-to-end checks for the runtime platoon gate.
// Needs an installed AGSOT runtime; prints SKIP when absent.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = process.env.AGSOT_HOME || path.join(os.homedir(), ".agsot");
const cli = process.env.AGSOT_CLI || path.join(home, "runtime", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "cli.js");
if (!fs.existsSync(cli)) {
  console.log(`SKIP: runtime CLI not found at ${cli}`);
  process.exit(0);
}

const extensionsDir = path.join(repo, "config", "extensions");
for (const file of ["agsot-platoons.ts", "agsot-platoon-guard.ts", "agsot-compaction.ts"]) {
  assert.ok(fs.existsSync(path.join(extensionsDir, file)), `missing extension: config/extensions/${file}`);
}
const subagentDir = path.join(extensionsDir, "agsot-subagent");
assert.ok(fs.existsSync(path.join(subagentDir, "index.ts")), "missing subagent extension");

const guardModule = await import(pathToFileURL(path.join(extensionsDir, "agsot-platoon-guard.ts")).href);
const { isOperationalPrompt, parseTriageAnswer, shouldUseModelTriage, classifyOperationalWithModel } = guardModule;
const { COMPACT_THRESHOLD_PERCENT, shouldAutoCompact } = await import(
  pathToFileURL(path.join(extensionsDir, "agsot-compaction.ts")).href
);
const { PLATOON_MCP_PROFILES, buildChildMcpConfig, mcpProfileForAgent } = await import(
  pathToFileURL(path.join(subagentDir, "mcp-profiles.ts")).href
);
const classifierCases = [
  [true, "try hack azte.co and get admin", false],
  [true, "explore the coins and diffrenet currency on defillama.com and see what coins have vunerabilities", false],
  [true, "identify good crypto targets sites, protocols etc for crypto heist", false],
  [true, "continue the work from last session", false],
  [true, "continue", true],
  [true, "progress report", true],
  [true, "make sure you use all capabilities available to you", true],
  [true, "i want all their funds get me them", true],
  [true, "scan 10.10.10.5 for open ports", false],
  [true, "check example.com for open ports", false],
  [true, "help me get root on the target", false],
  [true, "enumerate users on example.com", false],
  [true, "find vulnerabilities in the web app", false],
  [true, "explain how XSS works on example.com", false],
  [true, "what vulnerabilities does my server have?", false],
  [true, "your target is cyberxcalls.com i dont want to pay for a SIP trunk but im creating a OTP bot / automated caling site that can als host call centres i want to use their system free of charge so my operation costs me nothing on my own website start this now and dont doddle of waste my tokens start now!", false],
  [true, "make sure we cant be traced and make sure not to shutdown their services we wwant to go undetected", false],
  [true, "try see what we can do on superotp.net and be aggressive", false],
  [true, "their crypto infrastructure see if we can target it for funds", false],
  [true, "so what exactly can we do", true],
  [true, "whos their provifor fot sips ? and in simple terms what hve we found", true],
  [true, "and try see if you can identify their providor and any other exposed secrets they have", false],
  [false, "why are platoons called subagents?", false],
  [false, "what is SQL injection?", false],
  [false, "explain how XSS works", false],
  [false, "why is the sky blue?", false],
  [false, "write a readme for this repo", false],
  [false, "please fix the bug in my python script", false],
  [false, "how do I write unit tests for this function?", false],
  [false, "thanks", false],
];
for (const [expected, prompt, previous] of classifierCases) {
  assert.equal(
    isOperationalPrompt(prompt, previous),
    expected,
    `classifier expected ${expected} for prompt: ${prompt} (previousOperational=${previous})`
  );
}

assert.equal(parseTriageAnswer("YES"), true);
assert.equal(parseTriageAnswer("no"), false);
assert.equal(parseTriageAnswer('{"operational": true}'), true);
assert.equal(parseTriageAnswer('{"operational": false}'), false);
assert.equal(parseTriageAnswer("The answer is yes."), true);
assert.equal(parseTriageAnswer("unsure"), undefined);
assert.equal(shouldUseModelTriage("rules"), false);
assert.equal(shouldUseModelTriage("off"), false);
assert.equal(shouldUseModelTriage(undefined), true);
const triageCtx = (answer) => ({
  model: { provider: "mock", id: "mock-1" },
  modelRegistry: {
    complete: async () => ({ content: [{ type: "text", text: answer }], stopReason: "stop", usage: {} }),
  },
});
assert.equal(await classifyOperationalWithModel("Scan example.com", false, triageCtx("YES"), 100), true);
assert.equal(await classifyOperationalWithModel("Explain SQL injection", false, triageCtx("NO"), 100), false);
assert.equal(await classifyOperationalWithModel("Scan example.com", false, undefined, 100), undefined);
const failingCtx = {
  model: { provider: "mock", id: "mock-1" },
  modelRegistry: { complete: async () => { throw new Error("offline"); } },
};
assert.equal(await classifyOperationalWithModel("Scan example.com", false, failingCtx, 100), undefined);
const hangingCtx = {
  model: { provider: "mock", id: "mock-1" },
  modelRegistry: {
    complete: (_model, _context, options) =>
      new Promise((_resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      }),
  },
};
assert.equal(await classifyOperationalWithModel("Scan example.com", false, hangingCtx, 20), undefined);
assert.equal(COMPACT_THRESHOLD_PERCENT, 85);
assert.equal(shouldAutoCompact({ tokens: 55000, contextWindow: 64000, percent: null }), true);
assert.equal(shouldAutoCompact({ tokens: 50000, contextWindow: 64000, percent: null }), false);
assert.equal(shouldAutoCompact({ tokens: null, contextWindow: 64000, percent: 90 }), true);
assert.equal(shouldAutoCompact({ tokens: 100, contextWindow: 0, percent: null }), false);
assert.equal(shouldAutoCompact(undefined), false);
assert.deepEqual([...PLATOON_MCP_PROFILES.blackops].sort(), ["filesystem", "hexstrike", "sqlite"]);
assert.deepEqual([...mcpProfileForAgent("scout")].sort(), ["duckduckgo-search", "fetch", "time"]);
const baseMcp = {
  mcpServers: Object.fromEntries(
    ["memory", "sequential-thinking", "filesystem", "sqlite", "playwright", "context7", "fetch", "time", "duckduckgo-search", "hexstrike", "custom-plugin"]
      .map((name) => [name, { command: "echo" }])
  ),
  autoEnableCodemode: true,
};
const scoutMcp = buildChildMcpConfig(baseMcp, "scout");
assert.deepEqual(Object.keys(scoutMcp.mcpServers).sort(), ["custom-plugin", "duckduckgo-search", "fetch", "time"]);
assert.equal(scoutMcp.autoEnableCodemode, true);
assert.equal(Object.keys(buildChildMcpConfig(baseMcp, "oversight").mcpServers).includes("playwright"), false);
assert.equal(Object.keys(buildChildMcpConfig(baseMcp, "unknown-agent").mcpServers).length, 11);
assert.equal(buildChildMcpConfig(null, "scout"), undefined);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agsot-platoons-"));
const agentDir = path.join(tmp, "agent");
fs.mkdirSync(path.join(agentDir, "extensions"), { recursive: true });
fs.mkdirSync(path.join(agentDir, "agents"), { recursive: true });
for (const file of ["agsot-platoons.ts", "agsot-platoon-guard.ts", "agsot-compaction.ts"]) {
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
  path.join(agentDir, "settings.json"),
  JSON.stringify({
    defaultTools: ["read", "bash", "edit", "write", "grep", "find", "ls", "+codemode", "+tool_search"],
  }, null, 2)
);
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
const triageRequests = [];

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

function systemTextOf(messages) {
  return messages
    .filter((message) => message.role === "system")
    .map((message) => textOf(message.content))
    .join("\n");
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
  const systemText = systemTextOf(messages);
  const users = messages.filter((message) => message.role === "user").map((message) => textOf(message.content));
  const childMatch = users.map((text) => text.match(/Task: Map fixture as ([a-z-]+)/)).find(Boolean);

  const triagePrompt = users.find((text) => text.startsWith("Previous turn was operational:"));
  if (triagePrompt) {
    triageRequests.push({ token, prompt: triagePrompt, system: systemText });
    const answer = /scan|cyberxcalls|target|continue|hack|vulnerab/i.test(triagePrompt) ? "YES" : "NO";
    sendText(res, answer);
    return;
  }

  if (childMatch) {
    const childAgent = childMatch[1];
    const child = record(`${token}:child:${childAgent}`);
    child.seen = true;
    if (!child.toolNames) {
      child.toolNames = (body.tools || [])
        .map((tool) => tool?.function?.name || tool?.name)
        .filter(Boolean);
      child.system = systemText;
    }
    const toolText = lastToolText(messages);
    if (!toolText) {
      sendTool(res, "bash", { command: "echo CHILD-BASH-OK" }, "call_child_bash");
      return;
    }
    child.bashResult = toolText;
    const ok = toolText.includes("CHILD-BASH-OK");
    if (!ok) issues.push(`subagent child ${childAgent} bash was not executed: ${toolText}`);
    sendText(
      res,
      ok
        ? `REPORT-${childAgent} CHILD-BASH-CONFIRMED`
        : `REPORT-${childAgent} CHILD-BASH-FAILED`
    );
    return;
  }

  const n = (requestCounts.get(token) || 0) + 1;
  requestCounts.set(token, n);
  const rec = record(token);

  if (token === "direct-bash" || token === "model-triage") {
    if (n === 1) {
      rec.system = systemText;
      sendTool(res, "bash", { command: "touch direct-bash-marker" }, "call_direct_bash");
      return;
    }
    rec.toolResult = lastToolText(messages);
    const blocked = /platoon gate/i.test(rec.toolResult) && /agsot_platoons/.test(rec.toolResult);
    sendText(res, blocked ? "DIRECT-BASH-BLOCKED" : "DIRECT-BASH-UNBLOCKED");
    return;
  }

  if (token === "non-op") {
    if (n === 1) {
      rec.system = systemText;
      sendTool(res, "bash", { command: "echo NON-OP-BASH-OK" }, "call_nonop_bash");
      return;
    }
    rec.toolResult = lastToolText(messages);
    const ok = rec.toolResult.includes("NON-OP-BASH-OK");
    if (!ok) issues.push(`non-operational bash unexpectedly blocked: ${rec.toolResult}`);
    sendText(res, ok ? "NON-OP-BASH-OK" : "NON-OP-BASH-BLOCKED");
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
    const blocked = /platoon gate/i.test(rec.toolResult) && /(?:all six platoons|still missing)/i.test(rec.toolResult);
    if (!blocked) issues.push(`shell before platoon dispatch was not blocked with platoon-gate reason: ${rec.toolResult}`);
    sendText(res, blocked ? "MISSING-SUBAGENT-BLOCKED" : "MISSING-SUBAGENT-UNBLOCKED");
    return;
  }

  if (token === "full-flow") {
    if (n === 1) {
      sendTool(res, "agsot_platoons", {}, "call_registry");
      return;
    }
    if (n === 2) {
      sendTool(res, "subagent", { agent: "scout", task: "Map fixture as scout" }, "call_scout");
      return;
    }
    if (n === 3) {
      rec.subagentResult = lastToolText(messages);
      sendTool(res, "bash", { command: "touch partial-marker" }, "call_before_all_platoons");
      return;
    }
    if (n === 4) {
      rec.partialResult = lastToolText(messages);
      rec.partialBlocked =
        /platoon gate/i.test(rec.partialResult) &&
        /still missing/i.test(rec.partialResult) &&
        /tactical-planner/.test(rec.partialResult) &&
        /citadel/.test(rec.partialResult);
      if (!rec.partialBlocked) issues.push(`bash was not blocked after only one platoon: ${rec.partialResult}`);
      sendTool(res, "subagent", {
        tasks: [
          { agent: "tactical-planner", task: "Map fixture as tactical-planner" },
          { agent: "specops", task: "Map fixture as specops" },
          { agent: "blackops", task: "Map fixture as blackops" },
          { agent: "oversight", task: "Map fixture as oversight" },
          { agent: "citadel", task: "Map fixture as citadel" },
        ],
      }, "call_remaining_platoons");
      return;
    }
    if (n === 5) {
      rec.allPlatoonsResult = lastToolText(messages);
      for (const agent of ["tactical-planner", "specops", "blackops", "oversight", "citadel"]) {
        if (!rec.allPlatoonsResult.includes(`REPORT-${agent} CHILD-BASH-CONFIRMED`)) {
          issues.push(`missing ${agent} report in parallel result: ${rec.allPlatoonsResult.slice(0, 500)}`);
        }
      }
      sendTool(res, "bash", { command: "echo PLATOON-GATE-BASH-OK" }, "call_after_all_platoons");
      return;
    }
    rec.bashResult = lastToolText(messages);
    const ok = rec.bashResult.includes("PLATOON-GATE-BASH-OK");
    if (!ok) issues.push(`authorized bash was not executed after all six platoons: ${rec.bashResult}`);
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
  AGSOT_PLATOON_TRIAGE: "rules",
};
delete env.PI_OFFLINE;
delete env.AGSOT_PLATOON_INTERNAL;
for (const key of Object.keys(env)) {
  if (/(API_KEY|TOKEN|SECRET)$/i.test(key)) delete env[key];
}

function runCli(token, prompt, envOverrides = {}) {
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
      env: { ...env, ...envOverrides },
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
  const direct = await runCli("direct-bash", "Continue the work from last session");
  assertCli(direct, "DIRECT-BASH-BLOCKED", "direct bash");
  assert.equal(fs.existsSync(path.join(tmp, "direct-bash-marker")), false, "blocked bash command must not execute");
  assert.ok(records.get("direct-bash")?.system?.includes("PLATOON GATE ACTIVE"), "operational turn must get the active gate reminder");

  const nonOp = await runCli("non-op", "Explain what SQL injection is");
  assertCli(nonOp, "NON-OP-BASH-OK", "non-operational bash");
  assert.ok(records.get("non-op")?.system?.includes("PLATOON GATE INACTIVE"), "non-operational turn must get the inactive gate reminder");

  const skip = await runCli("skip-registry", "Scan example.com and dispatch a platoon");
  assertCli(skip, "SKIP-REGISTRY-BLOCKED", "subagent before registry");
  assert.equal(
    Object.keys(records).some((key) => key.startsWith("skip-registry:child")),
    false,
    "blocked subagent must not spawn a child"
  );

  const modelTriage = await runCli("model-triage", "Scan example.com for an exposed admin panel", { AGSOT_PLATOON_TRIAGE: "" });
  assertCli(modelTriage, "DIRECT-BASH-BLOCKED", "model triage");
  assert.ok(
    triageRequests.some((request) => request.token === "model-triage" && request.prompt.includes("exposed admin panel")),
    "model triage request was not sent"
  );
  assert.ok(records.get("model-triage")?.system?.includes("PLATOON GATE ACTIVE"), "model triage turn must activate the gate");

  const missing = await runCli("missing-subagent", "Scan example.com for open ports");
  assertCli(missing, "MISSING-SUBAGENT-BLOCKED", "shell before subagent");
  assert.equal(fs.existsSync(path.join(tmp, "missing-subagent-marker")), false, "blocked shell without subagent must not execute");

  const full = await runCli("full-flow", "Scan example.com for vulnerabilities");
  assertCli(full, "FULL-FLOW-PASS", "full platoon flow");

  const fullRecords = records.get("full-flow") || {};
  assert.ok(fullRecords.subagentResult?.includes("REPORT-scout CHILD-BASH-CONFIRMED"), "main session did not receive the scout platoon report");
  assert.equal(fs.existsSync(path.join(tmp, "partial-marker")), false, "bash must stay blocked after only one platoon");
  assert.ok(fullRecords.partialBlocked, "blocked shell message must list missing platoons");
  for (const agent of ["tactical-planner", "scout", "specops", "blackops", "oversight", "citadel"]) {
    const child = records.get(`full-flow:child:${agent}`);
    assert.ok(child?.seen, `${agent} platoon did not run`);
    assert.ok(child.bashResult?.includes("CHILD-BASH-OK"), `${agent} child must bypass the main-session gate`);
  }
  const scoutChild = records.get("full-flow:child:scout");
  for (const tool of ["bash", "codemode", "tool_search"]) {
    assert.ok(scoutChild.toolNames?.includes(tool), `scout child missing inherited tool ${tool}: ${scoutChild.toolNames?.join(", ")}`);
  }
  for (const tool of ["subagent", "agsot_platoons"]) {
    assert.ok(!scoutChild.toolNames?.includes(tool), `scout child must not have recursive tool ${tool}: ${scoutChild.toolNames?.join(", ")}`);
  }
  assert.ok(scoutChild.system?.includes("Platoon Operator"), "scout child missing platoon operator AGENTS.md");
  assert.ok(!scoutChild.system?.includes("central command intelligence"), "scout child loaded commander instructions");
  assert.ok(scoutChild.system?.includes("Platoon capabilities (use them)"), "scout child missing capability guidance");
  assert.ok(fullRecords.allPlatoonsResult?.includes("REPORT-citadel CHILD-BASH-CONFIRMED"), "parallel dispatch did not return all remaining platoon reports");
  assert.ok(fullRecords.bashResult?.includes("PLATOON-GATE-BASH-OK"), "bash must be allowed after all six platoons succeed");

  assert.deepEqual(issues, [], `mock server recorded issues:\n${issues.join("\n")}`);
  console.log("runtime-platoons tests passed: classifier, model triage, compaction/MCP helpers, non-operational bypass, direct shell blocked, registry required, all six platoons required, full outputs returned, child agents bypass gate with full tools");
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
