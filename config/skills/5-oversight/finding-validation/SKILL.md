---
name: finding-validation
description: Use before delivering any finding to verify that it is real, reproducible, in scope, and rated honestly.
---

# Finding Validation (5th Platoon — Oversight Unit)

For every finding, answer:

1. **Evidence** — what exact command/request produced it? Can it be re-run?
2. **Reproduction** — can a second operator reproduce it from the report alone?
3. **Scope** — is the affected asset in scope?
4. **Impact** — what does an attacker actually gain? Prerequisites?
5. **Severity** — CVSS or qualitative, justified by impact, not scanner label.
6. **Confidence** — CONFIRMED / LIKELY / HYPOTHESIS.
7. **Fix** — specific, actionable, and testable.

## Red flags
- Version-only findings.
- Scanner output pasted without validation.
- "Critical" with no demonstrated impact.
- Screenshots without request/response.
- Claims that contradict the raw logs.
- Duplicate findings counted twice.

## Verdict
- PASS: evidence + reproduction + scope + impact.
- PASS WITH CORRECTIONS: fix severity/text.
- FAIL: no evidence or out of scope; remove.

Never let an unsupported claim into the final report.
