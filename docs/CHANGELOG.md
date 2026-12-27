# Changelog

All notable changes to A.G.S.O.T are documented here.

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
