---
name: active-recon
description: Use when authorized to send traffic to a target for host discovery, port scanning, service detection, HTTP probing, and TLS inspection.
---

# Active Recon (2nd Platoon — Scout Unit)

## Host discovery
```bash
nmap -sn -PE -PP -PS22,80,443 10.0.0.0/24 -oA agsot-evidence/<e>/raw/nmap-ping
```

## Ports and services
```bash
nmap -sS -sV -sC -O --version-all -p- --min-rate 1000 <target> -oA agsot-evidence/<e>/raw/nmap-full
nmap -sU --top-ports 100 <target> -oA agsot-evidence/<e>/raw/nmap-udp
```

## HTTP probing
```bash
httpx -l hosts.txt -title -tech-detect -status-code -web-server -o agsot-evidence/<e>/raw/httpx.txt
whatweb -a 3 https://target
curl -skI https://target
```

## TLS
```bash
openssl s_client -connect target:443 -servername target </dev/null 2>/dev/null | openssl x509 -noout -text
```

## Web content
```bash
ffuf -u https://target/FUZZ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -mc 200,204,301,302,307,401,403 -o agsot-evidence/<e>/raw/ffuf.json
gobuster dir -u https://target -w /usr/share/seclists/Discovery/Web-Content/common.txt
```

## Rules
- Match rate to RoE. Start low, increase only if allowed.
- Save raw output with timestamps.
- Do not exploit. Hand anomalies to SpecOps.
- Record every host/port/service in `hosts.csv`.
