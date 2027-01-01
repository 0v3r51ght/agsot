#!/usr/bin/env bash
# A.G.S.O.T installer - Made by 0v3r51ght
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/0v3r51ght/agsot/main/install.sh | bash
#   ./install.sh [--update] [--no-mcp] [--no-hexstrike] [--no-tools]
set -euo pipefail

AGSOT_HOME="${AGSOT_HOME:-$HOME/.agsot}"
AGSOT_BIN_DIR="${AGSOT_BIN_DIR:-$HOME/.local/bin}"
REPO_URL="${AGSOT_REPO_URL:-https://github.com/0v3r51ght/agsot.git}"
NODE_VERSION="22.23.5"
UPDATE=0
INSTALL_MCP=1
INSTALL_HEXSTRIKE=1
INSTALL_TOOLS=1
for arg in "$@"; do
  case "$arg" in
    --update) UPDATE=1;;
    --no-mcp) INSTALL_MCP=0; INSTALL_HEXSTRIKE=0;;
    --no-hexstrike) INSTALL_HEXSTRIKE=0;;
    --no-tools) INSTALL_TOOLS=0;;
    -h|--help) sed -n '2,12p' "$0"; exit 0;;
    *) echo "Unknown option: $arg" >&2; exit 2;;
  esac
done

say() { printf '\033[1;32m[AGSOT]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[AGSOT]\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31m[AGSOT]\033[0m %s\n' "$*" >&2; exit 1; }

# ---- locate or fetch source -------------------------------------------------
script_dir=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi
tmp_clone=""
if [ -n "$script_dir" ] && [ -f "$script_dir/bin/agsot" ] && [ -f "$script_dir/VERSION" ]; then
  src="$script_dir"
else
  command -v git >/dev/null 2>&1 || die "git is required for the one-line installer"
  tmp_clone="$(mktemp -d)"
  say "Cloning AGSOT..."
  git clone --depth 1 "$REPO_URL" "$tmp_clone/agsot" >/dev/null 2>&1 || die "Could not clone $REPO_URL"
  src="$tmp_clone/agsot"
fi

# ---- node -------------------------------------------------------------------
need_node() {
  local c="$1"
  [ -x "$c" ] || return 1
  local v
  v="$("$c" -p 'process.versions.node' 2>/dev/null || true)"
  [ -n "$v" ] || return 1
  local major="${v%%.*}"
  [ "$major" -ge 20 ] 2>/dev/null
}
NODE_BIN=""
for c in "$AGSOT_HOME/node/bin/node" "$HOME/.local/share/pi-node/current/bin/node" "$(command -v node 2>/dev/null || true)"; do
  if [ -n "$c" ] && need_node "$c"; then NODE_BIN="$c"; break; fi
done
if [ -z "$NODE_BIN" ]; then
  say "Node.js 20+ not found; installing Node $NODE_VERSION into $AGSOT_HOME/node"
  case "$(uname -s)" in Linux) os=linux;; Darwin) os=darwin;; *) die "Unsupported OS $(uname -s)";; esac
  case "$(uname -m)" in x86_64|amd64) arch=x64;; aarch64|arm64) arch=arm64;; *) die "Unsupported architecture $(uname -m)";; esac
  mkdir -p "$AGSOT_HOME/node"
  url="https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-$os-$arch.tar.xz"
  tmp="$(mktemp -d)"
  curl -fsSL "$url" -o "$tmp/node.tar.xz" || die "Node download failed: $url"
  tar -xJf "$tmp/node.tar.xz" -C "$tmp"
  rm -rf "$AGSOT_HOME/node"
  mv "$tmp/node-v$NODE_VERSION-$os-$arch" "$AGSOT_HOME/node"
  rm -rf "$tmp"
  NODE_BIN="$AGSOT_HOME/node/bin/node"
fi
NODE_DIR="$(cd "$(dirname "$NODE_BIN")" && pwd)"
NPM="$NODE_DIR/npm"
[ -f "$NPM" ] || NPM="$(command -v npm || true)"
[ -n "$NPM" ] || die "npm not found next to $NODE_BIN"
say "Using Node $("$NODE_BIN" -v) at $NODE_BIN"

# ---- copy source ------------------------------------------------------------
mkdir -p "$AGSOT_HOME"/{bin,state,agent,src,config}
if [ "$src" != "$AGSOT_HOME/src" ]; then
  say "Installing AGSOT source to $AGSOT_HOME/src"
  src_new="$AGSOT_HOME/src.new.$$"
  rm -rf "$src_new"
  mkdir -p "$src_new"
  (cd "$src" && tar --exclude=.git --exclude=node_modules -cf - .) | (cd "$src_new" && tar -xf -)
  rm -rf "$AGSOT_HOME/src"
  mv "$src_new" "$AGSOT_HOME/src"
