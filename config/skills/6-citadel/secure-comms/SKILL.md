---
name: secure-comms
description: Use when setting up or reviewing encrypted channels, key handling, and sensitive data transfer for an operation.
---

# Secure Communications (6th Platoon — Citadel Unit)

## Channels
- TLS 1.2+ for all web/API/C2 traffic.
- SSH keys (ed25519) instead of passwords.
- PGP or age for evidence at rest.
- Signal/Matrix for coordination; verify safety numbers.

## Key handling
```bash
ssh-keygen -t ed25519 -a 100 -f ~/.ssh/agsot_<engagement>
age-keygen -o key.txt
age -r <pubkey> -o evidence.tar.gz.age evidence.tar.gz
```

## Checklist
- No keys in shell history (`set +o history` for sensitive commands, or use files).
- No secrets in command-line args visible in `ps`; use env/files with 0600.
- Rotate keys after the engagement.
- Revoke tokens and close sessions.
- Encrypt backups; test restore.

## Rules
Never send credentials over plaintext channels. Never commit keys to git.
