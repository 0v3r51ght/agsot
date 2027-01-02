# Architecture

A.G.S.O.T is a terminal-native offensive-security harness. The model is the
commander. It identifies the correct platoon, dispatches a specialist when the
work benefits from isolated context, and audits the result before reporting.

## Layers

```text
+-----------------------------------------------------------+
| Terminal UI / CLI                                         |
| header, chat, editor, plain-language footer, commands      |
+-----------------------------------------------------------+
| Commander (main model session)                            |
| plans, routes, calls tools, verifies, reports              |
+-----------------------------------------------------------+
| Platoons                                                  |
| Tactical | Scout | SpecOps | BlackOps | Oversight | Citadel|
+-----------------------------------------------------------+
| Tools and integrations                                    |
| subagent runner | evidence | crypto | platoons + gate   | 10 MCP servers |
| compaction + triage gate |
+-----------------------------------------------------------+
| Runtime                                                   |
| config, sessions, model catalog, provider auth            |
+-----------------------------------------------------------+
```

## Platoon registry

`agsot_platoons` is a tool, not a UI badge. It returns the authoritative map of
platoon roles, owning agents, skills, and dispatch rules. `AGENTS.md` instructs
the model to call it on operational turns before planning or guessing an agent
name. This keeps routing model-driven and prevents stale UI state from
pretending to know what the operation is doing.

The six platoons (Tactical, Scout, SpecOps, BlackOps, Oversight, Citadel) are
the routing units. `subagent` is only the isolated-session runner that executes
a platoon's agent; the two terms are not interchangeable.

`config/extensions/agsot-platoon-guard.ts` enforces the workflow at runtime.
On each user turn, the async `before_agent_start` handler classifies the prompt
with model-assisted triage (`ctx.modelRegistry.complete`, 4s timeout) and falls
back to the deterministic `isOperationalPrompt` classifier on error, timeout,
missing model/auth, or when `AGSOT_PLATOON_TRIAGE=rules` is set. On an operational turn it resets routing state, appends
an active-gate reminder to the system prompt, blocks `subagent` in `tool_call`
until `agsot_platoons` succeeds, and blocks `bash`, `powershell`, `edit`,
`write`, `codemode`, BlackOps, and MCP tools until **all six** platoon agents
have dispatched successfully. The blocked-tool reason names the missing
platoons. On a non-operational turn (ordinary conversation, explanations, or
non-security coding) it marks the gate inactive and blocks nothing, so platoons
remain optional. Operation continuations such as "continue the work from last
session" and concrete targets (domains, URLs, IPs) keep the gate active, and
follow-up turns inherit the previous operational state unless the user clearly
switches to a non-operational task.

## Subagent runner

The `subagent` tool spawns an isolated child session for a platoon agent. It supports:

- `single`: one agent and one task.
- `parallel`: up to eight tasks, two at a time (bounding child process and MCP load). A module-level `MAX_ACTIVE_CHILDREN = 2` semaphore also caps active children across separate subagent calls.
- `chain`: sequential tasks with `{previous}` interpolation.

