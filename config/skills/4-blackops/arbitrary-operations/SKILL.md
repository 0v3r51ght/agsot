---
name: arbitrary-operations
description: Use when you need quick blackhat-style payloads, exfil encoding, wallet/key scanning, or credential loot extraction from arbitrary input.
---

# Arbitrary Operations (4th Platoon — BlackOps Unit)

Use the `agsot_blackops` tool for fast offline generators and analysis. It does
not make network calls or execute payloads; run returned commands yourself
within the authorized scope.

## Reverse shells

`operation: "reverse_shell"` with `host`, `port`, `shellType`, and optional
`encoding`.

- Shell types: `bash`, `sh`, `nc`, `ncat`, `socat`, `python3`, `perl`, `php`,
  `ruby`, `powershell`, `node`.
- Encodings: `raw`, `base64`, `base64url`, `url`. PowerShell supports `raw`
  and UTF-16LE base64 `-EncodedCommand`; base64url/url are rejected rather
  than emitting a broken PowerShell runner. `sh` uses an nc+FIFO payload,
  not bash-only `/dev/tcp`.
- Returns the payload, listener (`nc -lvnp <port>`), runner, and a note.
- Start a listener before triggering the payload. Test in a lab first.

## Webshells

`operation: "webshell"` with `webshell` (`php`, `jsp`, `asp`, `aspx`) and
optional `parameter` (default `cmd`). Returns a minimal one-liner and usage.

## Exfil encoding

`operation: "exfil_encode"` with `input`, `method`, optional `key` (for
`xor-base64`), and optional `chunkSize` (default 76).

- Methods: `base64`, `base64url`, `hex`, `gzip-base64`, `xor-base64`, `url`.
- Returns encoded data, numbered chunks, count, and the decode hint.
- Use `xor-base64` only with a per-engagement key; keep the key out of logs.

## Wallet and key scan

`operation: "wallet_scan"` with `input` (dump, page text, config, transcript).

- Verifies BTC Base58Check (P2PKH/P2SH), bech32/bech32m, WIF, xprv/xpub checksums.
- Detects ETH format and 32-byte Solana public keys.
- Reports invalid bech32 candidates; ETH EIP-55 checksum is not verified offline.
- Treat any discovered private key/WIF as sensitive loot: store off-report and
  do not print it unless the operator asks.

## Credential loot scan

`operation: "credential_scan"` with `input`. Extracts AWS access key IDs,
GitHub/Slack tokens, JWTs, bearer tokens, private-key blocks, URL credentials,
secret assignments, and emails. Review hits before trusting them; these are
pattern candidates, not proof of validity.

## Rules

- Only act within the authorized scope and on the operator's instruction.
- Record commands, outputs, timestamps, and hashes; never fabricate results.
- Keep a cleanup path for every payload, webshell, or credential file.
