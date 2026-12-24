---
name: passive-recon
description: 'Use when mapping a target without touching it directly: WHOIS, DNS, certificate transparency, OSINT, archives, code leaks, and metadata.'
---

# Passive Recon (2nd Platoon — Scout Unit)

## DNS and domains
```bash
dig +short A example.com
dig +short MX example.com
dig +short TXT example.com
dig +short NS example.com
whois example.com
```
Certificate transparency:
```bash
curl -s 'https://crt.sh/?q=%25.example.com&output=json' | jq -r '.[].name_value' | sort -u
```

## Subdomains without brute force
- crt.sh, VirusTotal, Shodan, Censys, SecurityTrails (API keys).
- Search engine dorks: `site:example.com -www`, `site:*.example.com`.
- GitHub: `org:example`, `"example.com" password`, `"example.com" api_key`.
- Archive: `https://web.archive.org/cdx/search/cdx?url=example.com/*&output=json`.

## Metadata
```bash
exiftool -a -u -g1 file.pdf
strings -n 8 file.bin | head -100
```

## Output
- Domains/subdomains, IPs, ASNs, mail providers, cloud origins.
- Technologies, employee identities, emails, leaked repos.
- Every item with source URL and retrieval time.

## Rules
Passive means no packets to the target. Use third-party datasets and caches.
Save raw JSON/HTML under `agsot-evidence/<engagement>/raw/passive/`.
