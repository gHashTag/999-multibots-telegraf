#!/bin/bash
# Build the Telegram mini-app player (apps/vibee-editor/player) and ship it
# to the t27ai-editor container on givel-vps (Caddy app.t27.ai -> 127.0.0.1:8099).
#
#   tri deploy-editor           # VPS_SSH_DEST=root@HOST for CI
#
# The player image is nginx + a PREBUILT dist/ (player/Dockerfile), so the
# build happens here: npm ci -> vite build -> tar(dist, nginx.conf, Dockerfile)
# -> docker build on the VPS -> recreate the container (same flags, no unit).
# Rollback: the previous dist tar stays in /root as t27ai-editor-<sha>.tar.gz.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:-givel-vps}"
SHA="$(git -C "$ROOT" rev-parse --short=9 HEAD)"
PLAYER="$ROOT/apps/vibee-editor/player"
TAR="/tmp/t27ai-editor-$SHA.tar.gz"

cd "$PLAYER"
[ -d node_modules ] || { echo "npm ci (first run)..."; npm ci --no-audit --no-fund; }
./node_modules/.bin/vite build

COPYFILE_DISABLE=1 tar --no-xattrs -czf "$TAR" dist nginx.conf Dockerfile
scp -q "$TAR" "$DEST:/root/t27ai-editor-$SHA.tar.gz"
ssh "$DEST" "set -e
  rm -rf /root/t27ai-editor-build && mkdir -p /root/t27ai-editor-build
  tar -xzf /root/t27ai-editor-$SHA.tar.gz -C /root/t27ai-editor-build 2>/dev/null
  cd /root/t27ai-editor-build
  DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 2g --cpu-quota 100000 \
    -t t27ai-editor:local . > build.log 2>&1
  docker stop t27ai-editor >/dev/null && docker rm t27ai-editor >/dev/null
  docker run -d --name t27ai-editor --restart unless-stopped \
    -p 127.0.0.1:8099:8080 t27ai-editor:local >/dev/null
  sleep 3
  BUNDLE=\$(curl -sf http://127.0.0.1:8099/ | grep -o 'index-[A-Za-z0-9_-]*\\.js' | head -1)
  [ -n \"\$BUNDLE\" ] && echo DEPLOY-EDITOR-OK:$SHA \$BUNDLE || { echo 'editor smoke FAILED'; cat build.log; exit 1; }"
