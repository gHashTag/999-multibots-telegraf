#!/bin/bash
# The sandbox stand: the same image as production, its own container, its own
# env, its own name. No client link leads here.
#
#   VPS_SSH_DEST=vps-fornex bash bin/helpers/staging-sandbox.sh
#
# Why a container and not a word on production: the env of a container is its
# own (`docker inspect` of t27ai-render carries the payment words, t27ai-editor
# carries none), so `PAY_MODE=sandbox` written on THIS container changes nothing
# for a person on app.t27.ai. Measured 2027-01-02: one env line on the render
# container is the whole shop for every client, so the sandbox must live
# beside production, not inside it.
#
# It writes: /opt/t27ai-render-sandbox/.env, the unit t27ai-render-sandbox
# (127.0.0.1:8089), and a Caddy site staging.t27.ai (tls internal, so it works
# before any DNS record). It never touches /opt/t27ai-render/.env, the
# production container, the bot unit, or any secret: the sandbox's env is a
# copy of the production names with the sandbox words set, and the Robokassa
# TEST passwords are the owner's to write.
#
# What the owner still has to do (their zone, not this script's):
#   1. DNS: A record staging.t27.ai -> 130.17.9.230, for Robokassa's answer
#      to reach the stand (ResultUrl is signed into every payment request).
#   2. Robokassa cabinet: test payments on, then the test Password#1/#2 into
#      /opt/t27ai-render-sandbox/.env (ROBOKASSA_PASSWORD_1, ROBOKASSA_PASSWORD_2).
#   3. TON: a testnet address (0Q…/kQ…) -> TON_WALLET_ADDRESS, TON_NETWORK=testnet,
#      TON_PAY_ENABLED=1. The rail refuses a wallet of the other net by the spec.
#   4. Stars: nothing to do and nothing to test -- Telegram has no test payment.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:-givel-vps}"
NAME="staging.t27.ai"
PORT=8089
stage() { printf '\n== [%ss] %s\n' "$SECONDS" "$*"; }
stop() { printf '\nSTOP [%ss]: %s\n' "$SECONDS" "$*"; exit 1; }

cd "$ROOT" || exit 1
command -v git >/dev/null || exit 1
SHA=$(git log -1 --format='%h %s')

stage "the stand (image of $(git log -1 --format=%h), name $NAME, 127.0.0.1:$PORT)"
ssh "$DEST" "bash -s -- '$NAME' '$PORT'" <<'EOSH'
set -uo pipefail
NAME="$1"; PORT="$2"
DIR=/opt/t27ai-render-sandbox
[ -d /opt/t27ai-render ] || { echo "no /opt/t27ai-render"; exit 1; }
mkdir -p "$DIR"
if [ ! -f "$DIR/.env" ]; then
  cp /opt/t27ai-render/.env "$DIR/.env"
  echo "  env copied from the render's file (names identical, values shared)"
fi
# The sandbox words. A name that exists is rewritten in place; a name that does
# not exist is added. Values of the secrets are never printed.
setw() {
  n="$1"; v="$2"
  if grep -qE "^(export )?${n}=" "$DIR/.env"; then
    sed -i -E "s|^(export )?${n}=.*|${n}=${v}|" "$DIR/.env"
  else
    printf '%s=%s\n' "$n" "$v" >> "$DIR/.env"
  fi
}
setw PAY_MODE sandbox
setw PUBLIC_URL "https://${NAME}"
# The test login on Robokassa is the same account with the test_ prefix; the
# test Password#1/#2 are the owner's to write into this file after the cabinet
# is switched to test payments.
prod_login=$(grep -m1 -E '^MERCHANT_LOGIN=' /opt/t27ai-render/.env | cut -d= -f2-)
setw MERCHANT_LOGIN "test_${prod_login}"
setw TON_PAY_ENABLED 0
ss -lntp 2>/dev/null | grep -q "127.0.0.1:${PORT} " && { echo "port ${PORT} is taken"; exit 1; }
cat > /etc/systemd/system/t27ai-render-sandbox.service <<UNIT
[Unit]
Description=t27ai-render sandbox (test money only, staging.t27.ai)
After=docker.service network-online.target
Requires=docker.service

