---
name: ad-attacks
description: 'Use when validating Active Directory attack paths: Kerberos abuse, ACLs, delegation, ADCS, GPO, and credential exposure.'
---

# AD Attacks Validation (3rd Platoon — SpecOps Unit)

## Enumerate paths
```bash
bloodhound-python -u user -p pass -d DOMAIN -ns DC -c All
nxc ldap DC -u user -p pass --bloodhound --collection All
```

## Validate
- **Kerberoast**: request SPN ticket, crack offline, prove one account.
- **AS-REP roast**: account without preauth.
- **ACL**: GenericAll/WriteDACL/ForceChangePassword on a controlled target.
- **Delegation**: unconstrained/constrained/RBCD path.
- **ADCS**: ESC1/ESC8 template misconfig; request a cert for a controlled user.
- **GPO**: write access to a GPO linked to a target OU.
- **Credentials**: shares, scripts, GPP cpassword, LAPS read.

## Rules
Do not lock out real users. Check lockout policy first. Do not change passwords
for accounts you do not own. Prove with the smallest possible action.

## Evidence
BloodHound path, ticket hash (redacted), ACL edge, cert template, command output.
