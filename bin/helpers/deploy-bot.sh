#!/bin/bash
# Deploy @t27ai_bot (t27ai-bot.service on givel-vps) from a commit of this repo.
#
#   tri deploy-bot [ref]        # default HEAD; VPS_SSH_DEST=root@HOST for CI
#   DEPLOY_PREBUILT=1           # CI path: the image tar is already on the VPS
#                               # (built on the runner: docker save | gzip | ssh cat)
#
# The verdict is NOT the shell's: the remote side gathers the facts (context,
# build, health gate loop, menu-button smoke, previous image kept) and the
# compiled spec automation/deploy-gate (deployment/ci-bridge/deploy-gate.mjs
# -> spec/deploy-gate.logic.ts) answers ship_stage + rollback_required.
# Exit 1 is a failed stage or a required rollback, never a silent green.
#
# Pipeline: git archive ref -> slim context (deploy-context.py, ~3 MB) -> scp
# -> docker build on the VPS (classic builder, capped like the house docs:
# DOCKER_BUILDKIT=0 nice -n 19 --memory 3g --cpu-quota 200000) -> tags
# t27ai-bot:<sha> + t27ai-bot:local -> systemctl restart -> /health loop ->
# getChatMenuButton smoke. Measured bottleneck (2026-12-07): the VPS build
# itself (~8.5 min, two npm installs under the cpu quota) -- DEPLOY_PREBUILT
# removes it: CI builds the image on the runner, the host only loads it.
#
# Rollback on the VPS, no rebuild: retag the previous sha to :local and
#   `systemctl restart t27ai-bot` (old images are kept as t27ai-bot:<sha>).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REF="${1:-HEAD}"
DEST="${VPS_SSH_DEST:-givel-vps}"
PREBUILT="${DEPLOY_PREBUILT:-}"
SHA="$(git -C "$ROOT" rev-parse --short=9 "$REF")"
GATE="$ROOT/deployment/ci-bridge/deploy-gate.mjs"

if [ -z "$PREBUILT" ]; then
  CTX="$(mktemp -d)/deploy.tar.gz"
  git -C "$ROOT" archive "$REF" | python3 "$ROOT/bin/helpers/deploy-context.py" "$CTX"
  scp -q "$CTX" "$DEST:/root/deploy-bot-$SHA.tar.gz"
fi

FACTS="$(ssh "$DEST" PREBUILT="$PREBUILT" SHA="$SHA" bash -s <<'REMOTE'
set -u
# DISK GUARD (2026-12-07 ENOSPC lesson: a full disk crash-loops the bot and
# drops postgres into recovery). The pipeline refuses to run under 2 GB free.
FREE_KB="$(df -k / --output=avail | tail -1 | tr -dc 0-9)"
if [ "${FREE_KB:-0}" -lt 2097152 ]; then
  echo "FACTS --context=1 --built=0 --previous-kept=0"
  echo "disk: only ${FREE_KB} kB free, refusing" >&2
  exit 0
fi
OLD_LOCAL_ID="$(docker images -q t27ai-bot:local | head -1)"
CONTEXT_OK=0; BUILT=0
if [ "$PREBUILT" = "1" ]; then
  CONTEXT_OK=1
  if docker load -i "/root/deploy-bot-$SHA.tar.gz" >/dev/null 2>&1; then BUILT=1; fi
  [ "$BUILT" = "1" ] && docker tag "t27ai-bot:$SHA" t27ai-bot:local
else
  rm -rf "/root/deploy-$SHA" && mkdir -p "/root/deploy-$SHA"
  tar -xzf "/root/deploy-bot-$SHA.tar.gz" -C "/root/deploy-$SHA"
  cd "/root/deploy-$SHA"
  # deploy-context.py asserted the required files before shipping the context.
  CONTEXT_OK=1
  if DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 3g --cpu-quota 200000 \
      -t "t27ai-bot:$SHA" -t t27ai-bot:local . > build.log 2>&1; then BUILT=1; fi
fi
GATE=0; GATE_VALUE=0
if [ "$BUILT" = "1" ]; then
  systemctl restart t27ai-bot
  GATE=1  # the probe ran, whatever it answered
  for i in $(seq 1 12); do
    sleep 10
    if curl -sf http://127.0.0.1:8092/health >/dev/null; then GATE_VALUE=1; break; fi
  done
fi
SMOKE=0; SMOKE_VALUE=0
if [ "$GATE_VALUE" = "1" ]; then
  SMOKE=1  # the menu button must point the mini app at the live host, not Railway
  TOKEN="$(grep '^BOT_TOKEN_12=' /opt/t27ai-render/bot.env | cut -d= -f2-)"
  # Telegram serves the menu button with an eventual-consistency lag (measured
  # 2026-12-07: a fresh set read back the old URL for minutes), so the probe
  # retries before it answers 0.
  TRIES=0
  while [ "$TRIES" -lt 3 ]; do
    # The probe reads the CLOUD's view of the menu button on purpose
    # (eventual-consistency smoke above); read-only getChatMenuButton
    # opens no update session.
    # telegram-api-root-ok
    if curl -s "https://api.telegram.org/bot$TOKEN/getChatMenuButton" \
        | grep -q 'app\.t27\.ai'; then SMOKE_VALUE=1; break; fi
    TRIES=$((TRIES + 1)); sleep 5
  done
fi
NEW_LOCAL_ID="$(docker images -q t27ai-bot:local | head -1)"
OTHERS="$(docker images -q t27ai-bot | grep -cv "^${NEW_LOCAL_ID:-$OLD_LOCAL_ID}$")"
PREV_KEPT=0; [ "${OTHERS:-0}" -gt 0 ] && PREV_KEPT=1
# Disk hygiene: the shipped image tar and the old bot images are not kept
# beyond the rollback horizon (the two newest tags + :local stay).
rm -f "/root/deploy-bot-$SHA.tar.gz"
KEEP="$(docker images --format '{{.ID}}' t27ai-bot | head -2 | sort -u)"
docker images --format '{{.ID}}' t27ai-bot | grep -vFf <(echo "$KEEP") | xargs -r docker rmi >/dev/null 2>&1
echo "FACTS --context=$CONTEXT_OK --built=$BUILT --gate=$GATE --gate-value=$GATE_VALUE --smoke=$SMOKE --smoke-value=$SMOKE_VALUE --previous-kept=$PREV_KEPT"
REMOTE
)"

# The compiled spec answers; the shell only passes the facts through.
# shellcheck disable=SC2086
node "$GATE" ${FACTS#FACTS}