fi
[ -n "$tmp_clone" ] && rm -rf "$tmp_clone"

# ---- runtime ----------------------------------------------------------------
say "Installing A.G.S.O.T runtime (pinned)..."
mkdir -p "$AGSOT_HOME/runtime"
( cd "$AGSOT_HOME/runtime" && PATH="$NODE_DIR:$PATH" "$NPM" install --no-audit --no-fund --loglevel=error @earendil-works/pi-coding-agent@1.8.0 )
say "Patching runtime with AGSOT branding and command set..."
AGSOT_HOME="$AGSOT_HOME" "$NODE_BIN" "$AGSOT_HOME/src/scripts/patch-runtime.mjs" "$AGSOT_HOME/runtime/node_modules/@earendil-works/pi-coding-agent"

# ---- MCP servers ------------------------------------------------------------
ensure_uv() {
  if command -v uv >/dev/null 2>&1; then UV_BIN="$(command -v uv)"; return 0; fi
  if [ -x "$HOME/.local/bin/uv" ]; then UV_BIN="$HOME/.local/bin/uv"; export PATH="$HOME/.local/bin:$PATH"; return 0; fi
  say "Installing uv (needed by MCP servers and HexStrike)..."
  if curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR="$HOME/.local/bin" sh >/dev/null 2>&1; then
    export PATH="$HOME/.local/bin:$PATH"
    UV_BIN="$HOME/.local/bin/uv"
    return 0
  fi
  warn "uv install failed."
  return 1
}

if [ "$INSTALL_MCP" = 1 ]; then
  ensure_uv || warn "fetch/time/search MCP servers will be unavailable until uv is installed."
  say "Installing pre-configured MCP servers..."
  mkdir -p "$AGSOT_HOME/mcp"
  ( cd "$AGSOT_HOME/mcp" && PATH="$NODE_DIR:$PATH" "$NPM" install --no-audit --no-fund --loglevel=error \
      @modelcontextprotocol/server-memory@2.2.4 \
      @modelcontextprotocol/server-sequential-thinking@2.2.2 \
      @modelcontextprotocol/server-filesystem@2.5.0 \
      mcp-server-sqlite-npx@0.8.0 \
      @playwright/mcp@0.0.88 \
      @upstash/context7-mcp@4.9.19 ) || warn "Some MCP packages failed to install; AGSOT will still start."
fi

# ---- HexStrike AI MCP --------------------------------------------------------
if [ "$INSTALL_HEXSTRIKE" = 1 ]; then
  HEXSTRIKE_COMMIT="d689933ff579d839c676c82b231f8e98326c5f04"
  HS="$AGSOT_HOME/hexstrike"
  if ensure_uv; then
    if [ ! -f "$HS/hexstrike_server.py" ]; then
      say "Installing HexStrike AI..."
      mkdir -p "$HS"
      if git clone https://github.com/0x4m4/hexstrike-ai.git "$HS" >/dev/null 2>&1; then
        git -C "$HS" checkout -q "$HEXSTRIKE_COMMIT" 2>/dev/null || true
      else
        warn "HexStrike clone failed; continuing without it."
      fi
    fi
    if [ -f "$HS/hexstrike_server.py" ]; then
      if ! grep -q 'app.run(host=API_HOST' "$HS/hexstrike_server.py"; then
        sed -i 's/app.run(host="0.0.0.0"/app.run(host=API_HOST/' "$HS/hexstrike_server.py" 2>/dev/null || true
      fi
      if [ ! -x "$HS/hexstrike-env/bin/python" ]; then
        "$UV_BIN" venv "$HS/hexstrike-env" --python 3.12 >/dev/null 2>&1 || warn "HexStrike Python 3.12 environment failed."
      fi
      if [ -x "$HS/hexstrike-env/bin/python" ]; then
        "$UV_BIN" pip install --python "$HS/hexstrike-env/bin/python" -r "$HS/requirements.txt" >/dev/null 2>&1 || warn "HexStrike dependencies failed to install."
        say "HexStrike installed (127.0.0.1:8888, on demand)."
      fi
    fi
  else
    warn "HexStrike skipped because uv is unavailable."
  fi
fi

# ---- recon tool pack ---------------------------------------------------------
if [ "$INSTALL_TOOLS" = 1 ] && [ -x "$AGSOT_HOME/src/scripts/install-tools.sh" ]; then
  AGSOT_HOME="$AGSOT_HOME" bash "$AGSOT_HOME/src/scripts/install-tools.sh" || warn "Recon tool pack skipped; install nmap/sqlmap/gobuster separately."
