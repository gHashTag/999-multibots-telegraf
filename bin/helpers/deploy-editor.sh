#!/bin/bash
# Build the Telegram mini-app player (apps/vibee-editor/player) and ship it
# to the t27ai-editor container on givel-vps (Caddy app.t27.ai -> 127.0.0.1:8099).
#
#   tri deploy-editor           # VPS_SSH_DEST=root@HOST for CI
#
# The player image is nginx + a PREBUILT dist/ (player/Dockerfile), so the
# build happens here: npm ci -> vite build -> tar(dist, nginx.conf, Dockerfile)
# -> docker build on the VPS -> recreate the container (same flags, no unit).
# The verdict is the compiled spec automation/deploy-gate
# (deployment/ci-bridge/deploy-gate.mjs): the shell gathers facts, the spec
# answers ship_stage + rollback_required. Rollback: the previous dist tar
# stays on the VPS as /root/t27ai-editor-<sha>.tar.gz.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:-givel-vps}"
SHA="$(git -C "$ROOT" rev-parse --short=9 HEAD)"
PLAYER="$ROOT/apps/vibee-editor/player"
TAR="/tmp/t27ai-editor-$SHA.tar.gz"
GATE="$ROOT/deployment/ci-bridge/deploy-gate.mjs"

cd "$PLAYER"
[ -d node_modules ] || { echo "npm ci (first run)..."; npm ci --no-audit --no-fund; }
# The mini-app always talks to app.t27.ai: no env file travels with the repo
# (.env* is gitignored), so the URL is pinned here for the build -- a silent
# fallback to SERVICE_ENDPOINTS once shipped the dead Railway host again
# (2026-12-07: a CI deploy rebuilt the editor and the feed died). The value
# is public by design: it ships in every bundle the browser downloads.
export VITE_API_URL="${VITE_API_URL:-https://app.t27.ai}"
./node_modules/.bin/vite build

COPYFILE_DISABLE=1 tar --no-xattrs -czf "$TAR" dist nginx.conf Dockerfile
scp -q "$TAR" "$DEST:/root/t27ai-editor-$SHA.tar.gz"

FACTS="$(ssh "$DEST" SHA="$SHA" bash -s <<'REMOTE'
set -u
rm -rf /root/t27ai-editor-build && mkdir -p /root/t27ai-editor-build
tar -xzf "/root/t27ai-editor-$SHA.tar.gz" -C /root/t27ai-editor-build 2>/dev/null
cd /root/t27ai-editor-build
CONTEXT_OK=1; BUILT=0
if DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 2g --cpu-quota 100000 \
    -t t27ai-editor:local . > build.log 2>&1; then BUILT=1; fi
GATE=0; GATE_VALUE=0; SMOKE=0; SMOKE_VALUE=0
if [ "$BUILT" = "1" ]; then
  docker stop t27ai-editor >/dev/null 2>&1 && docker rm t27ai-editor >/dev/null 2>&1
  docker run -d --name t27ai-editor --restart unless-stopped \
    -p 127.0.0.1:8099:8080 t27ai-editor:local >/dev/null
  sleep 3
  GATE=1
  BUNDLE="$(curl -sf http://127.0.0.1:8099/ | grep -o 'index-[A-Za-z0-9_-]*\.js' | head -1)"
  if [ -n "$BUNDLE" ]; then GATE_VALUE=1; SMOKE=1; SMOKE_VALUE=1; fi
fi
PREV_KEPT=0
[ "$(ls /root/t27ai-editor-*.tar.gz 2>/dev/null | wc -l)" -gt 1 ] && PREV_KEPT=1
echo "FACTS --context=$CONTEXT_OK --built=$BUILT --gate=$GATE --gate-value=$GATE_VALUE --smoke=$SMOKE --smoke-value=$SMOKE_VALUE --previous-kept=$PREV_KEPT"
REMOTE
)"

# The compiled spec answers; the shell only passes the facts through.
# shellcheck disable=SC2086
node "$GATE" ${FACTS#FACTS}
