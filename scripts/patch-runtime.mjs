#!/usr/bin/env node
/**
 * A.G.S.O.T runtime rebrand + command patch.
 * Target: @earendil-works/pi-coding-agent@1.8.0 (unbundled dist/cli.js entry).
 * Made by 0v3r51ght.
 */
import fs from "node:fs";
import path from "node:path";

const home = process.env.AGSOT_HOME || path.join(process.env.HOME || "", ".agsot");
const pkgRoot = process.argv[2] || path.join(home, "runtime", "node_modules", "@earendil-works", "pi-coding-agent");
const dist = path.join(pkgRoot, "dist");

function fail(msg) {
  console.error(`AGSOT PATCH ERROR: ${msg}`);
  process.exit(1);
}
function read(file) {
  if (!fs.existsSync(file)) fail(`missing ${file}`);
  return fs.readFileSync(file, "utf8");
}
function write(file, text) {
  fs.writeFileSync(file, text);
}
function replaceOnce(text, needle, replacement, label) {
  const at = text.indexOf(needle);
  if (at === -1) fail(`patch anchor not found: ${label}`);
  if (text.indexOf(needle, at + 1) !== -1) fail(`patch anchor is not unique: ${label}`);
  return text.slice(0, at) + replacement + text.slice(at + needle.length);
}

// ---- package.json: official Pi rebrand hook ---------------------------------
const pkgFile = path.join(pkgRoot, "package.json");
const pkg = JSON.parse(read(pkgFile));
pkg.piConfig = { name: "agsot", configDir: ".agsot" };
pkg.description = "A.G.S.O.T - Assault Garden Special Operations Toolkit (agentic offensive security harness)";
write(pkgFile, JSON.stringify(pkg, null, "\t") + "\n");

// ---- built-in slash command registry ---------------------------------------
const commands = `export const BUILTIN_SLASH_COMMANDS = [
    { name: "new", description: "Start a new operation session" },
    { name: "clear", description: "Clear the visible chat, keep the current session" },
    { name: "resume", description: "Resume a previous session" },
    { name: "compact", description: "Compact the current context" },
    { name: "Stop", description: "Stop the agent and all background processes" },
    { name: "thinking", description: "Set reasoning effort", argumentHint: "<none|medium|high>" },
    { name: "model", description: "Select a model", argumentHint: "<provider/model>" },
    { name: "connect", description: "Connect a provider, add a custom endpoint, or configure an API key", argumentHint: "<provider>" },
];`;
const slashFile = path.join(dist, "core", "slash-commands.js");
let slash = read(slashFile);
slash = slash.replace(/export const BUILTIN_SLASH_COMMANDS = \[[\s\S]*?\n\];/, commands);
if (!slash.includes('name: "clear"') || !slash.includes('name: "Stop"')) fail("slash command registry patch failed");
write(slashFile, slash);

// ---- interactive dispatcher -------------------------------------------------
const imFile = path.join(dist, "modes", "interactive", "interactive-mode.js");
let im = read(imFile);
if (!im.includes("AGSOT_PATCH_V1")) {
const handlerAnchor = `            text = text.trim();
            if (!text)
                return;`;
const handlers = `${handlerAnchor}
            // AGSOT_PATCH_V1
            // ===== AGSOT managed commands =====
            if (text === "/clear") {
                this.editor.setText("");
                this.handleClearViewCommand();
                return;
            }
            if (text === "/Stop" || text === "/stop") {
                this.editor.setText("");
                await this.handleStopCommand();
                return;
            }
            if (text === "/connect" || text.startsWith("/connect ")) {
                const providerRef = text.startsWith("/connect ") ? text.slice(9).trim() : undefined;
                this.editor.setText("");
                await this.handleLoginCommand(providerRef);
                return;
            }
            // ===== end AGSOT managed commands =====`;
im = replaceOnce(im, handlerAnchor, handlers, "submit handler start");

const disabledAnchor = `            // ===== end AGSOT managed commands =====`;
const disabled = `${disabledAnchor}
            if (/^\\/(?:settings|scoped-models|export|import|share|bug|copy|name|session|changelog|hotkeys|fork|clone|tree|trust|login|logout|quit|reload|debug|arminsayshi|dementedelves)(?:\\s|$)/.test(text)) {
                this.editor.setText("");
                this.showWarning("Command disabled in AGSOT. Available: /new /clear /resume /remove /compact /Stop /thinking /model /connect /mcp /purge /update");
                return;
            }`;
im = replaceOnce(im, disabledAnchor, disabled, "disabled command guard");

const methods = `    handleClearViewCommand() {
        this.clearStatusIndicator();
        this.chatContainer.clear();
        this.ui.requestRender();
    }
    async handleStopCommand() {
        this.clearStatusIndicator();
        try {
            await this.session.abort();
            this.session.abortBash();
            this.session.abortCompaction?.();
            this.session.abortRetry?.();
            this.session.clearQueue?.();
            killTrackedDetachedChildren();
            this.showStatus("AGSOT: all operations stopped");
        }
        catch (error) {
            this.showWarning(\`AGSOT stop failed: \${error instanceof Error ? error.message : String(error)}\`);
        }
        this.ui.requestRender();
    }
    handleDebugCommand() {`;
im = replaceOnce(im, "    handleDebugCommand() {", methods, "command methods");
im = im.replace("✓ New session started", "✓ AGSOT: new operation started");
if (!im.includes("handleClearViewCommand()") || !im.includes("handleStopCommand()")) fail("interactive dispatcher patch failed");
write(imFile, im);
}

