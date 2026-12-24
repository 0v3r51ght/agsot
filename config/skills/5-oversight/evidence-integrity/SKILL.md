---
name: evidence-integrity
description: Use when collecting, storing, hashing, or presenting operation evidence so findings remain reproducible and tamper-evident.
---

# Evidence Integrity (5th Platoon — Oversight Unit)

## Layout
```
agsot-evidence/<engagement>/
  roe.md
  findings.md
  timeline.md
  hosts.csv
  raw/
  artifacts/
  hashes.sha256
```

## Capture
```bash
mkdir -p agsot-evidence/<e>/{raw,artifacts}
script -q -c '<command>' agsot-evidence/<e>/raw/<name>.log
cp <artifact> agsot-evidence/<e>/artifacts/
sha256sum agsot-evidence/<e>/artifacts/* >> agsot-evidence/<e>/hashes.sha256
```

## Rules
- Raw output first, editing second. Never rewrite raw logs.
- Include the full command, timestamp, host, and operator context.
- Hash artifacts at capture time; re-verify before reporting.
- Redact secrets in copies, keep originals restricted (0600).
- Use UTC timestamps in the timeline.

## Verify
```bash
sha256sum -c agsot-evidence/<e>/hashes.sha256
```

## Tool
Use the `agsot_evidence` tool to initialize the ledger, add findings, and
verify hashes.
