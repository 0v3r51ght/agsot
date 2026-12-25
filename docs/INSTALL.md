# Install A.G.S.O.T

A.G.S.O.T installs entirely under `~/.agsot` and adds one launcher symlink at
`~/.local/bin/agsot`. It does not modify your existing shell configuration,
editor, or other agent installs.

## One-line install

```bash
curl -fsSL https://raw.githubusercontent.com/0v3r51ght/agsot/main/install.sh | bash
```

The script clones the repository into a temporary directory, installs the
runtime, seeds the configuration, installs MCP packages, and links the
launcher. It is safe to run again; existing config, credentials, sessions, and
evidence are preserved.

## Manual install

```bash
git clone https://github.com/0v3r51ght/agsot.git
cd agsot
./install.sh
```

Useful options:

```bash
./install.sh --no-mcp          # skip MCP package installation (also skips HexStrike)
./install.sh --no-hexstrike    # skip HexStrike AI
./install.sh --no-tools        # skip the recon tool pack
./install.sh --update          # update an existing install
./install.sh --help            # show installer help
```

Custom locations:

```bash
AGSOT_HOME="$HOME/tools/agsot" AGSOT_BIN_DIR="$HOME/bin" ./install.sh
```

## Requirements

| Requirement | Notes |
|---|---|
| Linux or macOS | x86_64 or arm64 |
| Bash 4+ | The installer and admin commands are bash |
| curl, git, tar | Used by the installer and updater |
| Node.js 20+ | If missing, the installer downloads Node 22.23.5 into `~/.agsot/node` |
| python3 | Used by `agsot status` and JSON validation |
| uv/uvx | Used by fetch, time, and duckduckgo-search MCP servers; bootstrapped by the installer when possible |

## Verify the install

```bash
agsot --version
agsot status
agsot doctor
```

Expected: version `1.0.0`, Node `v22.23.5` or newer, runtime present, 10 MCP
servers, and `AGSOT is healthy`.

## First run

```bash
agsot
```

Then connect a provider:

```text
/connect
```

Choose **Sign in with an API key**, select a provider, and paste the key. The
key is written to `~/.agsot/agent/auth.json` with mode `600`.

For any OpenAI-compatible API, choose **Add a custom endpoint**, enter a
provider ID, base URL, API key, and optionally a model ID (blank discovers the
catalog from `/models`). The endpoint is written to `models.json` and the key
to `auth.json` with mode `600`.

For a non-interactive check:

```bash
agsot --model <provider>/<model-id> -p "Reply with exactly: AGSOT-OK"
```

## PATH

If `agsot` is not found:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

Add that line to your shell profile if you want it permanently.

## Updating

```bash
agsot update
agsot restart
```

or from inside a session:

```text
/update
```

Updates replace the managed source and runtime. `~/.agsot/agent` is preserved.

## Uninstalling

```bash
agsot uninstall
```

The command stops running processes and removes `~/.agsot`, the launcher, and
installed documentation. Back up `~/.agsot/agent` first if you want to keep
sessions or evidence.