// ---- AGSOT command safety patch v2 -----------------------------------------
let imV2 = read(imFile);
if (!imV2.includes("AGSOT_PATCH_V2")) {
const trimAnchor = `            text = text.trim();
            if (!text)
                return;
`;
imV2 = replaceOnce(imV2, trimAnchor, `${trimAnchor}            // AGSOT_PATCH_V2
            if (text.startsWith("//")) text = text.slice(1);
`, "command normalization");
const bashAnchor = `            // Handle bash command (! for normal, !! for excluded from context)`;
imV2 = replaceOnce(imV2, bashAnchor, `            // AGSOT_PATCH_V2_COMMAND_GUARD
            if (text.startsWith("/") && !this.isExtensionCommand(text)) {
                this.editor.setText("");
                this.showWarning("Unknown command. Available: /new /clear /resume /remove /compact /Stop /thinking /model /connect /mcp /purge /update");
                return;
            }
${bashAnchor}`, "unknown command guard");
write(imFile, imV2);
}

// ---- AGSOT thinking alias ---------------------------------------------------
let imV3 = read(imFile);
if (!imV3.includes("AGSOT_PATCH_V3")) {
  const thinkingAnchor = `        const normalized = searchTerm.trim().toLowerCase();`;
  imV3 = replaceOnce(imV3, thinkingAnchor, `        let normalized = searchTerm.trim().toLowerCase();
        // AGSOT_PATCH_V3: accept "none" as the human name for thinking off.
        if (normalized === "none") normalized = "off";`, "thinking none alias");
  write(imFile, imV3);
}

