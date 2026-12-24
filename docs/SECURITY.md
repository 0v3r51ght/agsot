# Security and authorized use

## Authorized use only

A.G.S.O.T is a professional offensive-security harness. Use it only on systems
you own or have explicit written permission to test. You are responsible for
scope, laws, contracts, and the consequences of every command.

## Credentials

- Provider keys are stored in `~/.agsot/agent/auth.json` with mode `600`.
- The installer imports existing credentials once, only when AGSOT has none.
- `auth.json`, sessions, evidence, and local environment files are ignored by
  git.
- Checkpoints intentionally exclude `auth.json`, sessions, and evidence.
- Never paste keys into prompts, issues, screenshots, or logs.

## OPSEC

The Citadel platoon reviews source exposure, attribution, leaked identity,
unsafe infrastructure, plaintext secrets, shell history, logs, and artifacts.
Before an operation, decide what infrastructure you will use and what you will
clean up. After an operation, review logs and remove only what you are
authorized to remove.

## Data handling

Sessions are JSONL files under `~/.agsot/agent/sessions`. They may contain
target data, credentials, and sensitive findings. Treat them as confidential.
`/purge` deletes all sessions. `agsot uninstall` removes the install.

## Reporting a vulnerability

Do not open a public issue with exploit details or credentials. Contact the
maintainer privately, or open a minimal issue that says a private report is
available. Include the AGSOT version, `agsot doctor` output with secrets
removed, and reproduction steps.
