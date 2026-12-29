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
| subagent | evidence | crypto | platoons | 10 MCP servers    |
+-----------------------------------------------------------+
| Runtime                                                   |
| config, sessions, model catalog, provider auth            |
+-----------------------------------------------------------+
```

## Platoon registry

`agsot_platoons` is a tool, not a UI badge. It returns the authoritative map of
platoon roles, owning agents, skills, and dispatch rules. `AGENTS.md` instructs
the model to call it before planning or guessing an agent name. This keeps
routing model-driven and prevents stale UI state from pretending to know what
the operation is doing.

`config/extensions/agsot-platoon-guard.ts` enforces that workflow at runtime.
On every user turn it resets routing state. Its `tool_call` hook blocks
`subagent` until `agsot_platoons` succeeds, and blocks `bash`, `powershell`,
`edit`, `write`, `codemode`, BlackOps, and MCP tools until a platoon `subagent`
dispatch succeeds. The gate appends an enforced-routing reminder to the system
prompt at the start of the turn.

## Subagents

The `subagent` tool spawns an isolated child session for an agent. It supports:

- `single`: one agent and one task.
- `parallel`: up to eight tasks, four at a time.
- `chain`: sequential tasks with `{previous}` interpolation.

Child sessions inherit the active model and thinking level unless the agent
definition overrides them. Results return to the commander with usage and
error details. The spawned child receives `AGSOT_PLATOON_INTERNAL=1`, which
bypasses the commander gate so the platoon can use its own tools without
re-routing inside the child session.

## Evidence

`agsot_evidence` creates and manages `./agsot-evidence/<engagement>/` with
`findings.md`, `timeline.md`, `hosts.csv`, and raw logs. Critical artifacts are
hashed. Oversight checks every claim against an artifact before the final
report.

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
| `~/.agsot/agent/extensions/` | Branding, commands, tools, platoon gate |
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