// ---- AGSOT custom OpenAI-compatible endpoint --------------------------------
let imCustom = read(imFile);
if (!imCustom.includes("AGSOT_CUSTOM_ENDPOINT_V1")) {
  const inputFile = path.join(dist, "modes", "interactive", "components", "extension-input.js");
  let inputComp = read(inputFile);
  if (!inputComp.includes("AGSOT_MASKED_INPUT")) {
    inputComp = replaceOnce(
      inputComp,
      `        this.input = new Input();
        if (opts?.initialValue)`,
      `        this.input = new Input();
        // AGSOT_MASKED_INPUT
        if (opts?.masked) {
            const realRender = this.input.render.bind(this.input);
            this.input.render = function (width) {
                const realValue = this.value;
                const realCursor = this.cursor;
                this.value = "•".repeat(realValue.length);
                this.cursor = realCursor;
                try {
                    return realRender(width);
                }
                finally {
                    this.value = realValue;
                    this.cursor = realCursor;
                }
            };
        }
        if (opts?.initialValue)`,
      "masked input support"
    );
    write(inputFile, inputComp);
  }
  imCustom = replaceOnce(
    imCustom,
    `            const input = new ExtensionInputComponent(title, placeholder, (value) => finish(value), () => finish(undefined), { tui: this.ui, timeout: opts?.timeout });`,
    `            const input = new ExtensionInputComponent(title, placeholder, (value) => finish(value), () => finish(undefined), { tui: this.ui, timeout: opts?.timeout, masked: opts?.masked });`,
    "masked input option"
  );
  imCustom = replaceOnce(
    imCustom,
    `        const apiKeyLabel = "Sign in with an API key";
        const availableAuthTypes = providerOptions`,
    `        const apiKeyLabel = "Sign in with an API key";
        // AGSOT_CUSTOM_ENDPOINT_V1
        const customEndpointLabel = !providerOptions ? "Add a custom endpoint (OpenAI-compatible API)" : undefined;
        const availableAuthTypes = providerOptions`,
    "custom endpoint label"
  );
  imCustom = replaceOnce(
    imCustom,
    `        if (radiusLabel)
            options.push(radiusLabel);
        if (options.length === 0) {`,
    `        if (radiusLabel)
            options.push(radiusLabel);
        if (customEndpointLabel)
            options.push(customEndpointLabel);
        if (options.length === 0) {`,
    "custom endpoint option"
  );
  imCustom = replaceOnce(
    imCustom,
    `                if (radiusOption && option === radiusLabel) {
                    void this.startProviderLogin(radiusOption, () => this.showLoginAuthTypeSelector());
                    return;
                }
                const authType = option === subscriptionLabel ? "oauth" : "api_key";`,
    `                if (radiusOption && option === radiusLabel) {
                    void this.startProviderLogin(radiusOption, () => this.showLoginAuthTypeSelector());
                    return;
                }
                if (customEndpointLabel && option === customEndpointLabel) {
                    void this.startCustomEndpointFlow(() => this.showLoginAuthTypeSelector());
                    return;
                }
                const authType = option === subscriptionLabel ? "oauth" : "api_key";`,
    "custom endpoint selection"
  );
  const customMethods = `    // AGSOT_CUSTOM_ENDPOINT_V1
    async startCustomEndpointFlow(onBack) {
        const modelsPath = path.join(getAgentDir(), "models.json");
        const ask = async (title, placeholder, masked) => {
            const value = await this.showExtensionInput(title, placeholder, masked ? { masked: true } : undefined);
            return value === undefined ? undefined : value.trim();
        };
        try {
            const id = await ask("Custom endpoint: provider ID (letters, numbers, . _ -)", "my-endpoint");
            if (id === undefined) {
                onBack?.();
                return;
            }
            if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) {
                this.showError("Invalid provider ID. Use letters, numbers, dots, underscores, or hyphens.");
                onBack?.();
                return;
            }
            let root = { providers: {} };
            if (fs.existsSync(modelsPath)) {
                const raw = fs.readFileSync(modelsPath, "utf8").trim();
                if (raw) {
                    try {
                        root = JSON.parse(raw);
                    }
                    catch (error) {
                        this.showError("Could not parse models.json: " + (error instanceof Error ? error.message : String(error)));
                        onBack?.();
                        return;
                    }
                }
            }
            if (!root || typeof root !== "object")
                root = { providers: {} };
            if (!root.providers || typeof root.providers !== "object")
                root.providers = {};
            if (root.providers[id]) {
                const replace = await this.showExtensionConfirm("Custom endpoint", 'Provider ID "' + id + '" already exists. Replace its endpoint configuration?');
                if (!replace) {
                    onBack?.();
                    return;
                }
            }
            let baseUrl = await ask("Custom endpoint " + id + ": base URL", "https://api.example.com/v1");
            if (baseUrl === undefined) {
                onBack?.();
                return;
            }
            try {
                const parsed = new URL(baseUrl);
                if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
                    throw new Error("unsupported protocol");
                baseUrl = baseUrl.replace(/\\/+$/, "");
            }
            catch {
                this.showError("Base URL must start with http:// or https://.");
                onBack?.();
                return;
            }
            const apiKey = await ask("Custom endpoint " + id + ": API key (hidden)", "sk-...", true);
            if (apiKey === undefined) {
                onBack?.();
                return;
            }
            if (!apiKey) {
                this.showError("API key cannot be empty.");
                onBack?.();
                return;
            }
            const modelInput = await ask("Custom endpoint " + id + ": model ID (blank to discover)", "model-name");
            if (modelInput === undefined) {
                onBack?.();
                return;
            }
            let models;
            if (modelInput) {
                models = [{ id: modelInput, name: modelInput.replace(/[-_]/g, " ").replace(/\\b\\w/g, (c) => c.toUpperCase()) }];
            }
            else {
                const candidates = [baseUrl];
                if (!/\\/v\\d+$/i.test(baseUrl))
                    candidates.push(baseUrl + "/v1");
                let data = [];
                let lastError = "no response";
                for (const candidate of candidates) {
                    try {
                        this.showStatus("Discovering models from " + candidate + "/models ...");
                        const response = await fetch(candidate + "/models", {
                            headers: { Accept: "application/json", Authorization: "Bearer " + apiKey },
                            signal: AbortSignal.timeout(15000),
                        });
                        if (!response.ok) {
                            lastError = "HTTP " + response.status;
                            continue;
                        }
                        const body = await response.json();
                        const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
                        const filtered = list.filter((entry) => typeof entry?.id === "string" && entry.id && !/(image|video|embed|embedding|tts|speech|whisper|audio|rerank)/i.test(entry.id));
                        if (filtered.length === 0) {
                            lastError = "no chat models returned";
                            continue;
                        }
                        baseUrl = candidate;
                        data = filtered.map((entry) => ({
                            id: entry.id,
                            name: typeof entry.name === "string" && entry.name ? entry.name : entry.id.replace(/[-_]/g, " ").replace(/\\b\\w/g, (c) => c.toUpperCase()),
                        }));
                        break;
                    }
                    catch (error) {
                        lastError = error instanceof Error ? error.message : String(error);
                    }
                }
                if (data.length === 0) {
                    this.showError("Could not discover models at " + baseUrl + "/models (" + lastError + "). Run /connect again and enter a model ID.");
                    onBack?.();
                    return;
                }
                models = data;
            }
            const displayName = id.replace(/[-_]/g, " ").replace(/\\b\\w/g, (c) => c.toUpperCase());
            root.providers[id] = {
                name: displayName,
                baseUrl,
                api: "openai-completions",
                models,
            };
            fs.mkdirSync(path.dirname(modelsPath), { recursive: true });
            const tempModelsPath = modelsPath + ".tmp-" + process.pid;
            fs.writeFileSync(tempModelsPath, JSON.stringify(root, null, 2) + "\\n", { mode: 0o600 });
            fs.chmodSync(tempModelsPath, 0o600);
            fs.renameSync(tempModelsPath, modelsPath);
            await this.session.modelRuntime.credentials.modify(id, async () => ({ type: "api_key", key: apiKey }));
            await this.session.modelRuntime.credentials.settled();
            this.showStatus("Refreshing models for " + id + "...");
            await this.session.modelRuntime.refresh({ providers: [id], allowNetwork: false });
            await this.updateAvailableProviderCount();
            this.footer.invalidate();
            this.ui.requestRender();
            const available = this.session.modelRuntime.getAvailableSnapshot().filter((model) => model.provider === id);
            this.showStatus('Custom endpoint "' + id + '" saved with ' + available.length + " model" + (available.length === 1 ? "" : "s") + ". Use /model to select a model.");
        }
        catch (error) {
            this.showError("Custom endpoint setup failed: " + (error instanceof Error ? error.message : String(error)));
        }
    }
`;
  imCustom = replaceOnce(imCustom, "    handleDebugCommand() {", customMethods + "    handleDebugCommand() {", "custom endpoint methods");
  write(imFile, imCustom);
}

// ---- AGSOT onboarding wording ---------------------------------------------
const bundleChunk = path.join(dist, "bundle", "chunks", "chunk-F5RK6SS3.js");
if (fs.existsSync(bundleChunk)) {
  let b = read(bundleChunk);
  b = b.replaceAll(
    "Pi can explain its own features and look up its docs. Ask it how to use or extend Pi.",
    "A.G.S.O.T can explain its features and look up its docs. Ask it what you need."
  );
  write(bundleChunk, b);
}
let imOnboarding = read(imFile);
imOnboarding = imOnboarding.replaceAll(
  "Pi can explain its own features and look up its docs. Ask it how to use or extend Pi.",
  "A.G.S.O.T can explain its features and look up its docs. Ask it what you need."
);
write(imFile, imOnboarding);

