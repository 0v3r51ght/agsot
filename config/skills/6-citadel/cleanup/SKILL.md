---
name: cleanup
description: Use at the end of an operation to remove implants, restore changes, close listeners, and leave the target in its original state.
---

# Cleanup (6th Platoon — Citadel Unit)

## Inventory
List everything you created: files, users, services, scheduled tasks, registry
keys, cron jobs, containers, cloud resources, certificates, and listeners.

## Remove
```bash
# Linux
rm -f /tmp/<implant>
crontab -l | grep -v '<marker>' | crontab -
systemctl disable --now <unit>
userdel -r <user>

# Windows
schtasks /delete /tn <name> /f
sc delete <service>
reg delete <key> /f
```

## Verify
- Re-run the discovery command that found the artifact; confirm it is gone.
- Check processes, ports, authorized_keys, sudoers, and startup items.
- Restore config backups and permissions.

## Report
Cleanup table: artifact, location, action, verification, residual risk.
Never delete evidence needed by Oversight; archive and hash first.
