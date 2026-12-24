---
name: osint
description: Use when gathering public intelligence on an organization, person, domain, credential leak, or infrastructure without direct target contact.
---

# OSINT (2nd Platoon — Scout Unit)

## Organization
- WHOIS/RDAP, ASN, subsidiaries, acquisitions.
- Job posts (technology stack), press releases, SEC filings.
- GitHub/GitLab orgs, public repos, commit history, deleted secrets.
- Cloud buckets: `company-name`, `company-backup`, `company-dev`.

## People
- Email pattern inference: `first.last@`, `f.last@`, `first@`.
- Breach data via authorized sources only.
- Social media, conference talks, resumes (technology clues).

## Infrastructure
- Shodan/Censys queries by org, certificate, favicon hash, JARM.
- `https://search.censys.io`, `https://www.shodan.io`.
- DNS history, passive DNS, certificate transparency.

## Leak checks
```bash
trufflehog github --org=example --only-verified
gitleaks detect --source repo --report-format json
```

## Rules
- Do not harass individuals.
- Do not access private data or buy breached credentials.
- Record source URL, timestamp, and confidence for every fact.
- Separate CONFIRMED public fact from inference.
