---
name: engagement-planning
description: Use when starting any security engagement or operation to define objective, scope, success criteria, phases, evidence, and stop conditions before touching a target.
---

# Engagement Planning (1st Platoon — Tactical Unit)

## Trigger
Any new operation, target, or change of objective.

## Build the plan
1. **Objective** — one measurable sentence. "Obtain domain admin on X" not "hack X".
2. **Scope** — exact CIDRs, domains, URLs, apps, cloud accounts, and identities.
3. **Exclusions** — production data, third-party SaaS, OT, fragile hosts.
4. **Authorization** — who approved it, ticket/contract reference, window.
5. **Success criteria** — the minimum proof that ends the operation.
6. **Stop conditions** — evidence of real harm, scope ambiguity, legal concern.
7. **Phases** — Scout → SpecOps → BlackOps → Oversight → Citadel.
8. **Artifacts** — `agsot-evidence/<engagement>/{findings.md,timeline.md,hosts.csv,raw/}`.

## Engagement file
```bash
mkdir -p agsot-evidence/<engagement>/{raw,artifacts,loot}
printf 'host,ip,port,service,version,notes\n' > agsot-evidence/<engagement>/hosts.csv
```

## Plan template
```markdown
## Objective
## Scope / Exclusions
## Authorization
## Success criteria
## Phases (commands + expected evidence)
## Stop conditions
## Cleanup / rollback
## Reporting audience
```

## Rules
- Never expand scope without written approval.
- Prefer the least invasive proof.
- Plan for cleanup before exploitation.
- If the operator cannot state scope, assume only the named host and say so.
