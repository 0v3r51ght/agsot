/**
 * A.G.S.O.T Platoon Registry
 *
 * Gives the model an explicit, callable map of the six Assault Garden
 * platoons: their roles, owning agents, skills, MCP support, and hand-off
 * rules. On operational user turns the runtime platoon gate requires this
 * registry to be read first, then blocks operational tools until all six
 * platoons have been dispatched with the subagent runner. Platoons are not
 * separate binaries; non-operational turns are ungated and platoons are optional.
 *
 * Made by 0v3r51ght.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const PLATOONS = [
  {
    id: 1,
    name: "1st Platoon — Tactical Unit",
    callsign: "Tactical",
    role: "Planning, scope, rules of engagement, attack strategy, success criteria.",
    agent: "tactical-planner",
    skills: ["engagement-planning", "rules-of-engagement", "attack-strategy", "finding-validation"],
    when: "First contact, ambiguous scope, engagement plan, or when the operation needs re-planning.",
  },
  {
    id: 2,
    name: "2nd Platoon — Scout Unit",
    callsign: "Scout",
    role: "Passive/active reconnaissance, OSINT, enumeration, network and system mapping.",
    agent: "scout",
    skills: ["passive-recon", "active-recon", "osint", "network-mapping", "cloud-recon", "ad-enumeration"],
    when: "Target is unknown or under-mapped; collect hosts, ports, services, identities, and relationships.",
  },
  {
    id: 3,
    name: "3rd Platoon — SpecOps Unit",
    callsign: "SpecOps",
    role: "Investigate Scout findings, validate vulnerabilities, focused penetration testing.",
    agent: "specops",
    skills: ["web-app-pentest", "api-security", "network-pentest", "vulnerability-validation", "cloud-pentest", "container-pentest"],
    when: "A finding must be confirmed, reproduced, or turned into a reliable exploitation path.",
  },
  {
    id: 4,
    name: "4th Platoon — BlackOps Unit",
    callsign: "BlackOps",
    role: "Exploitation, privilege escalation, lateral movement, C2, payloads, credential access, exfiltration, crypto attacks.",
    agent: "blackops",
    skills: ["exploitation", "payload-development", "linux-privesc", "windows-privesc", "lateral-movement", "c2", "credential-access", "data-exfiltration", "crypto-attacks", "binary-exploitation", "reverse-engineering", "arbitrary-operations"],
    when: "A validated target path exists and the operator asked for offensive action.",
  },
  {
    id: 5,
    name: "5th Platoon — Oversight Unit",
    callsign: "Oversight",
    role: "Verify facts, catch hallucinations, enforce evidence and scope, audit the report.",
    agent: "oversight",
    skills: ["finding-validation", "evidence-integrity", "report-writing"],
    when: "Before any finding is reported, when evidence is thin, or when the work may have drifted from the objective.",
  },
  {
    id: 6,
    name: "6th Platoon — Citadel Unit",
    callsign: "Citadel",
    role: "Defend the operator, OPSEC, secure communications, cleanup, hardening, incident response.",
    agent: "citadel",
    skills: ["opsec", "secure-comms", "cleanup", "defensive-monitoring", "incident-response"],
    when: "Before, during, and after an operation: OPSEC review, credential handling, logs, cleanup, defender impact.",
  },
] as const;

const REGISTRY_TEXT = [
  "A.G.S.O.T PLATOON REGISTRY",
  "Runtime-enforced on operational user turns: read this registry first, then dispatch ALL SIX platoons with the subagent tool (the isolated-session runner).",
  "On an operational turn the subagent tool is blocked until this registry is read, and bash, powershell, edit, write, codemode, agsot_blackops, and MCP tools stay blocked until all six platoons have succeeded.",
  "Use parallel or chain mode so every unit contributes. Let the platoons perform the work and use their skills, extension tools, MCP servers, and plugins; do not bypass routing with direct shell.",
  "Non-operational turns are ungated; use platoons only when genuinely needed. Platoons are the units; subagent is only the runner tool.",
  "",
  ...PLATOONS.map((p) => [
    `${p.name} (${p.callsign})`,
    `  Agent: ${p.agent}`,
    `  Role: ${p.role}`,
    `  Skills: ${p.skills.join(", ")}`,
    `  Dispatch when: ${p.when}`,
  ].join("\n")),
  "",
  "Default engagement flow: Tactical -> Scout -> SpecOps -> BlackOps -> Oversight -> Citadel.",
  "Parallelize independent Scout/SpecOps tasks; chain dependent phases with {previous}.",
].join("\n");

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "agsot_platoons",
    label: "Platoon registry",
    description:
      "First call on operational user turns; optional on non-operational turns. List AGSOT's six platoons with their roles, owning agents, skills, and dispatch rules. On operational turns the runtime blocks subagent until this registry is consulted and blocks operational tools until all six platoons are dispatched.",
    parameters: Type.Object({}),
    async execute() {
      return {
        content: [{ type: "text", text: REGISTRY_TEXT }],
        details: { platoons: PLATOONS },
      };
    },
  });
}
