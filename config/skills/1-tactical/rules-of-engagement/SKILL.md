---
name: rules-of-engagement
description: Use when an operation needs boundaries for allowed techniques, noise, data handling, safety, and escalation before offensive actions begin.
---

# Rules of Engagement (1st Platoon — Tactical Unit)

## Define
- **Allowed** techniques: recon, vuln scanning, exploitation, privesc, lateral, C2, exfil.
- **Forbidden** techniques: DoS, destructive writes, ransomware, supply-chain, third-party pivots.
- **Noise budget**: passive only / low-and-slow / normal / aggressive.
- **Data rules**: what may be read, copied, stored, encrypted, or destroyed.
- **Credential rules**: storage location, rotation, and reporting.
- **Time window** and blackout periods.
- **Emergency stop** and contact.

## Default safety posture
- No destructive payloads without explicit written instruction.
- No persistence without explicit instruction and a cleanup plan.
- No exfiltration of real user data; use a canary file unless told otherwise.
- No testing of third-party infrastructure discovered mid-operation.
- Stop if you encounter safety-critical, medical, or OT systems.

## Escalation
Pause and ask the operator when:
- A host is outside the listed scope.
- Exploitation could cause outage or data loss.
- You find evidence of a real, ongoing compromise.
- Credentials belong to a real person and are not needed for the objective.

## Record
Write the RoE into `agsot-evidence/<engagement>/roe.md` before phase 2.
