#!/usr/bin/env bash
# Installs or updates the Lichess bot on Ubuntu 24.04 x86-64. Run as root from a checkout:
#   sudo deploy/install.sh v0.6.0
# Works on any provider. It never upgrades the Lichess account or starts the bot on a first install.
set -euo pipefail
TAG="${1:?usage: install.sh vX.Y.Z}"
REPO=Facug03/hemorook
BOT_REV=3049dc984a70ecd98bfd0f397279279165c1da20   # lichess-bot, pinned
HERE="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 1; }
[ "$(uname -m)" = x86_64 ] || { echo "there is only an x86-64 release for Linux" >&2; exit 1; }
for flag in avx2 bmi2; do
  grep -qw "$flag" /proc/cpuinfo || { echo "this CPU lacks $flag" >&2; exit 1; }
done

apt-get update -q
apt-get install -yq git curl python3-venv
id hemorook >/dev/null 2>&1 || useradd --system --home-dir /opt/hemorook --shell /usr/sbin/nologin hemorook
install -d /opt/hemorook/bin
install -d -m 750 -o root -g hemorook /etc/hemorook

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
file="hemorook-$TAG-linux-x86_64.tar.gz"
curl -fsSL -o "$tmp/$file" "https://github.com/$REPO/releases/download/$TAG/$file"
curl -fsSL -o "$tmp/SHA256SUMS" "https://github.com/$REPO/releases/download/$TAG/SHA256SUMS"
(cd "$tmp" && sha256sum --ignore-missing --strict -c SHA256SUMS && tar -xzf "$file")
install -m 755 "$tmp/hemorook" /opt/hemorook/bin/hemorook.new
mv /opt/hemorook/bin/hemorook.new /opt/hemorook/bin/hemorook
/opt/hemorook/bin/hemorook bench 8

[ -d /opt/hemorook/lichess-bot ] || git clone -q https://github.com/lichess-bot-devs/lichess-bot /opt/hemorook/lichess-bot
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0=/opt/hemorook/lichess-bot
git -C /opt/hemorook/lichess-bot fetch -q origin
git -C /opt/hemorook/lichess-bot checkout -q "$BOT_REV"
[ -d /opt/hemorook/venv ] || python3 -m venv /opt/hemorook/venv
/opt/hemorook/venv/bin/pip install -q -r /opt/hemorook/lichess-bot/requirements.txt

if [ ! -f /etc/hemorook/env ]; then
  install -m 640 -o root -g hemorook "$HERE/env.example" /etc/hemorook/env
fi
setting() { sed -n "s/^$1=//p" /etc/hemorook/env | tail -n 1; }
THREADS="$(setting HEMOROOK_THREADS)" HASH="$(setting HEMOROOK_HASH)" \
  /opt/hemorook/venv/bin/python "$HERE/merge_config.py" \
  /opt/hemorook/lichess-bot/config.yml.default "$HERE/overrides.yml" /opt/hemorook/config.yml
chown -R hemorook:hemorook /opt/hemorook/lichess-bot

install -m 644 "$HERE/hemorook.service" /etc/systemd/system/hemorook.service
systemctl daemon-reload
if systemctl is-active -q hemorook; then
  echo "restarting; a game in progress is finished first"
  systemctl restart hemorook
  echo "updated to $TAG and restarted"
else
  echo "installed $TAG. Put the token in /etc/hemorook/env, then: systemctl enable --now hemorook"
fi
