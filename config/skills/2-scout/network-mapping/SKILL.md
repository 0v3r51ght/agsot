---
name: network-mapping
description: Use when you need a graph of hosts, routes, services, shares, and trust relationships across a network.
---

# Network Mapping (2nd Platoon — Scout Unit)

## Reachability
```bash
ip route
traceroute -n <target>
nmap -sn <cidr> -oA raw/discovery
```

## Service matrix
```bash
nmap -sV -p- --open <cidr> -oX raw/services.xml
python3 - <<'PY'
import xml.etree.ElementTree as ET
for h in ET.parse('raw/services.xml').getroot().iter('host'):
    addr=next((a.get('addr') for a in h.iter('address') if a.get('addrtype')=='ipv4'),'?')
    for p in h.iter('port'):
        s=p.find('service')
        print(addr, p.get('portid'), p.get('protocol'), s.get('name') if s is not None else '', s.get('product','') if s is not None else '')
PY
```

## Shares and services
```bash
smbclient -L //<host> -N
enum4linux-ng -A <host>
showmount -e <host>
snmpwalk -v2c -c public <host>
```

## Identity/trust
- DNS zones, AD trusts, Kerberos realms, cloud VPC peering, VPN concentrators.
- Certificate SANs often reveal internal names.

## Output
`hosts.csv` plus a Mermaid graph:
```mermaid
graph LR
  attacker -->|443| web
  web -->|5432| db
  db -->|trust| dc
```