fi

# ---- config -----------------------------------------------------------------
mkdir -p "$AGSOT_HOME"/{bin,state,config,agent,agent/sessions,agent/extensions,agent/agents,agent/skills,agent/prompts,agent/themes,agent/memory}
cp -f "$AGSOT_HOME/src/config/env.sh" "$AGSOT_HOME/config/env.sh" 2>/dev/null || true
# Install launcher scripts.
cp -f "$AGSOT_HOME/src/bin/"agsot* "$AGSOT_HOME/bin/"
chmod +x "$AGSOT_HOME/bin/"agsot*
# Seed config files only when absent so updates never overwrite user changes.
seed() {
  local rel="$1"
  local src="$AGSOT_HOME/src/config/$rel"
  local dst="$AGSOT_HOME/agent/$rel"
  [ -e "$src" ] || return 0
  if [ -d "$src" ]; then
    mkdir -p "$dst"
    cp -Rn "$src/." "$dst/" 2>/dev/null || true
  elif [ ! -e "$dst" ]; then
    mkdir -p "$(dirname "$dst")"
    cp "$src" "$dst"
  fi
}
seed settings.json
seed models.json
seed mcp.json
seed AGENTS.md
seed theme.json
seed extensions
seed agents
seed skills
seed prompts
seed themes
# Updates replace AGSOT-managed AGENTS.md, agents, skills, extensions, and
# compaction settings; user credentials, models, MCP config, other settings,
# and sessions are preserved.
if [ "$UPDATE" = 1 ]; then
  mkdir -p "$AGSOT_HOME/agent/extensions" "$AGSOT_HOME/agent/agents" "$AGSOT_HOME/agent/skills"
  cp -f "$AGSOT_HOME/src/config/AGENTS.md" "$AGSOT_HOME/agent/AGENTS.md" 2>/dev/null || true
  cp -f "$AGSOT_HOME/src/config/extensions/"agsot-*.ts "$AGSOT_HOME/agent/extensions/" 2>/dev/null || true
  cp -f "$AGSOT_HOME/src/config/extensions/agsot-blackops-lib.mjs" "$AGSOT_HOME/agent/extensions/" 2>/dev/null || true
  if [ -d "$AGSOT_HOME/src/config/extensions/agsot-subagent" ]; then
    rm -rf "$AGSOT_HOME/agent/extensions/agsot-subagent"
    cp -R "$AGSOT_HOME/src/config/extensions/agsot-subagent" "$AGSOT_HOME/agent/extensions/"
  fi
  cp -f "$AGSOT_HOME/src/config/agents/"*.md "$AGSOT_HOME/agent/agents/" 2>/dev/null || true
  cp -R "$AGSOT_HOME/src/config/skills/." "$AGSOT_HOME/agent/skills/" 2>/dev/null || true
  if [ -f "$AGSOT_HOME/src/config/settings.json" ] && [ -f "$AGSOT_HOME/agent/settings.json" ]; then
    python3 -c '
import json, os, sys, tempfile
src, dst = sys.argv[1], sys.argv[2]
with open(src) as f:
    src_settings = json.load(f)
with open(dst) as f:
    dst_settings = json.load(f)
if not isinstance(dst_settings, dict):
    dst_settings = {}
dst_settings["compaction"] = src_settings.get("compaction", {})
mode = os.stat(dst).st_mode & 0o777
fd, tmp = tempfile.mkstemp(prefix="agsot-settings-", dir=os.path.dirname(dst))
try:
    with os.fdopen(fd, "w") as f:
        json.dump(dst_settings, f, indent=2)
        f.write("\n")
    os.chmod(tmp, mode)
    os.replace(tmp, dst)
finally:
    if os.path.exists(tmp):
        os.unlink(tmp)
' "$AGSOT_HOME/src/config/settings.json" "$AGSOT_HOME/agent/settings.json" 2>/dev/null || true
  fi
fi
# Extensions import host-provided packages; expose the runtime's node_modules.
ln -sfn "$AGSOT_HOME/runtime/node_modules" "$AGSOT_HOME/agent/node_modules" 2>/dev/null || true
if [ -d "$AGSOT_HOME/src/config/themes" ]; then
  cp -f "$AGSOT_HOME/src/config/themes/"* "$AGSOT_HOME/agent/themes/" 2>/dev/null || true
fi