// ---- user-facing leftovers -------------------------------------------------
const modelSelectorFile = path.join(dist, "modes", "interactive", "components", "model-selector.js");
let modelSelector = read(modelSelectorFile);
modelSelector = modelSelector.replaceAll(
  "Only showing models from configured providers. Use /login to add providers.",
  "Only showing models from configured providers. Use /connect to add one."
);
write(modelSelectorFile, modelSelector);

const oauthSelectorFile = path.join(dist, "modes", "interactive", "components", "oauth-selector.js");
let oauthSelector = read(oauthSelectorFile);
oauthSelector = oauthSelector.replaceAll("No providers logged in. Use /login first.", "No providers connected. Use /connect first.");
write(oauthSelectorFile, oauthSelector);

const authGuidanceFile = path.join(dist, "core", "auth-guidance.js");
let authGuidance = read(authGuidanceFile);
authGuidance = authGuidance.replaceAll("Use /login to log into a provider via OAuth or API key.", "Use /connect to connect a provider via OAuth or API key.");
write(authGuidanceFile, authGuidance);

let im2 = read(imFile);
im2 = im2.replaceAll(
  "If this looks like a ${APP_NAME} bug, use /bug to send a report to the developers.",
  "If this looks like an A.G.S.O.T fault, run: agsot doctor."
);
im2 = im2.replaceAll(
  "${APP_NAME} crashed on ${when} (${crash.message}). Run /bug to report it; the crash details are attached automatically.",
  "${APP_NAME} crashed on ${when} (${crash.message}). Run: agsot doctor. The crash details are attached automatically."
);
im2 = im2.replaceAll(
  "To report this crash: ${resume} run /bug. The crash details are attached automatically.",
  "To recover: ${resume} run: agsot doctor. The crash details are attached automatically."
);
write(imFile, im2);

// ---- slash completion after a leftover "/" ---------------------------------
const autocompleteFile = path.join(dist, "bundle", "chunks", "chunk-WXHIGTRT.js");
if (fs.existsSync(autocompleteFile)) {
  let ac = read(autocompleteFile);
  ac = ac.replaceAll(
    'if(prefix.startsWith("/")&&beforePrefix.trim()===""&&!prefix.slice(1).includes("/"))',
    'if(prefix.startsWith("/")&&beforePrefix.trim()===""&&!prefix.replace(/^\\/+/, "").includes("/"))'
  );
  write(autocompleteFile, ac);
}

const tuiAutocompleteFile = path.join(path.dirname(pkgRoot), "pi-tui", "dist", "autocomplete.js");
if (fs.existsSync(tuiAutocompleteFile)) {
  let ac = read(tuiAutocompleteFile);
  ac = ac.replaceAll(
    'prefix.startsWith("/") && beforePrefix.trim() === "" && !prefix.slice(1).includes("/")',
    'prefix.startsWith("/") && beforePrefix.trim() === "" && !prefix.replace(/^\\/+/, "").includes("/")'
  );
  write(tuiAutocompleteFile, ac);
}

// ---- hide AGSOT implementation extensions from startup listing ---------------
const startupChunk = path.join(dist, "bundle", "chunks", "chunk-F5RK6SS3.js");
if (fs.existsSync(startupChunk)) {
  let sc = read(startupChunk);
  sc = sc.replaceAll(
    "extensions.filter(extension=>!extension.hidden)",
    'extensions.filter(extension=>!extension.hidden&&!extension.path.includes("/extensions/agsot-"))'
  );
  write(startupChunk, sc);
}

// Hide AGSOT implementation extensions from the non-bundled startup list too.
let imExt = read(imFile);
if (!imExt.includes("AGSOT_HIDE_EXTENSIONS")) {
  imExt = imExt.replaceAll(
    ".extensions.filter((extension) => !extension.hidden)",
    '.extensions.filter((extension) => !extension.hidden && !extension.path.includes("/extensions/agsot-")) // AGSOT_HIDE_EXTENSIONS'
  );
  write(imFile, imExt);
}

// ---- CLI help branding ------------------------------------------------------
const argsFile = path.join(dist, "cli", "args.js");
let args = read(argsFile);
args = args.replace(
  "${chalk.bold(APP_NAME)} - AI coding assistant with read, bash, edit, write tools",
  '${chalk.bold("A.G.S.O.T")} - Assault Garden Special Operations Toolkit - agentic offensive security harness'
);
args = args.replace(
  "${chalk.bold(APP_NAME)} - Assault Garden Special Operations Toolkit",
  '${chalk.bold("A.G.S.O.T")} - Assault Garden Special Operations Toolkit - agentic offensive security harness'
);
write(argsFile, args);

// ---- bundled CLI help header -------------------------------------------------
const bundleHelpFile = path.join(dist, "bundle", "chunks", "chunk-F5RK6SS3.js");
if (fs.existsSync(bundleHelpFile)) {
  let bh = read(bundleHelpFile);
  bh = bh.replaceAll(
    '${source_default.bold(APP_NAME)} - AI coding assistant with read, bash, edit, write tools',
    '${source_default.bold("A.G.S.O.T")} - Assault Garden Special Operations Toolkit - agentic offensive security harness'
  );
  write(bundleHelpFile, bh);
}

// ---- AGSOT malformed tool-call guard ---------------------------------------
// Some OpenAI-compatible providers stream tool_calls without an id or name.
// Normalize at the stream boundary so a bad call is recorded as a clean tool
// error instead of poisoning the session, and filter malformed history before
// it can ever be replayed to a provider.
const earendilRoot = path.dirname(pkgRoot);
const piAiRoot = path.join(earendilRoot, "pi-ai", "dist");
const openaiCompletionsFile = path.join(piAiRoot, "api", "openai-completions.js");
const transformMessagesFile = path.join(piAiRoot, "api", "transform-messages.js");

