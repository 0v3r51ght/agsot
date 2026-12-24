---
name: linux-privesc
description: Use when escalating privileges on an authorized Linux host from a low-privilege shell to root or another target account.
---

# Linux Privilege Escalation (4th Platoon — BlackOps Unit)

## Enumerate
```bash
id; uname -a; cat /etc/os-release; sudo -l
find / -perm -4000 -type f 2>/dev/null
getcap -r / 2>/dev/null
ls -la /etc/cron* /var/spool/cron 2>/dev/null
ps aux; ss -lntup; mount; env
cat /etc/passwd; ls -la /root 2>/dev/null
```

## High-value paths
- **sudo**: `sudo -l`, GTFOBins, LD_PRELOAD, sudoedit, wildcards.
- **SUID/SGID**: GTFOBins; custom binaries with relative paths.
- **Capabilities**: `cap_setuid`, `cap_dac_read_search`, `cap_sys_admin`.
- **Cron/systemd timers**: writable scripts, PATH, wildcards.
- **Services**: writable unit files, sockets, root-run scripts.
- **Kernel**: version vs known local root (only if safe/authorized).
- **Credentials**: history, configs, SSH keys, cloud metadata, DB creds.
- **Containers**: docker group, mounted socket, privileged caps.

## Tools
```bash
./linpeas.sh -a
./lse.sh -l2
pspy64
```

## Rules
Prefer a reversible method. Do not modify system binaries. Record every change
and its rollback. Prove root with `id` and a read of a root-only file.
