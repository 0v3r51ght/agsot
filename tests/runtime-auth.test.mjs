#!/usr/bin/env node
// Checks that blank API keys disconnect a provider instead of saving an unresolved credential.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const home = process.env.AGSOT_HOME || path.join(os.homedir(), ".agsot");
const cli = process.env.AGSOT_CLI || path.join(home, "runtime", "node_modules", "@earendil-works", "pi-coding-agent", "dist", "cli.js");
if (!fs.existsSync(cli)) {
  console.log(`SKIP: runtime CLI not found at ${cli}`);
  process.exit(0);
}
const dist = path.dirname(cli);
const { ModelRuntime } = await import(pathToFileURL(path.join(dist, "core", "model-runtime.js")).href);
const { InteractiveMode } = await import(pathToFileURL(path.join(dist, "modes", "interactive", "interactive-mode.js")).href);
const { initTheme } = await import(pathToFileURL(path.join(dist, "modes", "interactive", "theme", "theme.js")).href);
initTheme("dark");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agsot-auth-"));
const authPath = path.join(tmp, "auth.json");
const modelsPath = path.join(tmp, "models.json");
fs.writeFileSync(modelsPath, "{}");
fs.writeFileSync(authPath, JSON.stringify({
  "opencode-go": { type: "api_key", key: "" },
  deepseek: { type: "api_key", key: "test-only-valid-key" },
}));
process.env.PI_OFFLINE = "1";
const runtime = await ModelRuntime.create({ authPath, modelsPath });

const status = runtime.getProviderAuthStatus("opencode-go");
assert.equal(status.configured, false, "blank stored key must not configure a provider");
assert.notEqual(status.source, "stored", "blank stored key must not show as an unresolved stored credential");
const listed = await runtime.listCredentials({});
assert.ok(!listed.some((entry) => entry.providerId === "opencode-go"), "blank stored key must not be listed as a credential");
assert.ok(listed.some((entry) => entry.providerId === "deepseek"), "valid stored key must be preserved");

const statuses = [];
const errors = [];
const fake = {
  programStatus: { setBlocked() {} },
  settingsManager: { getOrCreateDeviceId: () => "test-device" },
  session: { model: undefined, modelRuntime: runtime },
  notifyAuthDialog: () => {},
  showAuthPrompt: async () => "   ",
  editorContainer: { clear() {}, addChild() {} },
  editor: {},
  ui: { setFocus() {}, requestRender() {} },
  footer: { invalidate() {} },
  updateAvailableProviderCount: () => {},
  showStatus: (message) => statuses.push(message),
  showError: (message) => errors.push(message),
  completeProviderAuthentication: async () => {},
  loginProvider: InteractiveMode.prototype.loginProvider,
  agsotDisconnectProvider: InteractiveMode.prototype.agsotDisconnectProvider,
};

await assert.rejects(
  () => InteractiveMode.prototype.loginProvider.call(fake, { signal: new AbortController().signal }, "opencode-go", "OpenCode Go", "api_key"),
  /AGSOT_EMPTY_API_KEY/,
  "blank API key must be rejected before it is saved",
);

await InteractiveMode.prototype.showApiKeyLoginDialog.call(fake, "opencode-go", "OpenCode Go");
assert.deepEqual(errors, [], "disconnecting with a blank key must not show an error");
assert.ok(statuses.some((line) => line.includes("OpenCode Go is not configured.")), "blank key must report provider as not configured");
const saved = JSON.parse(fs.readFileSync(authPath, "utf8"));
assert.ok(!("opencode-go" in saved), "disconnect must remove the stored provider credential");
assert.equal(saved.deepseek?.key, "test-only-valid-key", "other provider credentials must be preserved");

const interactiveSource = fs.readFileSync(path.join(dist, "modes", "interactive", "interactive-mode.js"), "utf8");
assert.ok(interactiveSource.includes("AGSOT_EMPTY_KEY_DISCONNECT_V1"), "runtime interactive mode is missing the empty-key disconnect patch");
assert.ok(!interactiveSource.includes("API key cannot be empty."), "custom endpoint blank key must disconnect instead of erroring");

fs.rmSync(tmp, { recursive: true, force: true });
console.log("PASS: runtime empty-key disconnect checks");