let openaiCompletions = read(openaiCompletionsFile);
if (!openaiCompletions.includes("AGSOT_TOOLCALL_GUARD_V1_OPENAI")) {
  const finishToolCallAnchor = `                    else {
                        Object.assign(block, input.arguments.finish());
                    }
                    stream.push({
                        type: "toolcall_end",
                        contentIndex,
                        toolCall: block,
                        partial: output,
                    });`;
  const finishToolCallReplacement = `                    else {
                        Object.assign(block, input.arguments.finish());
                    }
                    // AGSOT_TOOLCALL_GUARD_V1_OPENAI
                    if (!block.id || typeof block.id !== "string" || !block.id.trim()) {
                        block.id = "call_agsot_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
                    }
                    if (!block.name || typeof block.name !== "string" || !block.name.trim()) {
                        block.name = "invalid_tool_call";
                    }
                    stream.push({
                        type: "toolcall_end",
                        contentIndex,
                        toolCall: block,
                        partial: output,
                    });`;
  openaiCompletions = replaceOnce(openaiCompletions, finishToolCallAnchor, finishToolCallReplacement, "malformed tool call stream guard");
  write(openaiCompletionsFile, openaiCompletions);
}

let transformMessages = read(transformMessagesFile);
if (!transformMessages.includes("AGSOT_TOOLCALL_GUARD_V1_TRANSFORM")) {
  transformMessages = replaceOnce(
    transformMessages,
    `                if (block.type === "toolCall") {
                    const toolCall = block;
                    let normalizedToolCall = toolCall;`,
    `                if (block.type === "toolCall") {
                    // AGSOT_TOOLCALL_GUARD_V1_TRANSFORM: never replay malformed tool calls
                    if (!block.id || typeof block.id !== "string" || !block.id.trim() ||
                        !block.name || typeof block.name !== "string" || !block.name.trim())
                        return [];
                    const toolCall = block;
                    let normalizedToolCall = toolCall;`,
    "malformed tool call history guard"
  );
  transformMessages = replaceOnce(
    transformMessages,
    `        else if (msg.role === "toolResult") {
            existingToolResultIds.add(msg.toolCallId);
            result.push(msg);
        }`,
    `        else if (msg.role === "toolResult") {
            // AGSOT_TOOLCALL_GUARD_V1_TRANSFORM: drop empty or orphan tool results
            if (!msg.toolCallId || typeof msg.toolCallId !== "string" || !pendingToolCalls.some((tc) => tc.id === msg.toolCallId)) {
                continue;
            }
            existingToolResultIds.add(msg.toolCallId);
            result.push(msg);
        }`,
    "orphan tool result history guard"
  );
  write(transformMessagesFile, transformMessages);
}

// ---- AGSOT model billing labels --------------------------------------------
const billingHelper = `function agsotModelBilling(model) {
    if (model && (model.agsotBilling === "free" || model.agsotBilling === "paid"))
        return model.agsotBilling;
    const cost = model && model.cost;
    if (cost && typeof cost === "object" && cost.input !== undefined && cost.output !== undefined) {
        const values = [cost.input, cost.output, cost.cacheRead ?? 0, cost.cacheWrite ?? 0].map(Number);
        if (values.every((value) => Number.isFinite(value) && value >= 0))
            return values.some((value) => value > 0) ? "paid" : "free";
    }
    return "paid";
}`;

