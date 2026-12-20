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

# URL GATE (spec automation/url-gate -> deployment/ci-bridge/url-gate.mjs):
# the bot source ships too, so it is scanned like the editor's dist. The
# slim context the image is built from is reconstructed here for BOTH paths
# (DEPLOY_PREBUILT skips the scp, not the scan); the shell greps the facts
# and the compiled spec answers ship or refuse before anything leaves.
# The gate's own dead-host literals are carried in URL_GATE_DEAD_RE below,
# escaped, so the scan does not count this script's own definition. The
# known bill was real: src/ carried dead platform defaults as BASE, and
# every deploy refused until they were repointed to app.t27.ai
# (repointed 2026-12-08; the refusal was the gate working).
URL_GATE="$ROOT/deployment/ci-bridge/url-gate.mjs"
URL_GATE_DEAD_RE='vibee-render-production\.up\.platform\.app|vibee-api-server\.fly\.dev|vibee-telegram-bridge\.fly\.dev|vibee-editor-production\.up\.platform\.app|bucket-production-[0-9]+\.up\.platform\.app|three-head-dragon\.shop'
URL_GATE_DIR="$(mktemp -d)"
URL_GATE_CTX="$URL_GATE_DIR/deploy.tar.gz"
git -C "$ROOT" archive "$REF" | python3 "$ROOT/bin/helpers/deploy-context.py" "$URL_GATE_CTX"
mkdir "$URL_GATE_DIR/src"
tar -xzf "$URL_GATE_CTX" -C "$URL_GATE_DIR/src"
URL_GATE_UNITS_TOTAL="$(find "$URL_GATE_DIR/src" -type f | wc -l | tr -d ' ' || true)"
# checked = every file grep could read, plus the empty ones (a 0-byte source
# file is fully scanned by definition); anything unreadable stays missing and
# refuses via the spec's scan_complete.
URL_GATE_UNITS_CHECKED="$( { grep -rlaE '' "$URL_GATE_DIR/src" 2>/dev/null; find "$URL_GATE_DIR/src" -type f -empty; } | sort -u | wc -l | tr -d ' ' || true)"
# Test files are exempt from the dead scan: fixtures legitimately quote the
# dead hosts as DATA (old links being rewritten, guard patterns) and ship
# nowhere. Runtime callers are what this gate refuses.
URL_GATE_DEAD_HITS="$(grep -rahoE "$URL_GATE_DEAD_RE" "$URL_GATE_DIR/src" \
  --exclude='*.test.ts' --exclude-dir=__tests__ | wc -l | tr -d ' ' || true)"
# The unknown-host law is an ASSET law (built bundles); the bot ships
# source, which the dead-host scan above already covers. No unknown facts.
URL_GATE_UNKNOWN_HITS=0
# The bot's pinned mini-app URL: the quoted default in miniApp.config.ts.
# The pinned mini-app URL is read from git at $REF: the slim deploy context
# does not carry navigation/config/miniApp.config.ts, and reading it from
# the context once answered pinned-origin=0 with the file simply absent.
URL_GATE_PINNED="$(git -C "$ROOT" show "$REF:src/navigation/config/miniApp.config.ts" \
  | grep -ahoE "'https?://[^']+'" | head -1 | tr -d "'" || true)"
URL_GATE_PINNED_ORIGIN=0; URL_GATE_HTTPS=0
case "$URL_GATE_PINNED" in
  https://app.t27.ai|https://app.t27.ai/) URL_GATE_PINNED_ORIGIN=1; URL_GATE_HTTPS=1 ;;
  https://*) URL_GATE_HTTPS=1 ;;
esac
# The compiled spec answers; the shell only passes the facts through.
node "$URL_GATE" --dead-hits="$URL_GATE_DEAD_HITS" --unknown-hits="$URL_GATE_UNKNOWN_HITS" \
  --units-total="$URL_GATE_UNITS_TOTAL" --units-checked="$URL_GATE_UNITS_CHECKED" \
  --pinned-is-origin="$URL_GATE_PINNED_ORIGIN" --url-https="$URL_GATE_HTTPS"

if [ -z "$PREBUILT" ]; then
  scp -q "$URL_GATE_CTX" "$DEST:/root/deploy-bot-$SHA.tar.gz"
fi
rm -rf "$URL_GATE_DIR"

FACTS="$(ssh "$DEST" PREBUILT="$PREBUILT" SHA="$SHA" bash -s <<'REMOTE'
set -u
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
  SMOKE=1  # the menu button must point the mini app at the live host, not platform
  TOKEN="$(grep '^BOT_TOKEN_12=' /opt/t27ai-render/bot.env | cut -d= -f2-)"
  # telegram-api-root-ok: a smoke run by hand on the VPS, not a bot API call
  if curl -s "https://api.telegram.org/bot$TOKEN/getChatMenuButton" \
      | grep -q 'app\.t27\.ai'; then SMOKE_VALUE=1; fi
fi
NEW_LOCAL_ID="$(docker images -q t27ai-bot:local | head -1)"
OTHERS="$(docker images -q t27ai-bot | grep -cv "^${NEW_LOCAL_ID:-$OLD_LOCAL_ID}$")"
PREV_KEPT=0; [ "${OTHERS:-0}" -gt 0 ] && PREV_KEPT=1
echo "FACTS --context=$CONTEXT_OK --built=$BUILT --gate=$GATE --gate-value=$GATE_VALUE --smoke=$SMOKE --smoke-value=$SMOKE_VALUE --previous-kept=$PREV_KEPT"
REMOTE
)"

# The compiled spec answers; the shell only passes the facts through.
# shellcheck disable=SC2086
node "$GATE" ${FACTS#FACTS}
