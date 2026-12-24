# A.G.S.O.T environment. Sourced by the launcher and by Pi shell commands.
export AGSOT_HOME="${AGSOT_HOME:-$HOME/.agsot}"
export AGSOT_AGENT_DIR="$AGSOT_HOME/agent"
export AGSOT_CODING_AGENT_DIR="$AGSOT_AGENT_DIR"
export AGSOT_CODING_AGENT_SESSION_DIR="$AGSOT_AGENT_DIR/sessions"
export AGSOT_VERSION="$(cat "$AGSOT_HOME/src/VERSION" 2>/dev/null || echo 1.0.0)"
export AGSOT_BIN="$AGSOT_HOME/bin/agsot"
export AGSOT_SRC="$AGSOT_HOME/src"

# Toolchain paths. AGSOT's own node wins, then Pi's managed node, then system.
if [ -x "$AGSOT_HOME/node/bin/node" ]; then
  export PATH="$AGSOT_HOME/bin:$AGSOT_HOME/node/bin:$PATH"
else
  export PATH="$AGSOT_HOME/bin:$HOME/.local/share/pi-node/current/bin:$HOME/.local/bin:$PATH"
fi

# Host toolchain used by Citadel Research's lab image. Optional; never fatal.
if [ -f "$HOME/.harness_env.sh" ]; then
  . "$HOME/.harness_env.sh" >/dev/null 2>&1 || true
fi

# Common security tool locations.
export PATH="$HOME/.local/opt/pkgroot/usr/bin:$HOME/.local/opt/pkgroot/usr/sbin:$HOME/go/bin:$HOME/.cargo/bin:$HOME/.venvs/tools/bin:$PATH"
export NMAPDIR="${NMAPDIR:-$HOME/.local/opt/pkgroot/usr/share/nmap}"
export LD_LIBRARY_PATH="$HOME/.local/opt/pkgroot/usr/lib/x86_64-linux-gnu:$HOME/.local/opt/pkgroot/usr/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

# Optional provider keys. /connect writes to auth.json; env vars also work.
: "${REFUSELESS_API_KEY:=}"
: "${AGNES_API_KEY:=}"
export REFUSELESS_API_KEY AGNES_API_KEY

# Keep AGSOT state separate from Pi.
export AI_AGENT="${AI_AGENT:-agsot}"
# AGSOT updates through its own repo, not the Pi release feed.
export PI_SKIP_VERSION_CHECK=1
true