const listModelsFile = path.join(dist, "cli", "list-models.js");
let listModelsJs = read(listModelsFile);
if (!listModelsJs.includes("AGSOT_MODEL_BILLING_V1_LIST")) {
  listModelsJs = replaceOnce(
    listModelsJs,
    `/**
 * List available models, optionally filtered by search pattern
 */
export async function listModels(modelRuntime, searchPattern, signal) {
    const models = [...(await modelRuntime.getAvailable(undefined, { signal }))];`,
    `// AGSOT_MODEL_BILLING_V1_LIST
${billingHelper}
/**
 * List available models, optionally filtered by search pattern
 */
export async function listModels(modelRuntime, searchPattern, signal) {
    // Refresh configured catalogs so live provider models are included.
    try {
        await modelRuntime.refresh({ signal });
    }
    catch {
        // Fall back to cached/static models when a catalog cannot refresh.
    }
    const models = [...(await modelRuntime.getAvailable(undefined, { signal }))];`,
    "list models helper"
  );
  listModelsJs = replaceOnce(
    listModelsJs,
    `    if (searchPattern) {
        filteredModels = fuzzyFilter(models, searchPattern, (m) => \`\${m.provider} \${m.id}\`);
    }`,
    `    if (searchPattern) {
        // AGSOT_MODEL_BILLING_FILTER_V1: free/paid filter strictly by billing label
        const billingQuery = searchPattern.trim().toLowerCase();
        if (billingQuery === "free" || billingQuery === "paid") {
            filteredModels = models.filter((m) => agsotModelBilling(m) === billingQuery);
        }
        else {
            filteredModels = fuzzyFilter(models, searchPattern, (m) => \`\${m.provider} \${m.id} \${m.name ?? ""} \${agsotModelBilling(m)}\`);
        }
    }`,
    "list models search text"
  );
  listModelsJs = replaceOnce(
    listModelsJs,
    `    const rows = filteredModels.map((m) => ({
        provider: m.provider,
        model: m.id,
        context: formatTokenCount(m.contextWindow),
        maxOut: formatTokenCount(m.maxTokens),
        thinking: m.reasoning ? "yes" : "no",
        images: m.input.includes("image") ? "yes" : "no",
    }));
    const headers = {
        provider: "provider",
        model: "model",
        context: "context",
        maxOut: "max-out",
        thinking: "thinking",
        images: "images",
    };
    const widths = {
        provider: Math.max(headers.provider.length, ...rows.map((r) => r.provider.length)),
        model: Math.max(headers.model.length, ...rows.map((r) => r.model.length)),
        context: Math.max(headers.context.length, ...rows.map((r) => r.context.length)),
        maxOut: Math.max(headers.maxOut.length, ...rows.map((r) => r.maxOut.length)),
        thinking: Math.max(headers.thinking.length, ...rows.map((r) => r.thinking.length)),
        images: Math.max(headers.images.length, ...rows.map((r) => r.images.length)),
    };
    // Print header
    const headerLine = [
        headers.provider.padEnd(widths.provider),
        headers.model.padEnd(widths.model),
        headers.context.padEnd(widths.context),
        headers.maxOut.padEnd(widths.maxOut),
        headers.thinking.padEnd(widths.thinking),
        headers.images.padEnd(widths.images),
    ].join("  ");
    console.log(headerLine);
    // Print rows
    for (const row of rows) {
        const line = [
            row.provider.padEnd(widths.provider),
            row.model.padEnd(widths.model),
            row.context.padEnd(widths.context),
            row.maxOut.padEnd(widths.maxOut),
            row.thinking.padEnd(widths.thinking),
            row.images.padEnd(widths.images),
        ].join("  ");
        console.log(line);
    }`,
    `    const rows = filteredModels.map((m) => ({
        provider: m.provider,
        model: m.id,
        billing: agsotModelBilling(m).toUpperCase(),
        context: formatTokenCount(m.contextWindow),
        maxOut: formatTokenCount(m.maxTokens),
        thinking: m.reasoning ? "yes" : "no",
        images: m.input.includes("image") ? "yes" : "no",
    }));
    const headers = {
        provider: "provider",
        model: "model",
        billing: "billing",
        context: "context",
        maxOut: "max-out",
        thinking: "thinking",
        images: "images",
    };
    const widths = {
        provider: Math.max(headers.provider.length, ...rows.map((r) => r.provider.length)),
        model: Math.max(headers.model.length, ...rows.map((r) => r.model.length)),
        billing: Math.max(headers.billing.length, ...rows.map((r) => r.billing.length)),
        context: Math.max(headers.context.length, ...rows.map((r) => r.context.length)),
        maxOut: Math.max(headers.maxOut.length, ...rows.map((r) => r.maxOut.length)),
        thinking: Math.max(headers.thinking.length, ...rows.map((r) => r.thinking.length)),
        images: Math.max(headers.images.length, ...rows.map((r) => r.images.length)),
    };
    // Print header
    const headerLine = [
        headers.provider.padEnd(widths.provider),
        headers.model.padEnd(widths.model),
        headers.billing.padEnd(widths.billing),
        headers.context.padEnd(widths.context),
        headers.maxOut.padEnd(widths.maxOut),
        headers.thinking.padEnd(widths.thinking),
        headers.images.padEnd(widths.images),
    ].join("  ");
    console.log(headerLine);
    // Print rows
    for (const row of rows) {
        const line = [
            row.provider.padEnd(widths.provider),
            row.model.padEnd(widths.model),
            row.billing.padEnd(widths.billing),
            row.context.padEnd(widths.context),
            row.maxOut.padEnd(widths.maxOut),
            row.thinking.padEnd(widths.thinking),
            row.images.padEnd(widths.images),
        ].join("  ");
        console.log(line);
    }`,
    "list models billing column"
  );
  write(listModelsFile, listModelsJs);
}
else if (!listModelsJs.includes("AGSOT_MODEL_BILLING_FILTER_V1")) {
  listModelsJs = replaceOnce(
    listModelsJs,
    `    if (searchPattern) {
        filteredModels = fuzzyFilter(models, searchPattern, (m) => \`\${m.provider} \${m.id} \${m.name ?? ""} \${agsotModelBilling(m)}\`);
    }`,
    `    if (searchPattern) {
        // AGSOT_MODEL_BILLING_FILTER_V1: free/paid filter strictly by billing label
        const billingQuery = searchPattern.trim().toLowerCase();
        if (billingQuery === "free" || billingQuery === "paid") {
            filteredModels = models.filter((m) => agsotModelBilling(m) === billingQuery);
        }
        else {
            filteredModels = fuzzyFilter(models, searchPattern, (m) => \`\${m.provider} \${m.id} \${m.name ?? ""} \${agsotModelBilling(m)}\`);
        }
    }`,
    "list models strict billing filter"
  );
  write(listModelsFile, listModelsJs);
}

const selectorOriginalFilter = `    filterModels(query, preferredModel) {
        if (query) {
            const filtered = fuzzyFilter(this.activeModels, query, (item) => {
                const defaultText = this.isDefaultModel(item.model) ? " default" : "";
                return \`\${getModelSelectorSearchText({ id: item.id, provider: item.provider, name: item.model.name })}\${defaultText}\`;
            });`;
const selectorBillingFilter = `    filterModels(query, preferredModel) {
        if (query) {
            // AGSOT_MODEL_BILLING_FILTER_V1: free/paid filter strictly by billing label
            const billingQuery = query.trim().toLowerCase();
            const filtered = billingQuery === "free" || billingQuery === "paid"
                ? this.activeModels.filter((item) => agsotModelBilling(item.model) === billingQuery)
                : fuzzyFilter(this.activeModels, query, (item) => {
                    const defaultText = this.isDefaultModel(item.model) ? " default" : "";
                    return \`\${getModelSelectorSearchText({ id: item.id, provider: item.provider, name: item.model.name })} \${agsotModelBilling(item.model)}\${defaultText}\`;
                });`;
