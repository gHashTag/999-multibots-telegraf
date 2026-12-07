#!/bin/bash
# Deploy @t27ai_bot (t27ai-bot.service on givel-vps) from a commit of this repo.
#
#   tri deploy-bot [ref]        # default HEAD; VPS_SSH_DEST=root@HOST for CI
#
# Pipeline (the one that shipped 8b6845cd0 on 2026-12-07):
#   git archive ref -> slim context (deploy-context.py, ~3 MB) -> scp ->
#   docker build on the VPS (classic builder, capped like the house docs:
#   DOCKER_BUILDKIT=0 nice -n 19 --memory 3g --cpu-quota 200000) ->
#   tags t27ai-bot:<sha> + t27ai-bot:local -> systemctl restart t27ai-bot ->
#   health gate /health on 127.0.0.1:8092.
#
# Rollback on the VPS, no rebuild: retag the previous sha to :local and
#   `systemctl restart t27ai-bot` (old images are kept as t27ai-bot:<sha>).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REF="${1:-HEAD}"
DEST="${VPS_SSH_DEST:-givel-vps}"
SHA="$(git -C "$ROOT" rev-parse --short=9 "$REF")"
CTX="$(mktemp -d)/deploy.tar.gz"

git -C "$ROOT" archive "$REF" | python3 "$ROOT/bin/helpers/deploy-context.py" "$CTX"

scp -q "$CTX" "$DEST:/root/deploy-bot-$SHA.tar.gz"
ssh "$DEST" "set -e
  rm -rf /root/deploy-$SHA && mkdir -p /root/deploy-$SHA
  tar -xzf /root/deploy-bot-$SHA.tar.gz -C /root/deploy-$SHA
  cd /root/deploy-$SHA
  DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 3g --cpu-quota 200000 \
    -t t27ai-bot:$SHA -t t27ai-bot:local . > build.log 2>&1
  systemctl restart t27ai-bot
  for i in \$(seq 1 12); do
    sleep 10
    curl -sf http://127.0.0.1:8092/health >/dev/null 2>&1 && break
    [ \$i = 12 ] && { echo 'health gate FAILED'; tail -20 build.log; docker logs t27ai-bot 2>&1 | tail -20; exit 1; }
  done
  curl -sf http://127.0.0.1:8092/health && echo && echo DEPLOY-OK:$SHA"
