---
name: opsec
description: Use throughout an operation to protect the operator, infrastructure, credentials, and evidence from exposure or attribution.
---

# OPSEC (6th Platoon — Citadel Unit)

## Operator
- Use authorized infrastructure, not your home IP, for active testing.
- Separate identities, browsers, and SSH keys per engagement.
- Never paste secrets into chat, tickets, or reports.
- Keep evidence encrypted at rest; permissions 0600.

## Infrastructure
- Dedicated VPS/redirector per engagement; rotate after.
- TLS everywhere; no self-signed certs on long-haul C2 if avoidable.
- Minimal open ports; firewall to operator IP.
- No reused domains, passwords, or payload hashes.

## Communications
- Signal/Matrix/PGP for sensitive coordination if available.
- Verify fingerprints out of band.
- Assume logs are retained; write accordingly.

## Local harness
- Check `agsot status` for unexpected processes.
- Review `~/.agsot/agent/auth.json` permissions.
- Review MCP servers in `/mcp`.
- Do not install untrusted extensions or run untrusted binaries on the host.

## Before delivery
- Remove credentials from notes.
- Verify no real user data left in artifacts.
- Confirm cleanup and close listeners.
