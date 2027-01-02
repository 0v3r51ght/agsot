## [1.3.6] - 2027-01-02 — Stutter Fix, Isolated Platoons, and Lazy MCP

### Fixed

- Platoon children no longer load the commander `AGENTS.md` or keep the
  `subagent`/`agsot_platoons` tools: each child gets a minimal
  `# A.G.S.O.T Platoon Operator` prompt in its temporary agent directory and
  is launched with `--exclude-tools subagent,agsot_platoons`. This stops
  recursive platoon spawning.
- A module-level semaphore now caps active platoon child processes at two
  across all subagent tool calls, not just within one parallel dispatch.
- Main-session MCP startup is lazy: the runtime patch (`AGSOT_LAZY_MCP_V1`,
  marker `agsot-lazy-mcp=1`) starts only direct-tool servers (memory and
  sequential-thinking) at session start and starts codemode servers on demand
  when `codemode`, `tool_search`, resources, or a direct MCP tool needs them.
  This removes the ten-server startup storm on the desktop host.
- Subagent TUI updates are throttled to 500 ms and skipped unless the platoon
  status or tool-call count changed; running views stay compact and full final
  reports still render once complete.

### Tests

- Runtime tests assert isolated child tools (no `subagent`/`agsot_platoons`),
  platoon-operator `AGENTS.md`, and capability guidance.
- Smoke tests verify child isolation, global concurrency, the 500 ms
  change-only emitter, and lazy MCP runtime patch markers.

## [1.3.5] - 2027-01-01 — SSH Stability, Semantic Routing, and Auto-Compaction

### Fixed

- SSH and terminal freezes during full six-platoon dispatches. Every child
  session used to start all 10 MCP servers; with four concurrent children that
  could mean 40 MCP/Chromium/Python/HexStrike processes. Each child now runs in
  a temporary agent directory via `--agent-dir` with a role-scoped MCP profile
  (custom servers kept), and concurrency is capped at two (`MAX_CONCURRENCY = 2`).
- Subagent TUI updates flooded SSH by re-rendering full Markdown on every
  message event. Updates are now throttled to 250ms. While any platoon is
  pending or running, the view renders compact one-line-per-platoon progress
  (status plus tool-call count); once all complete, each full final report is
  rendered in the collapsed view, with task/tool detail behind `Ctrl+O`.
- Operation routing now uses async model-assisted triage through
  `ctx.modelRegistry.complete` (4s timeout), with the deterministic keyword
  classifier as fallback. `AGSOT_PLATOON_TRIAGE=rules` forces rules-only mode.
- Chats now auto-compact at practical thresholds. `compaction.modelOverrides`
  sets reserves for all 16 configured models (Agnes 131072, Refuseless 262144)
  with `keepRecentTokens` 30000 and a global reserve of 32768, so compaction
  triggers around 75% instead of never. A new `agsot-compaction.ts` extension
  triggers `ctx.compact()` at 85% usage as a fallback for dynamic models, and
  `agsot update` merges the managed compaction settings into existing
  `agent/settings.json` while preserving other user settings.

### Changed

- `AGENTS.md`, platoon registry, tool descriptions, README, architecture, and
  testing docs cover the model triage, role-scoped MCP profiles, SSH-friendly
  rendering, and auto-compaction behavior.

### Tests

- `runtime-platoons.test.mjs` now tests model triage parsing/timeouts/fallback,
  a mock-provider triage request, MCP profile filtering, compaction thresholds,
  the all-six platoon flow, child `--agent-dir` tool inheritance, and gate
  bypass. Smoke and runtime suites updated for v1.3.5.

## [1.3.4] - 2027-01-01 — Reliable Platoon Routing and Full Capability Use

### Fixed

- Operation detection no longer misses real prompts: concrete targets
  (domains, URLs, IPs), stealth/targeting/funding language, typo variants,
  and operational follow-ups now activate the gate.
- Operational turns require **all six platoons** (`tactical-planner`, `scout`,
  `specops`, `blackops`, `oversight`, `citadel`) to succeed before main-session
  `bash`, `powershell`, `edit`, `write`, `codemode`, BlackOps, and MCP tools
  unlock. Blocked-tool messages list the missing platoons.
- Platoon child sessions inherit the full tool, skill, MCP, and plugin set:
  removed the restrictive `tools:` frontmatter allowlists that hid
  `codemode`, `tool_search`, extension tools, and MCP servers. The BlackOps
  prompt's `agsot_blackops` tool is now actually available to BlackOps.
- Collapsed platoon results now show every platoon's complete final report
  instead of a three-line/last-five preview. Task and tool-call detail remains
  behind `Ctrl+O`.
- Each spawned platoon receives shared capability guidance telling it to read
  relevant `SKILL.md` files, use extension tools and MCP/plugins via
  `tool_search`/`codemode`, and return a full evidence-backed report.

### Changed

- `AGENTS.md`, the platoon registry, `subagent` description, README,
  architecture, and testing docs describe all-six dispatch, full capability
  inheritance, and full output visibility.

### Tests

