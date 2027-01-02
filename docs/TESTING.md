# Testing

A.G.S.O.T is tested in a real terminal on a Debian 13 x86_64 host. Every claim
below was observed, not inferred.

## Automated checks

```bash
bash -n install.sh
bash -n bin/agsot bin/agsot-doctor bin/agsot-status bin/agsot-kill bin/agsot-restart bin/agsot-uninstall bin/agsot-update bin/agsot-repair
node --check scripts/patch-runtime.mjs
node --check scripts/repair-sessions.mjs
node --check tests/runtime-models.test.mjs
node --check tests/runtime-auth.test.mjs
bash tests/smoke.sh
node tests/blackops.test.mjs
node tests/runtime-platoons.test.mjs
node tests/runtime-guard.test.mjs
node tests/runtime-models.test.mjs
node tests/runtime-auth.test.mjs
agsot --list-models
agsot --list-models free
agsot --help
agsot --version
agsot status
agsot doctor
```

`tests/blackops.test.mjs` is an offline regression check for the BlackOps
helpers. It executes generated raw/base64/base64url/url runners with harmless
quoted commands, checks POSIX shell syntax, exercises webshell and exfil
variants, rejects invalid witness versions, and verifies compressed WIF keys
against an independently generated checksum-valid fixture.

`tests/runtime-platoons.test.mjs` is an end-to-end check against the installed
runtime. It imports `isOperationalPrompt` and checks the prompt-classifier
table (including real operational prompts and follow-ups), then starts a
local mock OpenAI-compatible server and verifies:

- ordinary questions, explanations, and coding prompts are classified
  non-operational; a non-operational `bash` call runs without reading the
  registry and receives the inactive-gate reminder;
- operational prompts (including operation continuations) get the active-gate
  reminder, block direct `bash` with a platoon-gate message, and never execute
  it;
- `subagent` is blocked until `agsot_platoons` has been called, with no child
  session spawned;
- `bash` remains blocked after reading the registry and after only one platoon
  dispatch, with the missing platoons listed in the blocked reason;
- dispatching all six platoons (one single, then five in parallel) returns all
  six complete reports and unlocks main-session `bash`;
- every child platoon executes its own `bash` through the internal-process
  bypass, inherits `bash`, `codemode`, `tool_search`, and extension tools,
  does not receive `subagent` or `agsot_platoons` (excluded via
  `--exclude-tools`), gets a platoon-specific `AGSOT Platoon Operator`
  `AGENTS.md` instead of the commander prompt, and receives the capability
  guidance prompt;
- the smoke suite checks the runtime lazy MCP patch markers
  (`AGSOT_LAZY_MCP_V1`, `agsot-lazy-mcp=1`) and child-isolation assertions;
- model-assisted triage parsing, timeout fallback, and a mock YES/NO triage request;
- MCP profile builder filtering, custom-server retention, and compaction threshold helpers.

It prints `SKIP` when no installed runtime is found.

`tests/runtime-guard.test.mjs` is an end-to-end check against the installed
runtime. It starts a local mock OpenAI-compatible server and verifies:

- a streamed tool call with empty id/name becomes a clean
  `invalid_tool_call` tool result instead of breaking the session;
- valid tool calls and their outputs still pass through unchanged;
- an already-poisoned session JSONL resumes without replaying malformed tool
  calls;
- `repair-sessions.mjs` removes broken entries, re-parents surviving entries,
  writes a backup, and passes `--check` afterwards.

It prints `SKIP` when no installed runtime is found.

`tests/runtime-models.test.mjs` is an end-to-end check against the installed
runtime. It starts a local mock provider whose `/v1/models` returns free,
paid, unpriced, and image entries, then verifies:

- `--list-models` refreshes the live catalog and includes static fallback models;
- zero-cost models show `FREE`, priced models show `PAID`, and unpriced models
  show `PAID`;
- image models stay out of the chat list;
- `--list-models free` and `--list-models paid` filter by billing label.

It prints `SKIP` when no installed runtime is found.

`tests/runtime-auth.test.mjs` verifies the blank-API-key disconnect behavior
against the installed runtime:

- a stored blank key is ignored, so the provider reports `not configured`
  rather than an unresolved stored credential;
- submitting a blank or whitespace-only key is rejected before saving, removes
  the stored credential, and reports the provider as not configured;
- other providers' valid stored keys are preserved.

It prints `SKIP` when no installed runtime is found.

## Interactive checks

| Area | Test | Expected |
|---|---|---|
| Startup | launch `agsot` in a 120x44 terminal | banner, 9 extensions, 36 skills, configured default model |
| `/new` | run `/new` | new session message, context reset |
| `/clear` | run `/clear` | visible transcript clears, session remains |
| `/resume` | run `/resume` | previous sessions listed, selection resumes |
| `/remove` | run `/remove`, select, confirm | session count decreases |
| `/purge` | run `/purge`, confirm | all sessions deleted, fresh session |
| `/compact` | run `/compact` on a small session | clear "nothing to compact" error |
| `/Stop` | run `!sleep 30`, then `/Stop` | command cancelled, "all operations stopped" |
| `/thinking` | select medium | footer shows thinking medium |
| `/thinking none` | run command | thinking off |
| `/model` | open selector | configured default and all live provider models listed, each with `[FREE]` or `[PAID]`; search `free` / `paid` filters |
| `/connect` | search for a provider | provider listed as not configured |
| `/connect` (custom) | **Add a custom endpoint**, enter ID, URL, key, blank model ID | models discovered, saved, listed in `/model` with `FREE`/`PAID` labels |
| `/model` (custom) | select custom model and prompt | response comes from the custom endpoint |
| `/mcp` | open manager | 10 servers connected |
| `/update` | run after release | source/runtime updated, config preserved |

## Tool checks

- `agsot_platoons`: model called it and returned `scout` for the 2nd Platoon — Scout Unit.
- `subagent`: single, parallel, and chain modes; child failure preserves stderr.
- Platoon gate: operational direct `bash` and pre-registry `subagent` blocked; non-operational `bash` ran ungated; registry call plus `scout` dispatch unlocked main-session `bash`; child `scout` executed its own `bash`. The `subagent` tool is labelled **Platoon dispatch**; the six platoons remain the routing units.
- `agsot_evidence`: created engagement directory, findings, timeline, hosts, and hashes.
- `agsot_crypto`: hash, encode, and decode helpers.
- HexStrike: `/mcp` shows 150 tools; model called `mcp__hexstrike__server_health` and confirmed nmap, nuclei, sqlmap, hydra, nikto, and masscan available. Health reported 34/127 tools installed and all 8 essential tools available.
- Footer: `Context: X% of 524k`, `Spent: $0.000`, `Tokens: N in / M out`.

## Provider checks

Only explicitly authorized keys are used. The documented smoke test is:

```bash
agsot --model <provider>/<model-id> -p "Reply with exactly: AGSOT-OK"
```

Verified result: `AGSOT-OK`.

A medium-thinking test returned `THINKING-OK` with the footer
`2.5% of 524k`, `Spent: $0.000`, `167 in / 203 out`, `13k cached`.

## Fresh-install check

Run the installer with an isolated home and bin directory:

```bash
HOME=/tmp/agsot-test-home AGSOT_HOME=/tmp/agsot-test-home/.agsot AGSOT_BIN_DIR=/tmp/agsot-test-home/bin ./install.sh --no-mcp
```

Then:

```bash
/tmp/agsot-test-home/bin/agsot --help
/tmp/agsot-test-home/bin/agsot status
/tmp/agsot-test-home/bin/agsot doctor
```

## Known expected messages

- `/compact` on an empty session: `Nothing to compact (session too small)`.
- `/mcp` when a package is missing: server marked failed; `agsot doctor`
  reinstalls MCP packages.

## BlackOps helper tests

Run the offline BlackOps generator/analyzer checks:

```bash
node tests/blackops.test.mjs
```

Covers reverse shells for all supported shell types, payload encodings,
webshells, exfil encoding/chunking, wallet validation, and credential loot
extraction. No network access is used.
