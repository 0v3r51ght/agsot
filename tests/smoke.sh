#!/usr/bin/env bash
# A.G.S.O.T offline smoke tests. Made by 0v3r51ght.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pass=0
fail=0
NODE_BIN="${NODE_BIN:-$(command -v node 2>/dev/null || true)}"
[ -n "$NODE_BIN" ] || NODE_BIN="$HOME/.local/share/pi-node/current/bin/node"
[ -x "$NODE_BIN" ] || NODE_BIN=node
ok() { printf "  \033[32mPASS\033[0m %s\n" "$*"; pass=$((pass+1)); }
bad() { printf "  \033[31mFAIL\033[0m %s\n" "$*"; fail=$((fail+1)); }
check() { if eval "$2" >/dev/null 2>&1; then ok "$1"; else bad "$1"; fi; }

echo "AGSOT SMOKE TESTS"
check "VERSION is 1.3.3" "[ \"\$(cat '$ROOT/VERSION')\" = 1.3.3 ]"
check "package version matches VERSION" "python3 -c 'import json,sys;assert json.load(open(sys.argv[1]))[\"version\"]==open(sys.argv[2]).read().strip()' '$ROOT/package.json' '$ROOT/VERSION'"
check "installer syntax" "bash -n '$ROOT/install.sh'"
for f in "$ROOT"/bin/agsot*; do
  check "syntax: $(basename "$f")" "bash -n '$f'"
