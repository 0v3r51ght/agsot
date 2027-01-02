<div align="center">

# A.G.S.O.T

### Assault Garden Special Operations Toolkit

**An agentic offensive-security harness. Plan, recon, exploit, verify, and defend from one terminal.**

Made by **0v3r51ght**

[![Version](https://img.shields.io/badge/version-1.3.6-4ade80?style=flat-square)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-CC%20BY%204.0-60a5fa?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20macOS-111827?style=flat-square)](#requirements)

</div>

---

> **Authorized use only.** A.G.S.O.T is built for penetration testing, red teaming, security research, CTFs, and systems you own or have written permission to test. You are responsible for every command you run. The authors accept no liability for misuse.

A.G.S.O.T is not a demonstration, a mock-up, or a report generator. It is a working terminal harness that runs real tools, keeps evidence, dispatches specialist agents, and checks its own work before it reports a finding.

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Install](#install)
- [First run](#first-run)
- [Providers](#providers)
- [Commands](#commands)
- [CLI commands](#cli-commands)
- [The six platoons](#the-six-platoons)
- [Tools and skills](#tools-and-skills)
- [MCP servers](#mcp-servers)
- [Evidence discipline](#evidence-discipline)
- [Architecture](#architecture)
- [Updating](#updating)
- [Troubleshooting](#troubleshooting)
- [Uninstall](#uninstall)
- [Repository layout](#repository-layout)
- [Credits](#credits)
- [License](#license)

## What it does

- **Plan an engagement** with scope, rules of engagement, success criteria, and a verifiable attack path.
- **Map a target** with passive and active recon, OSINT, enumeration, and network/system mapping.
- **Validate findings** before acting on them, with the least invasive proof that settles the question.
- **Execute offensive work**: exploitation, privilege escalation, lateral movement, C2, payloads, credential access, exfiltration, binary exploitation, reverse engineering, and crypto attacks.
- **Go arbitrary**: the `agsot_blackops` tool generates reverse shells and webshells on demand, encodes exfil data into chunks, scans arbitrary text for valid BTC/ETH/Solana/WIF/xprv wallet material, and extracts credentials and secrets from loot.
- **Audit every claim** against real command output, files, hashes, and timestamps.
- **Protect the operator** with OPSEC review, secure communications, cleanup, and defensive monitoring.
- **Keep the operation moving** with isolated platoon agents via the `subagent` runner, persistent memory, browser automation, documentation lookup, web search, a structured evidence store, role-scoped MCP profiles, lazy MCP startup, and change-only live progress that always ends with full reports.
- **Bring the arsenal**: HexStrike AI with 150+ tools, plus a pre-installed recon pack (`nmap`, `masscan`, `sqlmap`, `gobuster`, `dirb`) that works out of the box.
- **Route operations, skip the ceremony**: the default profile has full tool access, shell execution, platoon agents, MCP servers, and no approval prompts between you and the work. A runtime gate enforces platoon routing on operational turns using model-assisted triage with deterministic fallback, and stays out of the way on ordinary ones.
- **Keep long chats running**: auto-compaction uses tuned per-model thresholds (around 75% of the declared context window) plus an 85% `agent_end` safety net, and `agsot update` merges managed compaction settings without clobbering your other settings.
- **Keep operations readable**: sessions name themselves from your first prompt, so `/resume` and `/remove` show real operation titles instead of UUID filenames.
- **See every model**: connected providers are queried live through `/v1/models`, and every chat model from every configured provider is listed in `/model` and `agsot --list-models` with a clear `FREE` or `PAID` label. Type `free` or `paid` in `/model` to filter.
- **Survive malformed tool calls**: if a provider streams a tool call with a missing id or name, A.G.S.O.T normalizes it into a clean tool error instead of poisoning the session. Existing broken sessions are repaired on update and can be fixed manually with `agsot repair`.

Platoons are how A.G.S.O.T organizes agents, skills, tools, and MCP servers. The model is the commander: when the user prompts an operation, it calls the `agsot_platoons` registry and dispatches all six platoons via the `subagent` runner. Each child runs as an isolated platoon operator with its own minimal prompt, full core tools/skills/extensions/plugins, and a role-scoped MCP profile; a global semaphore caps active children at two, and the main session starts only its direct MCP servers eagerly (other servers start on demand). Operational tools unlock only after all six succeed. Ordinary questions and non-security work do not require a platoon.

## Screenshots

<p align="center">
  <img src="docs/screenshots/startup.png" alt="A.G.S.O.T startup screen" width="920">
  <br>
  <sub><b>Startup</b> - skills, agents, tools, and the plain-language footer.</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/mcp.png" alt="A.G.S.O.T MCP control panel" width="440">
      <br>
      <sub><b>MCP control</b> - ten servers, including HexStrike.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/thinking.png" alt="A.G.S.O.T reasoning control" width="440">
      <br>
      <sub><b>Reasoning control</b> - pick the effort that fits the task.</sub>
    </td>
  </tr>
</table>

The footer uses plain language: **Context**, **Spent**, and **Tokens**. No cryptic token glyphs.

## Install

### One-line install (Linux and macOS)

```bash
curl -fsSL https://raw.githubusercontent.com/0v3r51ght/agsot/main/install.sh | bash
```

The installer:

1. Finds a supported Node.js 20+ runtime, or downloads a private Node.js into `~/.agsot/node`.
2. Installs A.G.S.O.T into `~/.agsot`.
3. Installs and patches the runtime.
4. Installs the pre-configured MCP servers and bootstraps `uv` when needed.
5. Seeds agents, skills, themes, commands, models, and settings.
6. Links the `agsot` launcher into `~/.local/bin`.

If `~/.local/bin` is not on your `PATH`:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

### Manual install

```bash
git clone https://github.com/0v3r51ght/agsot.git
cd agsot
./install.sh
```

Install somewhere else:

```bash
AGSOT_HOME="$HOME/tools/agsot" AGSOT_BIN_DIR="$HOME/bin" ./install.sh
```

Skip MCP package installation:

```bash
./install.sh --no-mcp
```

Skip HexStrike or the recon tool pack:

```bash
./install.sh --no-hexstrike
./install.sh --no-tools
```

The installer sets up HexStrike in an isolated Python 3.12 environment, binds it to `127.0.0.1:8888`, and starts it on demand. The recon tool pack adds `nmap`, `masscan`, `sqlmap`, `gobuster`, and `dirb` under `~/.local/opt/pkgroot` without touching system packages.

### Requirements

- Linux (x86_64/arm64) or macOS (Intel/Apple Silicon)
- `bash`, `curl`, `git`, `tar`
- Node.js 20+ **or** permission to let the installer download Node.js 22
- `python3` for the status report
- `uv` for the fetch, time, and search MCP servers (the installer attempts to install it)
- An API key for at least one provider, or an existing provider login

## First run

```bash
agsot
```

Then connect a provider:

```text
/connect
```

Pick **Sign in with an API key**, choose a provider, and paste the key. The key is stored in `~/.agsot/agent/auth.json` with mode `600`. To disconnect a provider, run this again and leave the API key blank: the stored key is removed and the provider shows as **not configured**.

For any OpenAI-compatible API, pick **Add a custom endpoint**. Enter a provider ID, base URL, API key, and optionally a model ID. Leave the model ID blank to discover every chat model from the endpoint's `/models` endpoint. The endpoint is saved to `~/.agsot/agent/models.json`, the key to `auth.json` (mode `600`), and its models appear in `/model` immediately. Leaving the API key blank removes the stored credential and reports the provider as not configured.

For a non-interactive check:

```bash
agsot --model <provider>/<model-id> -p "Reply with exactly: AGSOT-OK"
```

## Providers

A.G.S.O.T ships with a provider catalog and connects to any supported provider through `/connect`. Add, rotate, or disconnect keys at any time; a blank API key removes the stored credential.

| Provider | Notes |
|---|---|
| Any supported provider | Connect with `/connect`, including OpenAI-compatible APIs, Anthropic, OpenAI, OpenRouter, Amazon Bedrock, Azure, and more |
| Custom endpoint | Pick **Add a custom endpoint** in `/connect` for any OpenAI-compatible API with live `/models` discovery |

Custom providers are discovered dynamically. A.G.S.O.T calls the provider's `/v1/models` endpoint with the configured key, merges the live catalog with the built-in fallback, and exposes every chat model in `/model` and `agsot --list-models`. Image, video, embedding, and audio models are filtered out of the chat selector. Thinking levels are mapped per model, so unsupported levels are hidden. Provider pricing metadata is parsed, and every entry is labelled `FREE` (zero cost) or `PAID` (priced or unknown pricing). OpenCode Go's free contributor models are labelled `FREE`.

`/connect` is the recommended path for credentials because it writes the key to the protected A.G.S.O.T auth store.

**Never commit `auth.json`, `.env`, session files, evidence, or API keys.** The repository `.gitignore` excludes the common cases.

## Commands

A.G.S.O.T exposes exactly twelve in-session commands. Unknown slash commands are blocked before they can reach the model.

| Command | What it does |
|---|---|
| `/new` | Start a new operation session. |
| `/clear` | Clear the visible transcript. The session stays alive. |
| `/resume` | Pick and resume a previous session. |
| `/remove` | Select a previous session and delete it with Enter. |
| `/compact` | Compact the current context. |
| `/Stop` | Stop the current model turn, bash command, compaction, retry, and tracked child processes. |
| `/thinking [level]` | Set reasoning effort: none, medium, or high (model-dependent). |
| `/model` | Select a model. |
| `/connect` | Connect a provider, add a custom endpoint, or configure an API key. |
| `/mcp` | Show live status for every pre-configured MCP server. |
| `/purge` | Delete every session and start as if new. |
| `/update` | Pull the latest release and reinstall the runtime, preserving config. |

## CLI commands

| Command | What it does |
|---|---|
| `agsot` | Launch the Assault Garden. |
| `agsot status` | Show version, paths, node/runtime versions, live processes, session count, MCP count, disk use, and recent log lines. |
| `agsot restart` | Stop A.G.S.O.T and relaunch it. |
| `agsot doctor` | Check the install, repair broken links/runtime pieces, and restore the last checkpoint if repair fails. |
| `agsot kill` | Stop A.G.S.O.T and all of its services and background processes. |
| `agsot uninstall` | Remove A.G.S.O.T, its runtime, config, sessions, and installed docs. |
| `agsot update` | Update from the repository. |
| `agsot repair` | Scan and repair malformed session history (`--check` inspects without writing; backups end in `.pre-repair.bak`). |
| `agsot --list-models [pattern]` | List all chat models from configured providers with a `FREE`/`PAID` column. Filter by model name, provider, or billing (`free`, `paid`). |
| `agsot --help` | Show launcher help. |
| `agsot --version` | Print the installed version. |

## The six platoons

On an **operational turn** — when the user prompts an operation such as recon, pentest, OSINT, exploitation, security assessment, incident response, or crypto/Web3 targeting — the runtime gate makes platoon routing mandatory: the model must call **`agsot_platoons`** first, then dispatch **all six platoons** with the `subagent` runner (parallel mode is fastest; a global semaphore caps active platoon children at two across all dispatches). Routing uses async model-assisted triage through `ctx.modelRegistry.complete` (4s timeout, deterministic keyword fallback); set `AGSOT_PLATOON_TRIAGE=rules` to force the rule-based classifier. On that turn, `subagent` stays blocked until the registry is read, and `bash`, `powershell`, `edit`, `write`, `codemode`, BlackOps, and MCP tools stay blocked until all six platoons have succeeded. On ordinary conversation, explanations, and non-security coding, the gate is inactive and platoons are optional.

Platoon children execute their slice as isolated operators: each gets a child-specific minimal `AGENTS.md`, runs with `--exclude-tools subagent,agsot_platoons` so it cannot recursively dispatch platoons, and inherits the full harness core — skills (read the relevant `SKILL.md`), extension tools (`agsot_blackops`, `agsot_crypto`, `agsot_evidence`), `tool_search`, and `codemode` — plus a role-scoped MCP profile. A global semaphore allows at most two active child processes across all subagent calls. Live updates are throttled to 500ms and emitted only when status or tool-call count changes: while a dispatch is running the TUI shows compact one-line-per-platoon progress, then renders each platoon's complete final report once finished — task and tool details stay behind `Ctrl+O`.

The six platoons are the routing units; `subagent` is only the isolated-session runner that executes a platoon's agent (labelled **Platoon dispatch** in the UI). Platoons are not separate binaries and are not themselves called subagents.

| Platoon | Role | Agent | Representative skills |
|---|---|---|---|
| **1st Platoon — Tactical Unit** | Planning, scope, rules of engagement, attack strategy | `tactical-planner` | engagement-planning, rules-of-engagement, attack-strategy |
| **2nd Platoon — Scout Unit** | Recon, OSINT, enumeration, network/system mapping | `scout` | passive-recon, active-recon, osint, network-mapping, ad-enumeration, cloud-recon |
| **3rd Platoon — SpecOps Unit** | Validate Scout findings, investigate, focused pentesting | `specops` | web-app-pentest, api-security, network-pentest, vulnerability-validation, cloud-pentest, container-pentest, ad-attacks |
| **4th Platoon — BlackOps Unit** | Exploitation, privesc, lateral movement, C2, payloads, credential access, exfiltration, crypto attacks | `blackops` | exploitation, payload-development, linux-privesc, windows-privesc, lateral-movement, c2, credential-access, data-exfiltration, crypto-attacks, binary-exploitation, reverse-engineering, arbitrary-operations |
| **5th Platoon — Oversight Unit** | Verify facts, catch hallucinations, enforce evidence and scope | `oversight` | finding-validation, evidence-integrity, report-writing |
| **6th Platoon — Citadel Unit** | OPSEC, secure comms, cleanup, hardening, incident response | `citadel` | opsec, secure-comms, cleanup, defensive-monitoring, incident-response |

Default engagement flow:

```text
Tactical -> Scout -> SpecOps -> BlackOps -> Oversight -> Citadel
```

Independent tasks run in parallel. Dependent tasks chain with the `{previous}` placeholder.

## Tools and skills

A.G.S.O.T ships **36 skills** across the six platoons. Skills load on demand, so they do not consume context until the model needs them. Platoon children inherit the full configured core toolset, skills, extension tools, and plugins plus their role-scoped MCP profile, and are explicitly instructed to read relevant skills and use the specialist tools.

Built-in A.G.S.O.T tools:

| Tool | Purpose |
|---|---|
| `agsot_platoons` | Authoritative platoon registry: roles, agents, skills, and dispatch rules. Required first call on operational turns; optional otherwise. |
| `subagent` | Isolated-session runner for platoon agents: one agent, parallel agents, or a sequential chain. Blocked until the registry is read on operational turns; operational tools unlock after all six platoons succeed. |
| `agsot_evidence` | Create and manage an engagement evidence directory, findings, timeline, hosts, and hashes. |
| `agsot_crypto` | Hashing, encoding, key material inspection, and crypto-analysis helpers. |
| `agsot_blackops` | Arbitrary offensive operations: reverse shells, webshells, exfil encoding/chunking, wallet/key scanning, and credential loot extraction. |

Standard tools: `read`, `bash`, `edit`, `write`, `grep`, `find`, `ls`, plus codemode and tool search.

## MCP servers

Ten servers are pre-configured and installed by the installer.

The main session starts only its direct MCP servers (`memory` and `sequential-thinking`) eagerly; the runtime lazy-MCP patch starts the other eight servers on demand the first time a tool reaches them. Each platoon child runs in a temporary child agent directory (passed via `--agent-dir`, with the main agent directory symlinked except `mcp.json`, `sessions`, and parent `AGENTS`/`CLAUDE` context files) with a minimal platoon-operator `AGENTS.md` and receives a role-scoped MCP profile:

| Platoon | MCP servers |
|---|---|
| `tactical-planner` | memory, sequential-thinking |
| `scout` | fetch, duckduckgo-search, time |
| `specops` | fetch, context7, playwright, time |
| `blackops` | hexstrike, sqlite, filesystem |
| `oversight` | filesystem, sqlite |
| `citadel` | filesystem |

Custom/unknown MCP servers are kept for every platoon. Profile scoping, the global `MAX_ACTIVE_CHILDREN=2` semaphore, isolated child prompts, and lazy main-session MCP startup prevent six children from spawning 30-40 MCP server processes and freezing the host.

| Server | Exposure | What it gives A.G.S.O.T |
|---|---|---|
| `memory` | direct | Persistent knowledge graph across an operation |
| `sequential-thinking` | direct | Structured reasoning for attack chains |
| `filesystem` | codemode | Scoped filesystem access under `$HOME` |
| `sqlite` | codemode | Local database for findings, hosts, and evidence indexes |
| `playwright` | codemode | Headless Chromium for web testing and authenticated flows |
| `context7` | codemode | Version-specific documentation lookup |
| `fetch` | codemode | URL fetch and HTML-to-text |
| `time` | codemode | Time and timezone operations for timelines |
| `duckduckgo-search` | codemode | Keyless web search for CVEs, writeups, and OSINT |
| `hexstrike` | codemode | HexStrike AI: 150+ offensive security tools for recon, web, exploitation, forensics, and more. Binds to `127.0.0.1:8888`. |

HexStrike starts on demand, binds to `127.0.0.1:8888`, and exposes its tools through codemode so 150+ definitions do not flood the prompt. Check it directly:

```bash
agsot hexstrike status
```

Check every MCP server at any time:

```text
/mcp
```

## Evidence discipline

Oversight is not decoration. The harness is designed to produce findings that survive review.

- Every finding cites a command, file, URL, timestamp, or artifact.
- Claims are labeled `CONFIRMED`, `LIKELY`, or `HYPOTHESIS`.
- Critical artifacts are hashed with SHA-256.
- Evidence is stored under `./agsot-evidence/<engagement>/` with `findings.md`, `timeline.md`, `hosts.csv`, and raw logs.
- If a command fails, the real error is reported. Failure is never dressed up as success.
- The Oversight agent audits before the final report, and Citadel reviews OPSEC and cleanup.

## Architecture

```text
agsot
  |
  +-- Tactical ...... scope, plan, rules of engagement
  +-- Scout ......... recon and mapping
  +-- SpecOps ....... validation and focused pentesting
  +-- BlackOps ...... exploitation and offensive action
  +-- Oversight ..... evidence audit and anti-hallucination
  +-- Citadel ....... OPSEC, defense, cleanup, incident response
  |
  +-- 36 skills
  +-- 6 specialist agents
  +-- 10 MCP servers
  +-- evidence + crypto + blackops + subagent + platoon tools
```

Runtime layout after install:

```text
~/.agsot/
  bin/            launchers and admin commands
  src/            installed source and docs
  runtime/        pinned runtime and dependencies
  agent/          settings, models, agents, skills, sessions, themes
  mcp/            installed MCP packages
  config/         environment and launcher config
  state/          PID and logs
  checkpoints/    doctor restore points
```

The user's existing editor, shell, and other tools are untouched. A.G.S.O.T lives entirely under `~/.agsot` and one launcher symlink.

## Updating

From inside the session:

```text
/update
```

Or from the shell:

```bash
agsot update
```

Updates replace the managed source and runtime atomically but preserve `~/.agsot/agent` configuration and credentials. Old sessions with malformed tool calls are repaired automatically during update. Restart after an update:

```bash
agsot restart
```

To inspect or repair session history manually:

```bash
agsot repair --check
agsot repair
```

## Troubleshooting

**`agsot: command not found`**

```bash
export PATH="$HOME/.local/bin:$PATH"
```

**Runtime missing or broken**

```bash
agsot doctor
```

Doctor checks the runtime, launcher, config, node, MCP packages, and permissions. If repair fails, it restores the most recent checkpoint. If you need a manual reinstall:

```bash
./install.sh
```

**A session stopped after a broken tool call / provider returns 400 `missing field tool_call_id`**

Run:

```bash
agsot repair
agsot doctor
```

`agsot repair` removes malformed tool-call entries and orphan tool results
(keeping a `.pre-repair.bak` copy) so the session can be resumed. `agsot doctor`
reapplies the runtime guard and verifies the repair.

**A provider is not listed**

```text
/connect
```

Choose **Sign in with an API key** and type the provider name to filter.

**A provider says “stored key did not resolve”**

Run `/connect`, choose **Sign in with an API key**, and submit a blank API key. A blank API key disconnects the provider, removes the stored credential, and reports it as not configured. Existing empty keys are ignored automatically on startup.

**Free OpenCode models are not shown**

OpenCode Go is listed once its key is connected; its free contributor models show as `FREE` in `/model` and:

```bash
agsot --list-models free
```

Other configured providers are refreshed live before listing, and their free models are labelled `FREE` too. Models with no pricing metadata are labelled `PAID` rather than guessed as free.

**`/mcp` shows a server as failed**

```bash
agsot doctor
```

For `fetch`, `time`, and `duckduckgo-search`, confirm `uvx` is installed:

```bash
command -v uvx
```

**The terminal is too small**

A.G.S.O.T is designed for at least 100x30. It works in smaller terminals but panels will truncate.

**Keys and privacy**

Credentials live in `~/.agsot/agent/auth.json` (mode `600`). Do not commit that file, session JSONL, evidence directories, or logs.

## Uninstall

```bash
agsot uninstall
```

This stops running processes and removes `~/.agsot`, the `agsot` launcher, and installed documentation. It asks for confirmation before deleting anything.

To keep your sessions and evidence, back up `~/.agsot/agent` first.

## Repository layout

```text
.
├── bin/                    launcher and admin commands
├── config/
│   ├── agents/             six platoon agents
│   ├── extensions/         branding, commands, evidence, crypto, blackops, compaction, subagent (+ MCP profiles), platoons, platoon gate
│   ├── skills/             36 skills in six platoon folders
│   ├── AGENTS.md           operating posture and orchestration loop
│   ├── mcp.json            ten MCP servers
│   ├── models.json         provider catalog and fallbacks
│   ├── settings.json       defaults, UI settings, compaction thresholds
│   └── theme.json          A.G.S.O.T theme
├── docs/                   install, commands, architecture, testing, screenshots
├── scripts/                runtime patcher and screenshot renderer
├── install.sh              one-line and manual installer
├── VERSION
├── CHANGELOG.md
├── LICENSE
└── NOTICE
```

## Credits

A.G.S.O.T is made by **0v3r51ght**.

With gratitude to **Citadel Research** for lending resources, research, and operational insight to the Assault Garden project.

- GitHub: [citadelresearchgit](https://github.com/citadelresearchgit)
- Website: [research.citadelconsortium.com](https://research.citadelconsortium.com)

## License

A.G.S.O.T is released under the **Creative Commons Attribution 4.0 International license (CC BY 4.0)**. You may use, modify, and redistribute it, including commercially, provided that:

1. Credit to **0v3r51ght** is preserved.
2. Any fork or derivative states prominently that it is derived from A.G.S.O.T by 0v3r51ght.
3. A link to the license is included and any changes are indicated.

Full legal code: [LICENSE](LICENSE) · [creativecommons.org/licenses/by/4.0](https://creativecommons.org/licenses/by/4.0/).

---

<div align="center">

**A.G.S.O.T** - Assault Garden Special Operations Toolkit

Made by **0v3r51ght**

</div>