- `runtime-platoons.test.mjs` now covers real operational prompts and
  follow-ups, partial-dispatch blocking with missing-platoon reasons, full
  six-platoon parallel flow with all reports returned, inherited child tools
  and guidance, and child gate bypass.
- Smoke suite updated with all-six, no-allowlist, capability guidance, and
  full-output checks.

## [1.3.3] - 2026-12-29 — Operation-Scoped Platoon Gate

### Fixed

- Platoons are no longer forced on ordinary conversation, explanations, or
  non-security coding. The runtime gate now classifies each user prompt as
  operational or non-operational; non-operational turns are ungated and get a
  `PLATOON GATE INACTIVE` reminder so platoons stay optional.
- Operational prompts (recon, pentest, exploitation, OSINT, security
  assessment, incident response, crypto/Web3 targeting, typo variants, tool
  names, and continuations such as "continue the work from last session") keep
  the enforced registry -> platoon dispatch -> operational tools workflow.
- Follow-up turns inherit the previous operational state unless the user
  clearly switches to a non-operational question or task.

### Changed

- Clarified terminology everywhere: the six **platoons** are the routing units;
  the `subagent` tool is only the isolated-session runner for a platoon agent,
  now labelled **Platoon dispatch** in the UI. AGENTS.md, registry output,
  tool descriptions, README, architecture, and testing docs updated.
- README and docs describe the conditional gate instead of mandatory routing
  on every turn.

### Tests

- `tests/runtime-platoons.test.mjs` now checks the prompt classifier table,
  inactive gate on non-operational prompts (ungated shell runs), active gate
  and operational continuation blocking, and the full platoon flow.

## [1.3.2] - 2026-12-29 — Enforced Platoon Routing

### Fixed

- Models no longer skip or ignore the six platoons and jump straight to shell.
  A new runtime platoon gate resets on every user turn, blocks `subagent`
  until `agsot_platoons` is called, and blocks `bash`, `powershell`, `edit`,
  `write`, `codemode`, `agsot_blackops`, and MCP tools until a platoon
  subagent dispatch succeeds.
- Spawned platoon subagents bypass the commander gate via an internal env
  marker so they can execute their assigned tools without recursive routing.

### Changed

- `AGENTS.md`, the `agsot_platoons` registry, and `subagent` descriptions now
  state the mandatory registry-first, dispatch-before-operations workflow.
- README, architecture, and testing docs document the runtime gate and eight
  bundled extensions.

### Tests

- New end-to-end `tests/runtime-platoons.test.mjs` verifies direct shell and
  pre-registry subagent blocking, shell remaining blocked until dispatch,
  unlocked shell after a platoon succeeds, and child platoon execution.

## [1.3.1] - 2026-12-29

### Fixed

- Reverse-shell hosts are validated as hostnames/IP literals without shell
  metacharacters, and the `sh` payload uses a netcat FIFO instead of the
  non-POSIX `/dev/tcp` extension.
- URL-encoded payloads preserve apostrophes, and base64url runners restore
  required padding before decoding. PowerShell now rejects base64url and URL
  encodings explicitly because `-EncodedCommand` requires standard base64.
- Classic ASP webshells execute commands through `WScript.Shell` and return
  stdout instead of evaluating the request as a VBScript expression.
- Exfil chunk sizes must be integers from 1 to 4096.
- Bech32 witness versions above 16 are rejected. Compressed WIF keys starting
  with `K` or `L` are accepted only when the decoded compression flag and
  checksum are valid.

### Tests

- Expanded `tests/blackops.test.mjs` to execute generated raw/base64/
  base64url/url runners, exercise quoting and invalid inputs, verify classic
  ASP output handling, and independently validate a compressed WIF fixture.

## [1.3.0] - 2026-12-29 — Arbitrary Input (Arbitrary Operations)

### Added

- New `agsot_blackops` tool for arbitrary offensive operations:
  - `reverse_shell`: bash, sh, nc, ncat, socat, python3, perl, php, ruby,
    powershell, and node payloads with listener hints and raw/base64/
    base64url/url encoding (PowerShell uses UTF-16LE `-EncodedCommand`).
  - `webshell`: PHP, JSP, ASP, and ASPX one-liners with a custom command
    parameter.
  - `exfil_encode`: base64, base64url, hex, gzip-base64, xor-base64, and URL
    encoding with chunking and decode hints.
  - `wallet_scan`: validate BTC Base58Check/bech32, ETH, Solana, WIF, and
    xprv/xpub material found in arbitrary input.
  - `credential_scan`: extract API keys, tokens, JWTs, private-key blocks,
    URL credentials, secret assignments, and emails from loot.
- New `arbitrary-operations` BlackOps skill (36 skills total) and expanded
  BlackOps agent instructions. AGSOT branding, harness, and existing
  extensions are unchanged.
- Offline regression test `tests/blackops.test.mjs` covering all shell types,
  encodings, webshells, exfil round-trips, wallet validation, and credential
  extraction.

## [1.2.1] - 2026-12-27

### Fixed

