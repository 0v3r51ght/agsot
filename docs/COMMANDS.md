# Commands

## In-session commands

A.G.S.O.T exposes exactly these twelve commands. Unknown slash commands are
blocked before they can reach the model.

| Command | Description |
|---|---|
| `/new` | Start a new operation session. |
| `/clear` | Clear the visible transcript. The current session is kept. |
| `/resume` | Select and resume a previous session. |
| `/remove` | Select a previous session and delete it with Enter. |
| `/compact` | Compact the current context. |
| `/Stop` | Stop the current turn, bash command, compaction, retry, and tracked children. |
| `/thinking [level]` | Set reasoning effort. Levels depend on the model: `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. |
| `/model` | Select a model. |
| `/connect` | Connect a provider, add a custom endpoint, or configure an API key. |
| `/mcp` | Show live MCP server status. |
| `/purge` | Delete every session and start fresh. |
| `/update` | Update from the repository and reinstall the runtime, preserving config. |

`/thinking none` is accepted as an alias for thinking off.

## CLI commands

| Command | Description |
|---|---|
| `agsot` | Launch the Assault Garden. |
| `agsot status` | Show version, paths, node/runtime versions, processes, session count, MCP count, disk use, and recent logs. |
| `agsot restart` | Stop and relaunch. |
| `agsot doctor` | Diagnose, repair, and restore the last-good checkpoint if repair fails. |
| `agsot kill` | Stop A.G.S.O.T and all tracked services and processes. |
| `agsot uninstall` | Remove the install, launcher, and docs. |
| `agsot update` | Update from `main`. |
| `agsot repair [--check]` | Remove malformed tool calls and orphan tool results from session JSONL files (backs up to `.pre-repair.bak`). |
| `agsot --list-models [pattern]` | List every chat model from configured providers with a `FREE`/`PAID` billing column. Patterns match model, provider, name, or billing (`free`/`paid`). |
| `agsot --help` | Show launcher help. |
| `agsot --version` | Print the version. |

## Non-interactive use

```bash
agsot -p "Map the services on 10.10.10.5 and write an evidence-backed summary"
agsot --model <provider>/<model-id> -p "Reply with exactly: OK"
agsot --mode json -p "..." > result.json
```

Use the interactive TUI for normal operations. Non-interactive mode is useful
for smoke tests, scripting, and CI.

Model billing is explicit in both `/model` and `--list-models`: zero-cost models
show `FREE`, priced models show `PAID`, and models without pricing metadata are
treated as `PAID`. `agsot --list-models` refreshes configured catalogs first, so
live custom-provider and built-in models are included.

In `/connect`, submitting an empty or whitespace-only API key disconnects the
provider: its stored credential is removed and its status becomes
`not configured`. Existing empty credentials are ignored rather than shown as
`stored key did not resolve`.
