#!/bin/bash
# tri vps: what is wrong on the server, read only. Names of settings, never values.
#   lost names   what stood in an older copy of the render's .env and is gone now
#   units        what systemd calls failed
#   complaints   the most frequent complaints of our services in the last day
set -uo pipefail
for d in givel-vps vps-fornex; do
  ssh -o BatchMode=yes -o ConnectTimeout=15 "$d" true 2>/dev/null && { D="$d"; break; }
done
[ -n "${D:-}" ] || { echo "NOT CHECKED: no way to the server from this machine"; exit 2; }
ssh "$D" bash -s <<'R' | sed -E 's/[0-9]{8,}:[A-Za-z0-9_-]{25,}/<token>/g; s/((TOKEN|KEY|SECRET|PASSWORD|HASH)[A-Z_]*=)[^ "]*/\1<hidden>/Ig; s/\b[A-Fa-f0-9]{32,}\b/<hex>/g; s#[a-z]+://[^ ]*@#<address>@#g'
names() { grep -ohE '^(export )?[A-Za-z_0-9]+=.' "$@" 2>/dev/null | sed -E 's/^export //; s/=.$//' | sort -u; }
cd /opt/t27ai-render || exit 1
echo "== lost names"; comm -23 <(names .env.bak-*) <(names .env) | tr '\n' ' '; echo
echo "== failed units"; systemctl --failed --no-legend --no-pager | head
echo "== disk"; df -h / | tail -1
for u in t27ai-render t27ai-bot t27-passport t27-crew t27-agent; do
  echo "== $u: $(systemctl is-active $u)"
  journalctl -u $u --since "-24h" -o cat --no-pager 2>/dev/null | grep -iE "error|fail|missing|not set|refused|does not exist" \
    | sed -E 's/[0-9]{6,}/N/g' | cut -c1-160 | sort | uniq -c | sort -rn | head -5
done
R