[Service]
Restart=always
RestartSec=10
ExecStartPre=-/usr/bin/docker rm -f t27ai-render-sandbox
ExecStart=/usr/bin/docker run --rm --init --name t27ai-render-sandbox --network t27ai-net --env-file ${DIR}/.env -e PORT=8080 -p 127.0.0.1:${PORT}:8080 --memory 1.5g --memory-swap 1.5g --cpus 1 --health-cmd "wget -qO- http://127.0.0.1:8080/health" --health-interval 30s --health-start-period 120s t27ai-render:local
ExecStop=/usr/bin/docker stop -t 30 t27ai-render-sandbox
TimeoutStartSec=300

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now t27ai-render-sandbox
echo "  unit up, waiting for its port"
code=""
for i in $(seq 40); do
  code=$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/health" 2>/dev/null)
  [ "$code" = "200" ] && break
  sleep 5
done
echo "  sandbox /health: $code"
[ "$code" = "200" ] || { echo "  the stand did not answer; the unit stays, nothing of production moved"; exit 1; }
EOSH
[ $? -eq 0 ] || stop "the stand is not up"

stage "the site $NAME (tls internal, so it answers before any DNS record)"
ssh "$DEST" "bash -s -- '$NAME' '$PORT'" <<'EOSH'
set -uo pipefail
NAME="$1"; PORT="$2"
CF=/etc/caddy/Caddyfile
grep -q "^${NAME} {" "$CF" && { echo "  the site is already there"; exit 0; }
ts=$(date +%Y%m%d-%H%M%S)
cp -a "$CF" "${CF}.bak-${ts}-staging"
awk '/^app\.t27\.ai \{/,/^\}/' "$CF" \
  | sed -E "s|^app\.t27\.ai \{|${NAME} {\n\ttls internal|" \
  | sed -E "s|127\.0\.0\.1:8090|127.0.0.1:${PORT}|g" >> "$CF"
if ! caddy validate --config "$CF" --adapter caddyfile > /tmp/caddy-validate.log 2>&1; then
  cp -a "${CF}.bak-${ts}-staging" "$CF"
  echo "  Caddyfile refused the site, restored the old one"; tail -6 /tmp/caddy-validate.log | sed 's/^/    /'
  exit 1
fi
caddy reload --config "$CF" --adapter caddyfile > /dev/null 2>&1 || systemctl reload caddy
echo "  site added, Caddyfile backup: ${CF}.bak-${ts}-staging"
EOSH
[ $? -eq 0 ] || stop "the site was not added"

stage "what the stand answers (through the box's own resolver, no DNS needed)"
ssh "$DEST" "curl -s -m 12 -k --resolve ${NAME}:443:127.0.0.1 https://${NAME}/api/course/checkout" | head -c 300; echo
ssh "$DEST" "docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' t27ai-render-sandbox" | grep -E '^(PAY_MODE|PAY_ENABLED|ROBOKASSA_TEST_MODE|TON_PAY_ENABLED|TON_NETWORK)=' | sed 's/^/  sandbox: /'
ssh "$DEST" "docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' t27ai-render" | grep -E '^PAY_MODE=' | sed 's/^/  production: /'

stage "the owner's part, in order"
cat <<NOTES
  1. DNS: A record ${NAME} -> 130.17.9.230 (Robokassa's answer must reach the stand).
  2. Robokassa cabinet: test payments on; the test Password#1/#2 into
     /opt/t27ai-render-sandbox/.env on the box (the login line is test_* already).
  3. TON: a testnet address (0Q…/kQ…) -> TON_WALLET_ADDRESS, TON_NETWORK=testnet,
     TON_PAY_ENABLED=1. Stars has no test payment at all (Bot API 7.0).
NOTES

stage "DONE ($(git log -1 --format='%h'): $SHA)"