const selectorV1Filter = `    filterModels(query, preferredModel) {
        if (query) {
            const filtered = fuzzyFilter(this.activeModels, query, (item) => {
                const defaultText = this.isDefaultModel(item.model) ? " default" : "";
                return \`\${getModelSelectorSearchText({ id: item.id, provider: item.provider, name: item.model.name })} \${agsotModelBilling(item.model)}\${defaultText}\`;
            });`;

let modelSelectorBilling = read(modelSelectorFile);
if (!modelSelectorBilling.includes("AGSOT_MODEL_BILLING_V1_SELECTOR")) {
  modelSelectorBilling = replaceOnce(
    modelSelectorBilling,
    `const MAX_VISIBLE = 10;`,
    `const MAX_VISIBLE = 10;
// AGSOT_MODEL_BILLING_V1_SELECTOR
${billingHelper}`,
    "model selector helper"
  );
  modelSelectorBilling = replaceOnce(modelSelectorBilling, selectorOriginalFilter, selectorBillingFilter, "model selector billing filter");
  modelSelectorBilling = replaceOnce(
    modelSelectorBilling,
    `            const providerBadge = theme.fg("muted", \`[\${item.provider}]\`);
            const line = \`\${cursor}\${currentMarker}\${modelText}\${nameText} \${providerBadge}\${defaultBadge}\`;`,
    `            const providerBadge = theme.fg("muted", \`[\${item.provider}]\`);
            const billingBadge = agsotModelBilling(item.model) === "free" ? theme.fg("success", "[FREE]") : theme.fg("muted", "[PAID]");
            const line = \`\${cursor}\${currentMarker}\${modelText}\${nameText} \${billingBadge} \${providerBadge}\${defaultBadge}\`;`,
    "model selector billing badge"
  );
  write(modelSelectorFile, modelSelectorBilling);
}
else if (!modelSelectorBilling.includes("AGSOT_MODEL_BILLING_FILTER_V1")) {
  modelSelectorBilling = replaceOnce(modelSelectorBilling, selectorV1Filter, selectorBillingFilter, "model selector strict billing filter");
  write(modelSelectorFile, modelSelectorBilling);
}

// ---- blank API key disconnects provider ------------------------------------
const authStorageFile = path.join(dist, "core", "auth-storage.js");
let authStorageJs = read(authStorageFile);
if (!authStorageJs.includes("AGSOT_EMPTY_KEY_DISCONNECT_V1")) {
  authStorageJs = replaceOnce(
    authStorageJs,
    `    parseStorageData(content) {
        if (!content) {
            return {};
        }
        return JSON.parse(stripBom(content));
    }`,
    `    parseStorageData(content) {
        if (!content) {
            return {};
        }
        const data = JSON.parse(stripBom(content));
        if (!data || typeof data !== "object" || Array.isArray(data)) {
            return data;
        }
        // AGSOT_EMPTY_KEY_DISCONNECT_V1: a blank API key means disconnected, not unresolved.
        return Object.fromEntries(Object.entries(data).filter(([, value]) => !(value?.type === "api_key" && typeof value.key === "string" && value.key.trim() === "")));
    }`,
    "auth storage blank key filter"
  );
  authStorageJs = replaceOnce(
    authStorageJs,
    `            const value = credential;
            if (value.type === "api_key") {`,
    `            const value = credential;
            // AGSOT_EMPTY_KEY_DISCONNECT_V1: ignore stored blank API keys.
            if (value.type === "api_key" && typeof value.key === "string" && value.key.trim() === "") {
                delete parsed[providerId];
                continue;
            }
            if (value.type === "api_key") {`,
    "read-only auth storage blank key filter"
  );
  authStorageJs = replaceOnce(
    authStorageJs,
    `        const data = JSON.parse(stripBom(readFileSync(normalizePath(authPath), "utf-8")));
        return data[providerId];`,
    `        const data = JSON.parse(stripBom(readFileSync(normalizePath(authPath), "utf-8")));
        const credential = data[providerId];
        // AGSOT_EMPTY_KEY_DISCONNECT_V1: a blank API key means disconnected.
        if (credential?.type === "api_key" && typeof credential.key === "string" && credential.key.trim() === "") {
            return undefined;
        }
        return credential;`,
    "read stored blank key filter"
  );
  write(authStorageFile, authStorageJs);
}

const disconnectHelper = `    async agsotDisconnectProvider(providerId, providerName) {
        // AGSOT_EMPTY_KEY_DISCONNECT_V1: blank key input removes stored credentials.
        try {
            await this.session.modelRuntime.logout(providerId, { signal: AbortSignal.timeout(15_000) });
            this.updateAvailableProviderCount();
            this.footer.invalidate();
            const authStatus = this.session.modelRuntime.getProviderAuthStatus(providerId);
            if (authStatus?.configured) {
                this.showStatus(\`Removed stored API key for \${providerName}. Still configured via \${authStatus.source ?? "other configuration"}.\`);
            }
            else {
                this.showStatus(\`\${providerName} is not configured.\`);
            }
        }
        catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            this.showError(\`Failed to disconnect \${providerName}: \${errorMsg}\`);
        }
        finally {
            this.ui.requestRender();
        }
    }
`;

