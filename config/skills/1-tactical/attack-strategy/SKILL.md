---
name: attack-strategy
description: Use when choosing an attack path from recon and validated findings, including kill-chain mapping, prioritization, and fallback plans.
---

# Attack Strategy (1st Platoon — Tactical Unit)

## Inputs
Scout asset map, SpecOps validated findings, Citadel OPSEC constraints, objective.

## Build the chain
1. **Initial access** — exposed service, phishing, valid account, supply chain, physical.
2. **Execution** — payload, script, scheduled task, container, CI/CD.
3. **Persistence** — only if required; prefer none.
4. **Privilege escalation** — local admin/SYSTEM/root/cloud role.
5. **Credential access** — memory, files, registry, cloud metadata, secrets.
6. **Discovery** — internal network, trusts, shares, sessions.
7. **Lateral movement** — WinRM/SMB/WMI/SSH/RDP/cloud APIs.
8. **Collection/exfil** — objective-driven, minimum data.
9. **Impact** — only if explicitly requested.

## Prioritize
| Path | Prereqs | Confidence | Noise | Impact | Cleanup |
|---|---|---|---|---|---|

Pick the path with the highest confidence and lowest noise that meets the
objective. Keep a fallback for every step.

## Validate before executing
- Does SpecOps have CONFIRMED evidence for each prerequisite?
- Is every target in scope?
- Is cleanup possible?
- What will defenders see?

## Output
One-page chain with exact commands, expected evidence, abort criteria, and
fallback. Hand it to BlackOps only after Oversight signs off on evidence.