# Migrate Pi auth/models once, so AGSOT is usable immediately.
if [ ! -f "$AGSOT_HOME/agent/auth.json" ] && [ -f "$HOME/.pi/agent/auth.json" ]; then
  cp "$HOME/.pi/agent/auth.json" "$AGSOT_HOME/agent/auth.json"
  chmod 600 "$AGSOT_HOME/agent/auth.json"
  say "Imported existing Pi provider credentials."
fi

# MCP config: rewrite local package commands to the AGSOT install.
if [ -f "$AGSOT_HOME/agent/mcp.json" ]; then
  AGSOT_HOME="$AGSOT_HOME" "$NODE_BIN" - <<'NODE'
const fs=require('fs'), path=require('path');
const home=process.env.AGSOT_HOME;
const f=path.join(home,'agent','mcp.json');
const j=JSON.parse(fs.readFileSync(f,'utf8'));
for (const [name,s] of Object.entries(j.mcpServers||{})) {
  if (s.command && s.command.startsWith('@AGSOT_MCP@')) {
    s.command=s.command.replace('@AGSOT_MCP@', path.join(home,'mcp','node_modules','.bin'));
  }
  if (s.command) s.command=s.command.replaceAll('@AGSOT_HOME@', home);
  if (Array.isArray(s.args)) s.args=s.args.map(a=>String(a).replaceAll('@AGSOT_HOME@',home).replaceAll('@HOME@',process.env.HOME));
  if (s.env) for (const k of Object.keys(s.env)) s.env[k]=String(s.env[k]).replaceAll('@AGSOT_HOME@',home).replaceAll('@HOME@',process.env.HOME);
}
fs.writeFileSync(f,JSON.stringify(j,null,2)+'\n');
NODE
fi

# Repair sessions poisoned by older runtime versions (malformed tool calls).
if [ -f "$AGSOT_HOME/src/scripts/repair-sessions.mjs" ] && [ -d "$AGSOT_HOME/agent/sessions" ]; then
  "$NODE_BIN" "$AGSOT_HOME/src/scripts/repair-sessions.mjs" --fix "$AGSOT_HOME/agent/sessions" || warn "Session repair skipped."
fi

# ---- link launcher ----------------------------------------------------------
mkdir -p "$AGSOT_BIN_DIR"
ln -sf "$AGSOT_HOME/bin/agsot" "$AGSOT_BIN_DIR/agsot"
say "Linked $AGSOT_BIN_DIR/agsot"

# ---- smoke test -------------------------------------------------------------
if "$AGSOT_HOME/bin/agsot" --help >/dev/null 2>&1; then
  say "Runtime smoke test passed."
else
  die "Runtime smoke test failed. Run: $AGSOT_HOME/bin/agsot doctor"
fi

# ---- last-good checkpoint ---------------------------------------------------
mkdir -p "$AGSOT_HOME/state/checkpoints"
CHECKPOINT_TMP="$AGSOT_HOME/state/checkpoints/.last-good.tar.gz.tmp"
CHECKPOINT="$AGSOT_HOME/state/checkpoints/last-good.tar.gz"
rm -f "$CHECKPOINT_TMP"
tar -czf "$CHECKPOINT_TMP" -C "$AGSOT_HOME" \
  agent/settings.json agent/models.json agent/AGENTS.md agent/theme.json \
  agent/extensions agent/agents agent/skills agent/prompts agent/themes \
  config bin 2>/dev/null || true
if [ -s "$CHECKPOINT_TMP" ]; then
  chmod 600 "$CHECKPOINT_TMP"
  mv -f "$CHECKPOINT_TMP" "$CHECKPOINT"
  say "Saved last-good checkpoint."
else
  rm -f "$CHECKPOINT_TMP"
fi

cat <<BANNER

  █████╗  ██████╗ ███████╗ ██████╗ ████████╗
 ██╔══██╗██╔════╝ ██╔════╝██╔═══██╗╚══██╔══╝
 ███████║██║  ███╗███████╗██║   ██║   ██║
 ██╔══██║██║   ██║╚════██║██║   ██║   ██║
 ██║  ██║╚██████╔╝███████║╚██████╔╝   ██║
 ╚═╝  ╚═╝ ╚═════╝ ╚══════╝ ╚═════╝    ╚═╝

  A.G.S.O.T  $(cat "$AGSOT_HOME/src/VERSION" 2>/dev/null || echo 1.3.5)
  Assault Garden Special Operations Toolkit
  Made by 0v3r51ght

  Launch:  agsot
  Status:  agsot status
  Doctor:  agsot doctor

  Add $AGSOT_BIN_DIR to your PATH if needed:
    export PATH="$AGSOT_BIN_DIR:\$PATH"

BANNER