let interactiveModeJs = read(imFile);
if (!interactiveModeJs.includes("AGSOT_EMPTY_KEY_DISCONNECT_V1")) {
  interactiveModeJs = replaceOnce(
    interactiveModeJs,
    `    async showApiKeyLoginDialog(providerId, providerName, onBack) {`,
    `${disconnectHelper}    async showApiKeyLoginDialog(providerId, providerName, onBack) {`,
    "empty key disconnect helper"
  );
  interactiveModeJs = replaceOnce(
    interactiveModeJs,
    `            else if (errorMsg === "Login cancelled") {
                onBack?.();
            }
            else {
                this.showError(\`Failed to save API key for \${providerName}: \${errorMsg}\`);
            }`,
    `            else if (errorMsg === "Login cancelled") {
                onBack?.();
            }
            else if (errorMsg === "AGSOT_EMPTY_API_KEY") {
                // AGSOT_EMPTY_KEY_DISCONNECT_V1: blank input disconnects instead of erroring.
                await this.agsotDisconnectProvider(providerId, providerName);
            }
            else {
                this.showError(\`Failed to save API key for \${providerName}: \${errorMsg}\`);
            }`,
    "empty key disconnect dialog handling"
  );
  interactiveModeJs = replaceOnce(
    interactiveModeJs,
    `            await this.session.modelRuntime.login(providerId, method, {
                signal: dialog.signal,
                prompt: (prompt) => this.showAuthPrompt(dialog, prompt, providerId),
                notify: (event) => this.notifyAuthDialog(dialog, event),
            }, { getDeviceId: () => this.settingsManager.getOrCreateDeviceId() });`,
    `            await this.session.modelRuntime.login(providerId, method, {
                signal: dialog.signal,
                prompt: async (prompt) => {
                    const response = await this.showAuthPrompt(dialog, prompt, providerId);
                    // AGSOT_EMPTY_KEY_DISCONNECT_V1: blank key input disconnects instead of saving an empty key.
                    if (method === "api_key" && prompt?.type === "secret" && typeof response === "string" && response.trim() === "") {
                        throw new Error("AGSOT_EMPTY_API_KEY");
                    }
                    return response;
                },
                notify: (event) => this.notifyAuthDialog(dialog, event),
            }, { getDeviceId: () => this.settingsManager.getOrCreateDeviceId() });`,
    "empty key disconnect login guard"
  );
  interactiveModeJs = replaceOnce(
    interactiveModeJs,
    `            if (!apiKey) {
                this.showError("API key cannot be empty.");
                onBack?.();
                return;
            }`,
    `            if (!apiKey) {
                // AGSOT_EMPTY_KEY_DISCONNECT_V1: blank key removes the provider credential.
                await this.agsotDisconnectProvider(id, id);
                onBack?.();
                return;
            }`,
    "custom endpoint blank key disconnect"
  );
  write(imFile, interactiveModeJs);
}

// ---- MCP lazy startup ------------------------------------------------------
const mcpFile = path.join(dist, "extensions", "mcp", "index.js");
if (fs.existsSync(mcpFile)) {
  let mcpIndexJs = read(mcpFile);
  if (!mcpIndexJs.includes("AGSOT_LAZY_MCP_V1")) {
    mcpIndexJs = replaceOnce(
      mcpIndexJs,
      `            const runtime = new Promise((resolve) => setImmediate(resolve)).then(() => loadMcpRuntime());
            pending = Promise.all(enabled.map((server) => startConnection(server, runtime)))`,
      `            const runtime = new Promise((resolve) => setImmediate(resolve)).then(() => loadMcpRuntime());
            // AGSOT_LAZY_MCP_V1: eager direct-tool servers only; codemode servers start on demand.
            const eager = enabled.filter((server) => hasDirectTools(server.entry));
            pending = Promise.all(eager.map((server) => startConnection(server, runtime)))`,
      "lazy MCP session startup"
    );
    mcpIndexJs = replaceOnce(
      mcpIndexJs,
      `            const readyServers = servers.filter((server) => isEnabled(server) && server.ready);
            if (readyServers.length === 0)
                return;
            let waiting = [];
            const reach = tool.reachesTools?.(event.input);
            if (reach !== undefined) {
                waiting = readyServers.filter((server) => reachesServer(reach, server.entry.name));
            }
            else if (RESOURCE_TOOL_NAMES.has(tool.name)) {
                waiting = readyServers;
            }
            else {
                const owner = toolOwners.get(event.toolName)?.split("\\0", 1)[0];
                waiting = readyServers.filter((server) => server.entry.name === owner);
            }
            await waitForServers(waiting, ctx.signal);`,
      `            // AGSOT_LAZY_MCP_V1: start only the servers this tool may reach.
            const reach = tool.reachesTools?.(event.input);
            const enabledServers = servers.filter((server) => isEnabled(server));
            const targets = enabledServers.filter((server) => {
                if (reach !== undefined)
                    return reachesServer(reach, server.entry.name);
                if (RESOURCE_TOOL_NAMES.has(tool.name))
                    return true;
                const owner = toolOwners.get(event.toolName)?.split("\\0", 1)[0];
                return server.entry.name === owner;
            });
            for (const server of targets) {
                if (!server.ready)
                    startConnection(server);
            }
            const waiting = targets.filter((server) => server.ready);
            if (waiting.length === 0)
                return;
            await waitForServers(waiting, ctx.signal);`,
      "lazy MCP tool_call startup"
    );
    write(mcpFile, mcpIndexJs);
  }
}

// ---- marker ----------------------------------------------------------------
write(path.join(home, "runtime", ".agsot-patch"), `agsot-runtime-patch=1.8.0\nagsot-toolcall-guard=1\nagsot-model-billing=1\nagsot-empty-key-disconnect=1\nagsot-lazy-mcp=1\npatched=${new Date().toISOString()}\n`);
console.log("AGSOT runtime patched: rebrand + 12 commands + /clear + /Stop + /connect + tool-call recovery + FREE/PAID model billing + blank key disconnect + lazy MCP startup");