done
check "patch script syntax" "$NODE_BIN --check '$ROOT/scripts/patch-runtime.mjs'"
check "repair script syntax" "$NODE_BIN --check '$ROOT/scripts/repair-sessions.mjs'"
check "runtime guard test syntax" "$NODE_BIN --check '$ROOT/tests/runtime-guard.test.mjs'"
check "runtime models test syntax" "$NODE_BIN --check '$ROOT/tests/runtime-models.test.mjs'"
check "runtime auth test syntax" "$NODE_BIN --check '$ROOT/tests/runtime-auth.test.mjs'"
check "runtime platoons test syntax" "$NODE_BIN --check '$ROOT/tests/runtime-platoons.test.mjs'"
check "blackops helper syntax" "$NODE_BIN --check '$ROOT/config/extensions/agsot-blackops-lib.mjs'"
check "blackops test syntax" "$NODE_BIN --check '$ROOT/tests/blackops.test.mjs'"
check "agsot-repair executable" "[ -x '$ROOT/bin/agsot-repair' ]"
check "settings.json parses" "python3 -c 'import json,sys;json.load(open(sys.argv[1]))' '$ROOT/config/settings.json'"
check "models.json parses" "python3 -c 'import json,sys;json.load(open(sys.argv[1]))' '$ROOT/config/models.json'"
check "mcp.json parses" "python3 -c 'import json,sys;json.load(open(sys.argv[1]))' '$ROOT/config/mcp.json'"
check "provider catalog present" "python3 -c 'import json,sys;d=json.load(open(sys.argv[1]));assert len(d[\"providers\"]) >= 1' '$ROOT/config/models.json'"
check "OpenAI-compatible provider present" "python3 -c 'import json,sys;d=json.load(open(sys.argv[1]));assert any(p.get(\"api\") == \"openai-completions\" for p in d[\"providers\"].values())' '$ROOT/config/models.json'"
check "exactly six agents" "[ \"\$(find '$ROOT/config/agents' -maxdepth 1 -name '*.md' | wc -l)\" = 6 ]"
check "at least 35 skills" "[ \"\$(find '$ROOT/config/skills' -name SKILL.md | wc -l)\" -ge 35 ]"
check "platoon registry extension" "grep -q agsot_platoons '$ROOT/config/extensions/agsot-platoons.ts'"
check "plain-language footer" "grep -q 'Context:' '$ROOT/config/extensions/agsot-branding.ts'"
check "last-good checkpoint in installer" "grep -q 'last-good.tar.gz' '$ROOT/install.sh'"
check "last-good restore in doctor" "grep -q 'restoring last-good checkpoint' '$ROOT/bin/agsot-doctor'"
check "README has Citadel Research" "grep -q 'Citadel Research' '$ROOT/README.md'"
check "README has no runtime-project mention" "! grep -qi 'pi agent' '$ROOT/README.md'"
check "LICENSE is CC BY 4.0" "grep -q 'Attribution 4.0 International' '$ROOT/LICENSE'"
check "HexStrike MCP configured" "grep -q 'agsot-hexstrike-mcp' '$ROOT/config/mcp.json'"
check "HexStrike documented" "grep -qi 'HexStrike' '$ROOT/README.md'"
check "tool pack script" "[ -x '$ROOT/scripts/install-tools.sh' ]"
check "dynamic model discovery extension" "grep -q 'refreshModels' '$ROOT/config/extensions/agsot-models.ts'"
check "model pricing parsed by extension" "grep -q 'pricingFrom' '$ROOT/config/extensions/agsot-models.ts' && grep -q 'agsotBilling' '$ROOT/config/extensions/agsot-models.ts'"
check "session auto-naming" "grep -q 'before_agent_start' '$ROOT/config/extensions/agsot-session-commands.ts' && grep -q 'titleFrom' '$ROOT/config/extensions/agsot-session-commands.ts'"
check "README documents live model discovery" "grep -q 'v1/models' '$ROOT/README.md' && grep -qi 'name themselves' '$ROOT/README.md'"
check "custom endpoint flow in runtime patch" "grep -q 'AGSOT_CUSTOM_ENDPOINT_V1' '$ROOT/scripts/patch-runtime.mjs' && grep -q 'startCustomEndpointFlow' '$ROOT/scripts/patch-runtime.mjs'"
check "README documents custom endpoint" "grep -q 'Add a custom endpoint' '$ROOT/README.md'"
check "malformed tool-call stream guard in runtime patch" "grep -q 'AGSOT_TOOLCALL_GUARD_V1_OPENAI' '$ROOT/scripts/patch-runtime.mjs' && grep -q 'invalid_tool_call' '$ROOT/scripts/patch-runtime.mjs'"
check "malformed tool-call replay guard in runtime patch" "grep -q 'AGSOT_TOOLCALL_GUARD_V1_TRANSFORM' '$ROOT/scripts/patch-runtime.mjs'"
check "session repair documented and routed" "grep -q 'agsot repair' '$ROOT/README.md' && grep -q 'repair)' '$ROOT/bin/agsot' && grep -q 'repair-sessions.mjs' '$ROOT/install.sh' && grep -q 'repair-sessions.mjs' '$ROOT/bin/agsot-doctor'"
check "runtime guard markers in doctor" "grep -q 'AGSOT_TOOLCALL_GUARD_V1_OPENAI' '$ROOT/bin/agsot-doctor' && grep -q 'session history' '$ROOT/bin/agsot-doctor'"
check "model billing markers in runtime patch" "grep -q 'AGSOT_MODEL_BILLING_V1_LIST' '$ROOT/scripts/patch-runtime.mjs' && grep -q 'AGSOT_MODEL_BILLING_V1_SELECTOR' '$ROOT/scripts/patch-runtime.mjs' && grep -q 'AGSOT_MODEL_BILLING_FILTER_V1' '$ROOT/scripts/patch-runtime.mjs'"
check "model billing markers in doctor" "grep -q 'AGSOT_MODEL_BILLING_V1_LIST' '$ROOT/bin/agsot-doctor' && grep -q 'AGSOT_MODEL_BILLING_V1_SELECTOR' '$ROOT/bin/agsot-doctor' && grep -q 'AGSOT_MODEL_BILLING_FILTER_V1' '$ROOT/bin/agsot-doctor'"
check "blank API key disconnect markers in runtime patch" "grep -q 'AGSOT_EMPTY_KEY_DISCONNECT_V1' '$ROOT/scripts/patch-runtime.mjs' && grep -q 'AGSOT_EMPTY_API_KEY' '$ROOT/scripts/patch-runtime.mjs'"
check "blank API key disconnect markers in doctor" "grep -q 'AGSOT_EMPTY_KEY_DISCONNECT_V1' '$ROOT/bin/agsot-doctor'"
check "README documents blank key disconnect" "grep -qi 'blank API key' '$ROOT/README.md' && grep -qi 'disconnect' '$ROOT/README.md'"
check "README documents FREE/PAID billing" "grep -q 'FREE' '$ROOT/README.md' && grep -q 'PAID' '$ROOT/README.md' && grep -q 'agsot --list-models' '$ROOT/README.md'"
check "blackops extension registers tool" "grep -q 'agsot_blackops' '$ROOT/config/extensions/agsot-blackops.ts' && grep -q 'agsot-blackops-lib.mjs' '$ROOT/config/extensions/agsot-blackops.ts'"
check "blackops helper installed on update" "grep -q 'agsot-blackops-lib.mjs' '$ROOT/install.sh'"
check "blackops skill registered" "grep -q 'arbitrary-operations' '$ROOT/config/extensions/agsot-platoons.ts' && [ -f '$ROOT/config/skills/4-blackops/arbitrary-operations/SKILL.md' ]"
check "README documents arbitrary operations" "grep -q 'agsot_blackops' '$ROOT/README.md' && grep -q 'arbitrary-operations' '$ROOT/README.md'"
check "platoon gate extension enforces registry and dispatch" "grep -q 'tool_call' '$ROOT/config/extensions/agsot-platoon-guard.ts' && grep -q 'PLATOON GATE ACTIVE' '$ROOT/config/extensions/agsot-platoon-guard.ts' && grep -q 'PLATOON GATE INACTIVE' '$ROOT/config/extensions/agsot-platoon-guard.ts' && grep -q 'isOperationalPrompt' '$ROOT/config/extensions/agsot-platoon-guard.ts' && grep -q 'platoonsConsulted' '$ROOT/config/extensions/agsot-platoon-guard.ts' && grep -q 'platoonDispatched' '$ROOT/config/extensions/agsot-platoon-guard.ts'"
check "subagent marks child platoon processes internal" "grep -q 'AGSOT_PLATOON_INTERNAL' '$ROOT/config/extensions/agsot-subagent/index.ts'"
check "AGENTS.md scopes platoon routing to operational turns" "grep -q 'operational' '$ROOT/config/AGENTS.md' && grep -q 'user turns' '$ROOT/config/AGENTS.md' && grep -q 'should not be used when they are not needed' '$ROOT/config/AGENTS.md' && ! grep -q 'either do it yourself' '$ROOT/config/AGENTS.md'"
check "subagent label clarifies platoon runner" "grep -q 'label: \"Platoon dispatch\"' '$ROOT/config/extensions/agsot-subagent/index.ts' && grep -q 'Platoons are the units' '$ROOT/config/extensions/agsot-platoons.ts'"
check "README documents runtime platoon gate" "grep -qi 'runtime gate' '$ROOT/README.md' && grep -q 'operational turn' '$ROOT/README.md' && grep -q 'agsot-platoon-guard' '$ROOT/docs/ARCHITECTURE.md'"
check "updater refreshes AGENTS.md prompt" "grep -q 'src/config/AGENTS.md\" \"\$AGSOT_HOME/agent/AGENTS.md' '$ROOT/install.sh'"
check "HexStrike log rotation" "grep -q 'rotate_log' '$ROOT/bin/agsot-hexstrike'"
check "updater uses atomic installer source swap" "! grep -q 'cp -a.*src' '$ROOT/bin/agsot-update' && grep -q 'install.sh' '$ROOT/bin/agsot-update'"

echo
echo "Result: $pass passed, $fail failed"
[ "$fail" = 0 ]
