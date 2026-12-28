#!/bin/bash
# Runs on the VPS as root. Adds two small services beside the ones that are there
# and hands them two addresses in Caddy. It replaces nothing: the render server,
# the mini app, the bot, the ladder and their .env files are not touched.
#
#   t27-agent     127.0.0.1:8093  /api/agent/models and /run  the agent of the chat on t27.ai
#   t27-passport  127.0.0.1:8094 or the next free port  /api/passport*   the digital passport, admins only
#                 the same process         /api/agent/keys*  a person's own keys for /mcp, by a signature or a session
#                 the same process         /api/rooms*  chats of several people and agents
#                 the same process         /api/chats   what was made in a chat, kept for its owner
#                 the same process         /api/promo*  the factory of promotion: posts and stories by a plan
#                 the same process         /api/files*  the shelf of files, kept in /var/lib/t27-files
#                 the same process         /api/onboarding/*  where people stand on the welcome road
#   render        127.0.0.1:8090  /live/* /watch/*   the picture of a person's browser
#                 the same process         /mcp  a gate: the render server's tools plus the newer ones
#
# Undo: systemctl disable --now t27-agent t27-passport t27-crew, then put back the copy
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

echo "-- Hermes and DSH"
# A unix socket for the passport's container: no port, no key. The agents stay as they are; this only runs their commands.
install -m 644 "$HERE/crew-gate.py" "$HERE/crew_workshop_gen.py" "$HERE/AGENTS.md" "$A/" || bad "files of the crew"
cat > "$ROOT/etc/systemd/system/t27-crew.service" <<UNIT
[Unit]
Description=The door of app.t27.ai to Hermes and DSH (a unix socket, admins only)
After=network-online.target

[Service]
ExecStart=/usr/bin/python3 $A/crew-gate.py
Restart=always
RestartSec=10
RuntimeDirectory=t27-crew
RuntimeDirectoryPreserve=yes
MemoryMax=1500M
CPUQuota=100%

[Install]
WantedBy=multi-user.target
UNIT
mkdir -p "$ROOT/run/t27-crew"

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
# The files of people: a folder of its own, away from every .env. The service writes there as nobody (65534).
SHELF="$ROOT/var/lib/t27-files"
mkdir -p "$SHELF" && chmod 700 "$SHELF" && { [ -n "$ROOT" ] || chown 65534:65534 "$SHELF"; } || bad "the folder of files"
# The render server's own port inside the docker network.
INNER="$(docker port t27ai-render 2>/dev/null | sed -n 's#/tcp -> .*:8090$##p' | head -1)"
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
  --network t27ai-net --env-file $RENDER_ENV -e PASSPORT_PORT=$PORT -e NODE_ENV=production -e RENDER_UPSTREAM=http://t27ai-render:${INNER:-8080} \\
  -p 127.0.0.1:$PORT:$PORT -v $P:/passport:ro -v /run/t27-crew:/run/t27-crew -v $SHELF:/files --read-only --user 65534:65534 \\
  --cap-drop ALL --security-opt no-new-privileges --memory 256m --cpus 0.5 --pids-limit 128 \\
  --entrypoint node t27ai-render:local /passport/passport-server.cjs
ExecStop=/usr/bin/docker stop -t 10 t27-passport

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
for s in t27-crew t27-agent t27-passport; do systemctl enable -q "$s"; systemctl restart "$s"; done
AGENT=no; CREW=no; ROOMS=no; CHATS=no; PROMO=no; FILES=no; INVITE=no; VOICE=no; REPLIES=no; PASS=no; KEYS=no; ROAD=no; MCP=no
up http://127.0.0.1:8093/health && [ "$(code http://127.0.0.1:8093/api/agent/models)" = 200 ] && AGENT=yes || { bad "t27-agent does not answer"; why t27-agent; }
up http://127.0.0.1:$PORT/health && [ "$(code http://127.0.0.1:$PORT/api/passport)" = 401 ] && PASS=yes || { bad "t27-passport does not answer"; why t27-passport; }
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/agent/keys)" = 401 ] && KEYS=yes || bad "the keys of agents stay with the render server"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/onboarding/next)" = 401 ] && ROAD=yes || bad "the welcome road has no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/crew)" = 401 ] && CREW=yes || bad "Hermes and DSH have no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/rooms)" = 401 ] && ROOMS=yes || bad "the chats of teams have no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/chats)" = 401 ] && CHATS=yes || bad "what is made in a chat has no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/promo)" = 401 ] && PROMO=yes || bad "the factory of promotion has no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/files)" = 401 ] && FILES=yes || bad "the shelf of files has no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/invite)" = 401 ] && INVITE=yes || bad "the invitations have no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/voiceover)" = 401 ] && VOICE=yes || bad "the voice has no door"
[ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/api/replies)" = 401 ] && REPLIES=yes || bad "the replies have no door"
# The picture of the browser is the render server's own: an address it does not know is its 404, not a page.
LIVE=no; [ "$(code http://127.0.0.1:8090/live/x/)" = 404 ] && LIVE=yes || bad "the picture of the browser has no door"
# The gate must answer exactly as the server behind it, with a key and without one.
list() { curl -s -m 20 -X POST -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' "$1" | head -c 200; }
if [ $PASS = yes ] && [ "$(code http://127.0.0.1:$PORT/mcp)" = 200 ] && [ -n "$(list http://127.0.0.1:8090/mcp)" ] && [ "$(list http://127.0.0.1:$PORT/mcp)" = "$(list http://127.0.0.1:8090/mcp)" ]
then MCP=yes; else bad "/mcp stays with the render server"; why t27-passport; fi
# Names only: what a walk through a bot needs.
for n in TELEGRAM_API_ID TELEGRAM_API_HASH; do grep -qE "^(export )?$n=." "$RENDER_ENV" && echo "$n: found" || echo "$n: missing, bot_walk cannot sign in"; done

echo "-- the addresses"
AUTH=no
if [ "$(getent ahostsv4 auth.t27.ai | awk 'NR==1{print $1}')" = "${T27_IP:-130.17.9.230}" ]; then AUTH=yes; fi
cp -p "$CADDY" "$CADDY.t27-new" || { bad "no Caddyfile"; exit 1; }
AGENT=$AGENT CREW=$CREW ROOMS=$ROOMS CHATS=$CHATS PROMO=$PROMO FILES=$FILES INVITE=$INVITE VOICE=$VOICE REPLIES=$REPLIES PASS=$PASS KEYS=$KEYS ROAD=$ROAD MCP=$MCP LIVE=$LIVE PORT=$PORT AUTH=$AUTH python3 "$HERE/caddy-add.py" "$CADDY.t27-new" || { bad "the Caddyfile has a shape this script does not know; it was not changed"; rm -f "$CADDY.t27-new"; exit 1; }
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
# What the two agents answered to the first word.
for i in $(seq 1 45); do [ "$(journalctl -u t27-crew --since "-90s" -o cat --no-pager 2>/dev/null | grep -c '"agent"')" -ge 2 ] && break; sleep 2; done
journalctl -u t27-crew --since "-120s" -o cat --no-pager 2>/dev/null | grep '"agent"' | tail -2 | cut -c1-220
exit $fails
