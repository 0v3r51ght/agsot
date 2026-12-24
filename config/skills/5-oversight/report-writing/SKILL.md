---
name: report-writing
description: Use when turning an engagement into a clear technical or executive report with evidence, impact, and remediation.
---

# Report Writing (5th Platoon — Oversight Unit)

## Structure
1. Cover: engagement, client, dates, classification, author.
2. Executive summary: 5 bullets, business impact, risk rating.
3. Scope and methodology.
4. Attack narrative / kill chain.
5. Findings table, sorted by severity.
6. Per finding: title, severity, affected asset, evidence, reproduction, impact, remediation, references.
7. Cleanup and current state.
8. Appendix: tools, raw evidence index, hashes.

## Finding template
```markdown
### F-001 — Title
**Severity:** High (CVSS 8.1)
**Asset:** host / URL / account
**Status:** CONFIRMED
**Evidence:** `raw/...`, timestamp, hash
**Reproduction:** 1. ... 2. ...
**Impact:** ...
**Remediation:** ...
**References:** CVE/OWASP
```

## Rules
- Lead with impact, not tool output.
- Redact credentials and personal data.
- Separate confirmed facts from hypotheses.
- Include cleanup status.
- Put the raw evidence index in the appendix, not the body.
