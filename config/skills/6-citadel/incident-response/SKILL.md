---
name: incident-response
description: Use when the operator encounters a real compromise, safety issue, or unintended impact during an operation.
---

# Incident Response (6th Platoon — Citadel Unit)

## Stop
- Stop offensive actions.
- Preserve state; do not reboot or wipe.
- Notify the operator and, if required, the client contact.

## Triage
1. What happened, when, on which host?
2. Is it caused by our action or a pre-existing compromise?
3. Is data/safety at risk?
4. What is the blast radius?

## Contain
- Isolate the host (network ACL, not power-off) if authorized.
- Revoke leaked credentials.
- Close listeners and remove implants only after evidence capture.

## Evidence
- Capture memory/disk if possible, logs, network connections, and timestamps.
- Hash and store securely; chain of custody.

## Recover
- Restore from known-good backup.
- Patch the root cause.
- Monitor for recurrence.

## Report
Timeline, root cause, impact, actions, lessons, and prevention.