Child sessions inherit the active model and thinking level unless the agent
definition overrides them. Platoon agent definitions no longer restrict tools with a `tools:` frontmatter allowlist: children inherit the full core toolset, skills, extension tools, and plugins, plus a role-scoped MCP profile (see [MCP servers](#mcp-servers)). Each child runs with a temporary agent directory passed via `--agent-dir`: the main agent directory is symlinked except `mcp.json`, `sessions`, and parent context files (`AGENTS.md`, `AGENTS.override.md`, `AGENTS.MD`, `CLAUDE.md`, `CLAUDE.MD`), a filtered `mcp.json` is written for the role, a child-specific platoon-operator `AGENTS.md` is written to prevent commander recursion, and the directory is removed after exit. Children run with `--exclude-tools subagent,agsot_platoons` so they execute their slice directly. `MAX_CONCURRENCY = 2` bounds a parallel call and the module-level `MAX_ACTIVE_CHILDREN = 2` semaphore bounds active children across all calls. The runner appends capability guidance to
each child system prompt (read relevant `SKILL.md` files, use extension tools,
`tool_search`/`codemode`, MCP servers, and return a complete evidence-backed
report). Results return to the commander with usage and error details. Live
`onUpdate` emissions are throttled to 500ms and emitted only when status or tool-call count changes; while any platoon is pending or
running the collapsed UI renders compact progress lines (one per platoon with
status and tool-call count) rather than full Markdown, so SSH sessions stay
responsive. Once all results complete, the full Markdown reports render once
in the collapsed view, with task and tool-call detail behind `Ctrl+O`. The spawned
child receives `AGSOT_PLATOON_INTERNAL=1`, which bypasses the commander gate so
the platoon can use its own tools without re-routing inside the child session.

## Evidence

`agsot_evidence` creates and manages `./agsot-evidence/<engagement>/` with
`findings.md`, `timeline.md`, `hosts.csv`, and raw logs. Critical artifacts are
hashed. Oversight checks every claim against an artifact before the final
report.

## Auto-compaction

Runtime compaction is enabled in `config/settings.json` with a global reserve
of 32768 tokens and per-model `compaction.modelOverrides` for all 16 configured
models (agnes reserve 131072; 15 refuseless models reserve 262144; keepRecent
30000 each). These trigger compaction around 75% of the declared context
window instead of the default 504k/1.03M thresholds. `config/extensions/agsot-compaction.ts`
adds an `agent_end` safety net at 85% context usage via `ctx.getContextUsage()`
and `ctx.compact()`, covering dynamically discovered models. `agsot update`
merges the managed `compaction` block into an existing `agent/settings.json`,
preserving user settings.

## Lazy MCP startup

The runtime patch `scripts/patch-runtime.mjs` includes `AGSOT_LAZY_MCP_V1` so the
main session no longer boots every configured MCP server at startup. At
session start only servers with direct tools are connected eagerly (memory and
sequential-thinking); the codemode servers (filesystem, sqlite, playwright,
context7, fetch, time, duckduckgo-search, hexstrike) stay stopped until a
`tool_call` needs them. The `tool_call` hook derives targets from
`reachesTools`, resource tools, or the direct tool owner, calls
`startConnection(server)` for any unstarted target, then waits for those
servers. The runtime marker includes `agsot-lazy-mcp=1`. This avoids starting
Playwright/Chromium, uvx Python servers, and the HexStrike server until an
operation actually uses them.

## Configuration

| Path | Purpose |
|---|---|
| `~/.agsot/agent/settings.json` | Defaults, tools, theme, compaction |
| `~/.agsot/agent/models.json` | Provider and model catalog |
| `~/.agsot/agent/auth.json` | Provider credentials, mode 600 |
| `~/.agsot/agent/mcp.json` | MCP server definitions |
| `~/.agsot/agent/AGENTS.md` | Operating posture and orchestration loop |
| `~/.agsot/agent/agents/` | Six platoon agents |
| `~/.agsot/agent/skills/` | 36 skills |
| `~/.agsot/agent/extensions/` | Branding, commands, tools, platoon gate, compaction, model triage |
| `~/.agsot/agent/sessions/` | Session transcripts |
| `~/.agsot/state/checkpoints/` | Last-good and pre-repair checkpoints |

## Safety boundaries

- Unknown slash commands are blocked before they reach the model.
- `/Stop` aborts the active turn, bash command, compaction, retry, and tracked
  detached children.
- Checkpoints exclude credentials and sessions.
- The installer and doctor never delete `~/.pi`.
- The harness is intentionally unrestricted for authorized security work. It
  does not add refusal filters to the underlying model.

## Provider failure and session recovery

OpenAI-compatible providers occasionally stream `tool_calls` with a missing id
or function name. The runtime patch normalizes such calls at the stream
boundary (`invalid_tool_call` plus a generated id) so they surface as a normal
tool error instead of a fatal `Tool  not found` session entry. A replay filter
in `transformMessages` independently drops malformed tool calls and orphan tool
results before serialization, so an older poisoned session can still resume.

`scripts/repair-sessions.mjs` (`agsot repair`) cleans historical JSONL files,
re-parents the remaining entries, and keeps a `.pre-repair.bak` backup. The
installer runs it during updates and `agsot doctor` checks the runtime guard
markers and session history before considering the install healthy.

HexStrike logs rotate at 10 MB by default (`AGSOT_HEXSTRIKE_LOG_MAX` overrides),
keeping one previous log as `hexstrike.log.1`.
