---
name: crypto-attacks
description: Use when analyzing or attacking cryptographic implementations, hashes, tokens, JWT, TLS, keys, and wallet material in an authorized engagement.
---

# Crypto Attacks (4th Platoon — BlackOps Unit)

## Identify
- Hash length/charset, bcrypt/argon2 prefixes, JWT structure.
- Use the `agsot_crypto` tool for identification, entropy, XOR, JWT decode.
- TLS: `openssl s_client`, `testssl.sh`, `sslyze`.

## Common weaknesses
- **Password hashes**: weak/fast hashes, unsalted MD5/SHA1, reused NTLM.
  Crack offline with `hashcat -m <mode> hash.txt wordlist.txt`.
- **JWT**: `alg:none`, weak HMAC secret, `kid` path traversal, algorithm confusion.
  `hashcat -m 16500 jwt.txt wordlist.txt`; `jwt_tool`.
- **XOR/rolling XOR**: known plaintext, frequency analysis, `agsot_crypto xor`.
- **RSA**: small `e`, shared primes, Wiener, faulty padding, reused nonce.
  `RsaCtfTool.py --publickey key.pub --private`.
- **AES**: ECB pattern, nonce reuse, padding oracle, key in config.
- **TLS**: deprecated protocols, weak ciphers, expired/misissued certs.
- **Wallet**: BIP39 passphrase weakness, nonce reuse, exposed keystore.

## Rules
Do not steal funds or keys. Use test wallets. Report the weakness and the fix.
Store recovered secrets encrypted and redact them in reports.

## Output
Primitive, weakness, evidence, impact, fix, and confidence.
