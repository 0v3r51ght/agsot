---
name: reverse-engineering
description: Use when analyzing binaries, firmware, mobile apps, or obfuscated code to understand behavior and find vulnerabilities.
---

# Reverse Engineering (4th Platoon — BlackOps Unit)

## Triage
```bash
file sample; sha256sum sample
strings -n 6 sample | head -200
rabin2 -I sample
checksec --file=sample
```

## Static
```bash
r2 -A sample
# aaa; afl; pdf @ main; iz; izz
ghidraRun
objdump -d -M intel sample | less
```

## Dynamic
```bash
ltrace ./sample
strace -f -s 200 ./sample
gdb -q ./sample
```

## Mobile/firmware
```bash
apktool d app.apk
jadx-gui app.apk
binwalk -e firmware.bin
```

## Rules
Analyze in an isolated VM. Do not execute untrusted samples on the operator
host. Record hashes and IOCs. Focus on the objective, not a full decompilation.