- Submitting an empty or whitespace-only API key now disconnects the provider
  instead of saving an empty credential that showed as "stored key did not
  resolve". The stored key is removed and the status says the provider is not
  configured.
- Existing empty API key entries in `auth.json` are ignored, so those providers
  immediately show as not configured instead of unresolved. Valid keys for
  other providers are left untouched.
- The custom endpoint flow treats a blank API key the same way: it removes the
  stored credential and reports the provider as not configured.

### Added

- Regression test `tests/runtime-auth.test.mjs` covering blank-key cleanup,
  disconnect status, stored credential deletion, and preservation of other
  provider keys.

## [1.2.0] - 2026-12-27

### Fixed

- `agsot --list-models` now refreshes configured model catalogs before printing
  (including live `/v1/models` discovery for custom providers), so the full
  provider lineup appears instead of only static fallback entries.
- Custom provider price metadata (`pricing.input_per_m`, `output_per_m`, and
  cache prices) is parsed into model costs. Unpriced models no longer appear
  as zero-cost by accident.

### Added

- Every listed model shows a clear `FREE` or `PAID` billing label in both
  `/model` and `agsot --list-models`. Models whose pricing is unknown are
  labelled `PAID` rather than assumed free.
- Billing labels are searchable: `agsot --list-models free` and
  `agsot --list-models paid` filter by billing; typing `free` or `paid` in
  `/model` does the same. OpenCode Go's free contributor models (for example
  `beam-contributor` and `iceman-contributor-free`) are labelled `FREE`.
- End-to-end regression test `tests/runtime-models.test.mjs` covering live
  catalog refresh, pricing parsing, FREE/PAID labels, and billing search
  filters with a local mock provider.

## [1.1.0] - 2026-12-27

### Fixed

- Sessions no longer die permanently when an OpenAI-compatible provider streams
  a tool call with an empty/missing id or tool name. The runtime now assigns a
  unique id and turns nameless calls into a visible `invalid_tool_call` tool
  error, so the model can recover on the next turn.
- Session replay filters malformed tool calls and orphan tool results before
  sending history to a provider, so previously poisoned sessions can resume.
- `agsot update` no longer copies source files over an old `~/.agsot/src`
  checkout; the installer atomically replaces the managed source tree and
  leaves no stale `.git` directory behind.
- `agsot doctor` now verifies the runtime guard markers, validates
  `models.json`, reapplies the runtime patch on every repair, and restores a
  last-good checkpoint if issues remain.
- HexStrike logs rotate at 10 MB (one previous log kept), preventing
  unbounded growth of `state/hexstrike.log`.

### Added

- `scripts/repair-sessions.mjs` and `agsot repair [--check]`: clean malformed
  tool calls and orphan tool results from historical JSONL sessions, re-parent
  surviving entries, and keep a `.pre-repair.bak` backup. Installer updates and
  `agsot doctor` run the repair automatically.
- End-to-end regression suite `tests/runtime-guard.test.mjs` with a mock
  OpenAI-compatible server covering malformed tool calls, valid tool calls,
  poisoned-session resume, and the repair CLI.
- README and documentation for session recovery and the new repair command.

## [1.0.0] - 2026-12-24

### Added

- A.G.S.O.T terminal harness with branded header, title, theme, and plain-language footer.
- Session titles derived from the first user prompt; `/resume`, `/remove`, and the footer show operation names instead of UUIDs.
- Dynamic `/v1/models` discovery for custom providers; `/model` exposes every chat model from a configured key, with per-model thinking levels.
- Six platoons: Tactical, Scout, SpecOps, BlackOps, Oversight, Citadel.
- 35 skills, 6 specialist agents, and the `agsot_platoons` registry tool.
- `subagent` tool with single, parallel, and chain modes.
- `agsot_evidence` and `agsot_crypto` tools.
- Ten pre-configured MCP servers: memory, sequential-thinking, filesystem,
  sqlite, playwright, context7, fetch, time, duckduckgo-search, and HexStrike AI
  (150+ tools, bound to 127.0.0.1:8888).
- Pre-installed recon pack: nmap, masscan, sqlmap, gobuster, dirb.
- Exact twelve-command interface: `/new`, `/clear`, `/resume`, `/remove`,
  `/compact`, `/Stop`, `/thinking`, `/model`, `/connect`, `/mcp`, `/purge`,
  `/update`.
- CLI commands: `agsot`, `status`, `restart`, `doctor`, `kill`, `uninstall`,
  `update`.
- Custom provider catalog entries with live model discovery.
- `/connect` → **Add a custom endpoint** for any OpenAI-compatible API: saves the base URL, masked API key, and discovered text models to `models.json` and `auth.json` (mode `600`), then exposes them in `/model` immediately.
- One-line and manual installers, last-good checkpoints, and doctor restore.
- Evidence-first operating posture with Oversight and Citadel review.

### Security

- Unknown slash commands are blocked before model dispatch.
- `/Stop` aborts turns, bash commands, compaction, retries, and tracked children.
- Credentials, sessions, and evidence are excluded from checkpoints.
- Checkpoints are mode `600`.
