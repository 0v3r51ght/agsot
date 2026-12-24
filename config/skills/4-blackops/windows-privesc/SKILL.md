---
name: windows-privesc
description: Use when escalating privileges on an authorized Windows host from a user shell to Administrator/SYSTEM.
---

# Windows Privilege Escalation (4th Platoon — BlackOps Unit)

## Enumerate
```powershell
whoami /all
systeminfo
wmic service get name,pathname,startmode
Get-Service | Where-Object {$_.StartType -eq 'Auto'}
schtasks /query /fo LIST /v
icacls C:\ /t /c
net localgroup administrators
```

## High-value paths
- Unquoted service paths, weak service permissions, writable binaries.
- AlwaysInstallElevated, writable scheduled tasks, startup folders.
- Stored credentials: `cmdkey /list`, DPAPI, unattended files, registry.
- Token privileges: SeImpersonate/SeAssignPrimaryToken (Potato family),
  SeBackup/SeRestore, SeTakeOwnership, SeDebug.
- AV/EDR misconfig, writable PATH, DLL hijack.
- AD: local admin reuse, GPP, LAPS, Kerberos tickets.

## Tools
```powershell
.\winPEASx64.exe
.\SharpUp.exe audit
.\PowerUp.ps1; Invoke-AllChecks
```

## Rules
Do not break services. Snapshot config before changing. Restore permissions and
files. Prove admin with `whoami /priv` and a protected action.
