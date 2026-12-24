#!/usr/bin/env bash
# Install a small, reproducible offensive CLI pack without root.
# Made by 0v3r51ght.
set -euo pipefail

ROOT="${AGSOT_PKG_ROOT:-$HOME/.local/opt/pkgroot}"
PACKAGES=(nmap masscan sqlmap gobuster dirb liblinear4)

if ! command -v apt-get >/dev/null 2>&1 || ! command -v dpkg-deb >/dev/null 2>&1; then
  echo "  tools: skipped (Debian apt/dpkg not available)"
  exit 0
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"

echo "  tools: downloading ${PACKAGES[*]}"
if ! apt-get download "${PACKAGES[@]}" >/dev/null 2>&1; then
  echo "  tools: package download failed; keeping existing tools"
  exit 0
fi

mkdir -p "$ROOT"
for deb in ./*.deb; do
  [ -f "$deb" ] || continue
  dpkg-deb -x "$deb" "$ROOT"
done

# nmap links liblinear from the extracted tree on some images.
mkdir -p "$ROOT/usr/lib"
export LD_LIBRARY_PATH="$ROOT/usr/lib/x86_64-linux-gnu:$ROOT/usr/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

for tool in nmap masscan sqlmap gobuster dirb; do
  if [ -x "$ROOT/usr/bin/$tool" ] || [ -x "$ROOT/usr/sbin/$tool" ]; then
    echo "  tools: $tool ready"
  fi
done
