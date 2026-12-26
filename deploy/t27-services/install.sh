#!/bin/bash
# Runs on the VPS as root. Adds two small services beside the ones that are there
# and hands them two addresses in Caddy. It replaces nothing: the render server,
# the mini app, the bot, the ladder and their .env files are not touched.
#
#   t27-agent     127.0.0.1:8093  /api/agent/models and /run  the agent of the chat on t27.ai
#   t27-passport  127.0.0.1:8094 or the next free port  /api/passport*   the digital passport, admins only
#                 the same process         /api/agent/keys*  a person's own keys for /mcp, by a signature or a session
#
# Undo: systemctl disable --now t27-agent t27-passport, then put back the copy
# /etc/caddy/Caddyfile.bak-<date>-t27 and reload caddy.
# No key value is printed; names only.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${T27_ROOT:-}"            # a rehearsal gives another root
CADDY="$ROOT/etc/caddy/Caddyfile"
RENDER_ENV="$ROOT/opt/t27ai-render/.env"
fails=0
bad() { echo "NOT DONE: $*"; fails=1; }
up() { local i; for i in $(seq 1 "${TRIES:-45}"); do curl -fsS -m 5 "$1" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }
# The last lines of a service that did not start, with addresses and long values masked.
why() { journalctl -u "$1" -n 40 --no-pager -o cat 2>/dev/null | sed -E 's#[a-z]+://[^ ]*#<address>#g; s#[A-Za-z0-9_-]{32,}#<value>#g' | sort -u | tail -15; }
code() { curl -s -m 10 -o /dev/null -w '%{http_code}' "$@"; }

echo "-- the agent of the chat"
A="$ROOT/opt/t27-agent"
mkdir -p "$A" && install -m 644 "$HERE/agent-gate.py" "$HERE/gate.json" "$A/" || bad "files of the agent"
# Three names, from the .env files of the t27 services on this server. The first file that has a name wins.
umask 077
: > "$A/.env.new"
for name in NVIDIA_API_KEY REAL_LM_API_KEY GLM_API_KEY; do
  line=""
  for f in "$ROOT"/opt/t27*/.env "$ROOT"/opt/t27*/*.env "$ROOT"/etc/t27*/*.env "$ROOT"/root/t27*/.env; do
    [ -f "$f" ] && [ "$f" != "$A/.env" ] || continue
    line="$(grep -m1 -E "^(export )?$name=." "$f" | sed 's/^export //')"
    [ -n "$line" ] && break
  done
  [ -z "$line" ] && [ -f "$A/.env" ] && line="$(grep -m1 "^$name=." "$A/.env")"
  if [ -n "$line" ]; then printf '%s\n' "$line" >> "$A/.env.new"; echo "$name: found"; else echo "$name: not on this server, its models stay off"; fi
done
unset line
mv "$A/.env.new" "$A/.env" && chmod 600 "$A/.env"
umask 022
cat > "$ROOT/etc/systemd/system/t27-agent.service" <<UNIT
[Unit]
Description=The agent of the chat on t27.ai (loopback, Caddy hands it /api/agent)
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/bin/python3 $A/agent-gate.py
EnvironmentFile=$A/.env
Environment=PORT=8093
Restart=always
RestartSec=5
DynamicUser=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
NoNewPrivileges=yes
MemoryMax=256M
CPUQuota=50%

[Install]
WantedBy=multi-user.target
UNIT

echo "-- the digital passport"
P="$ROOT/opt/t27-passport"
mkdir -p "$P" && install -m 644 "$HERE/passport-server.cjs" "$P/" || bad "files of the passport"
[ -f "$RENDER_ENV" ] || bad "no $RENDER_ENV"
# Its port, chosen once and kept: the first one nobody listens on.
if [ ! -s "$P/port" ]; then
  python3 - > "$P/port" <<'PY'
import socket
for n in range(8094, 8120):
    with socket.socket() as s:
        try:
            s.bind(("127.0.0.1", n))
        except OSError:
            continue
    print(n)
    break
PY
fi
PORT="$(cat "$P/port")"
echo "port $PORT"
cat > "$ROOT/etc/systemd/system/t27-passport.service" <<UNIT
[Unit]
Description=The digital passport of app.t27.ai (beside t27ai-render, Caddy hands it /api/passport)
Requires=docker.service
After=docker.service t27ai-render-db.service network-online.target

[Service]
Restart=always
RestartSec=10
ExecStartPre=-/usr/bin/docker rm -f t27-passport
ExecStart=/usr/bin/docker run --rm --init --name t27-passport \\
  --network t27ai-net --env-file $RENDER_ENV -e PASSPORT_PORT=$PORT -e NODE_ENV=production \\
  -p 127.0.0.1:$PORT:$PORT -v $P:/passport:ro --read-only --user 65534:65534 \\
  --cap-drop ALL --security-opt no-new-privileges --memory 256m --cpus 0.5 --pids-limit 128 \\
  --entrypoint node t27ai-render:local /passport/passport-server.cjs
ExecStop=/usr/bin/docker stop -t 10 t27-passport

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
for s in t27-agent t27-passport; do systemctl enable -q "$s"; systemctl restart "$s"; done
AGENT=no; PASS=no; KEYS=no
up http://127.0.0.1:8093/health && [ "$(code http://127.0.0.1:8093/api/agent/models)" = 200 ] && AGENT=yes || { bad "t27-agent does not answer"; why t27-agent; }
up http://127.0.0.1:$PORT/health && [ "$(code http://127.0.0.1:$PORT/api/passport)" = 401 ] && PASS=yes || { bad "t27-passport does not answer"; why t27-passport; }
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/agent/keys)" = 401 ] && KEYS=yes || bad "the keys of agents stay with the render server"

echo "-- the addresses"
AUTH=no
if [ "$(getent ahostsv4 auth.t27.ai | awk 'NR==1{print $1}')" = "${T27_IP:-130.17.9.230}" ]; then AUTH=yes; fi
cp -p "$CADDY" "$CADDY.t27-new" || { bad "no Caddyfile"; exit 1; }
AGENT=$AGENT PASS=$PASS KEYS=$KEYS PORT=$PORT AUTH=$AUTH python3 "$HERE/caddy-add.py" "$CADDY.t27-new" || { bad "the Caddyfile has a shape this script does not know; it was not changed"; rm -f "$CADDY.t27-new"; exit 1; }
if cmp -s "$CADDY" "$CADDY.t27-new"; then echo "Caddy already has them"; rm -f "$CADDY.t27-new"
else
  BAK="$CADDY.bak-$(date +%Y%m%d-%H%M%S)-t27"
  cp -p "$CADDY" "$BAK"
  if caddy validate --adapter caddyfile --config "$CADDY.t27-new" >/dev/null 2>&1; then
    cat "$CADDY.t27-new" > "$CADDY"
    if systemctl reload caddy; then echo "Caddy reloaded, the previous file is $BAK"
    else cat "$BAK" > "$CADDY"; systemctl reload caddy; bad "Caddy refused, the previous file is back"; fi
  else bad "caddy validate refused the change, Caddy was not touched"; fi
  rm -f "$CADDY.t27-new"
fi
[ "$AUTH" = yes ] || echo "auth.t27.ai has no address yet, so its door was not opened. Add the DNS record and run this again."
exit $fails
