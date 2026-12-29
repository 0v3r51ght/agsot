/**
 * A.G.S.O.T Runtime Platoon Gate
 *
 * Makes platoon routing mandatory instead of advisory:
 *   1. agsot_platoons must be called in the current user turn.
 *   2. subagent is blocked until the registry has been read.
 *   3. bash, powershell, edit, write, codemode, BlackOps, and MCP tools are
 *      blocked until a platoon subagent has been dispatched successfully.
 *
 * Child platoon processes inherit AGSOT_PLATOON_INTERNAL=1 from the subagent
 * tool and bypass this gate so they can execute their own tools.
 *
 * Made by 0v3r51ght.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const INTERNAL_ENV = "AGSOT_PLATOON_INTERNAL";
const PLATOON_AGENTS = new Set([
  "tactical-planner",
  "scout",
  "specops",
  "blackops",
  "oversight",
  "citadel",
]);
const GATED_TOOLS = new Set([
  "bash",
  "powershell",
  "edit",
  "write",
  "codemode",
  "agsot_blackops",
]);

function isGatedTool(name: string): boolean {
  return GATED_TOOLS.has(name) || name.startsWith("mcp__") || name.startsWith("hexstrike");
}

function dispatchedAgents(input: unknown): string[] {
  if (!input || typeof input !== "object") return [];
  const params = input as Record<string, unknown>;
  const names: string[] = [];
  if (typeof params.agent === "string") names.push(params.agent);
  for (const key of ["tasks", "chain"]) {
    const list = params[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item && typeof item === "object" && typeof (item as { agent?: unknown }).agent === "string") {
        names.push((item as { agent: string }).agent);
      }
    }
  }
  return names;
}

const SYSTEM_REMINDER = [
  "## Runtime platoon gate (enforced)",
  "",
  "PLATOON GATE ACTIVE: At the start of every user turn, call `agsot_platoons`, then dispatch the owning platoon with `subagent`. The runtime blocks `subagent` until `agsot_platoons` is called, and blocks `bash`, `powershell`, `edit`, `write`, `codemode`, `agsot_blackops`, and MCP tools until a platoon subagent succeeds. Delegate operational work to the platoon; do not bypass routing with direct shell.",
].join("\n");

export default function agsotPlatoonGuard(pi: ExtensionAPI) {
  if (process.env[INTERNAL_ENV]) return;

  let platoonsConsulted = false;
  let platoonDispatched = false;

  pi.on("before_agent_start", (event) => {
    platoonsConsulted = false;
    platoonDispatched = false;
    if (event.messageType !== "user") return;
    if (event.systemPrompt.includes("PLATOON GATE ACTIVE")) return;
    return { systemPrompt: `${event.systemPrompt}\n\n${SYSTEM_REMINDER}` };
  });

  pi.on("tool_call", (event) => {
    if (event.toolName === "agsot_platoons") return;

    if (event.toolName === "subagent") {
      if (!platoonsConsulted) {
        return {
          block: true,
          reason: "Blocked by AGSOT platoon gate: call agsot_platoons first to identify the owning platoon, then dispatch that platoon with subagent.",
        };
      }
      return;
    }

    if (!isGatedTool(event.toolName)) return;

    if (!platoonsConsulted) {
      return {
        block: true,
        reason: `Blocked by AGSOT platoon gate: call agsot_platoons first, then dispatch the owning platoon with subagent before using ${event.toolName}.`,
      };
    }

    if (!platoonDispatched) {
      return {
        block: true,
        reason: `Blocked by AGSOT platoon gate: dispatch the owning platoon with subagent (tactical-planner, scout, specops, blackops, oversight, or citadel) before using ${event.toolName}.`,
      };
    }
  });

  pi.on("tool_result", (event) => {
    if (event.isError) return;

    if (event.toolName === "agsot_platoons") {
      platoonsConsulted = true;
      return;
    }

    if (event.toolName !== "subagent") return;
    const details = event.details as { isError?: boolean } | undefined;
    if (details?.isError) return;

    const agents = dispatchedAgents(event.input);
    if (agents.length > 0 && agents.every((agent) => PLATOON_AGENTS.has(agent))) {
      platoonDispatched = true;
    }
  });
}
