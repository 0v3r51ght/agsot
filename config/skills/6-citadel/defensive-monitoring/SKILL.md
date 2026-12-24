---
name: defensive-monitoring
description: Use to understand what defenders see and to build detection rules, telemetry, and blue-team feedback from an operation.
---

# Defensive Monitoring (6th Platoon — Citadel Unit)

## Telemetry
- EDR process/network events, Sysmon, auditd, PowerShell logs.
- Firewall/proxy/DNS logs, authentication logs, cloud trail.
- IDS/NDR signatures for scans, C2, and lateral movement.

## Detection ideas
- `nmap` scan: many SYN/RST, short flows.
- Password spray: many 4625 across users, one source.
- Kerberoast: 4769 with RC4 encryption.
- Lateral: 4624 type 3/10, service creation 7045, WMI 4688.
- C2: periodic beacon jitter, rare domains, TLS JA3/JA4.
- Exfil: large outbound POST/DNS volume.

## Feedback
For each technique, record: what it looks like, the log source, a detection
query, and a false-positive note. Give this to the blue team.

## Rules
Do not disable logging. Do not tamper with evidence. Use this to improve
defenses, not to evade accountability.
