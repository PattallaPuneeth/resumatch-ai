#!/usr/bin/env bash
# One-time preparation of a new Ubuntu server: Docker, swap, web ports, automatic security updates.
#
# Usage: sudo scripts/prod/setup-server.sh
set -euo pipefail
[ "$(id -u)" = "0" ] || { echo "Run with sudo." >&2; exit 1; }
user="${SUDO_USER:-ubuntu}"

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
  sh /tmp/get-docker.sh
fi
usermod -aG docker "$user"

# Swap keeps a short memory peak during a build from killing the app
if [ -z "$(swapon --show)" ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

DEBIAN_FRONTEND=noninteractive apt-get install -y iptables-persistent unattended-upgrades
# Oracle's Ubuntu images reject everything except SSH, even after the port is open in the console
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
done
# Save only the INPUT change: Docker adds its own rules again at every start
if [ -f /etc/iptables/rules.v4 ] && ! grep -q 'dport 443 -j ACCEPT' /etc/iptables/rules.v4; then
  sed -i '0,/^-A INPUT/s//-A INPUT -p tcp -m tcp --dport 80 -j ACCEPT\n-A INPUT -p tcp -m tcp --dport 443 -j ACCEPT\n-A INPUT/' /etc/iptables/rules.v4
fi

echo "Done. Log out and back in once, so '$user' can use Docker."
