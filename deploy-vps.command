#!/bin/bash
# Ships the branch named in .git/t27-deploy.env to the VPS: the mini app
# (t27ai-editor), then the render server (t27ai-render). Runs from its own clone; the working
# tree, its uncommitted files and GitHub are not touched. Prints no secrets.
set -uo pipefail
REPO="$(cd "$(dirname "$0")" && pwd)"
# BRANCH, PLAYER_TESTS and RENDER_TESTS, plain words, one per line.
setting() { sed -n "s/^$1=//p" "$REPO/.git/t27-deploy.env" | head -1; }
BRANCH="$(setting BRANCH)"
read -r -a PLAYER_TESTS <<< "$(setting PLAYER_TESTS)"
read -r -a RENDER_TESTS <<< "$(setting RENDER_TESTS)"
DEST="${VPS_SSH_DEST:-givel-vps}"
WORK="$HOME/.cache/t27-deploy/src"
LOG="$REPO/.git/t27-deploy.log"
exec > >(tee "$LOG") 2>&1
say() { printf '\n== %s\n' "$*"; }
stop() { printf '\nSTOP: %s\n' "$*"; exit 1; }

[ -n "$BRANCH" ] && [ "${#PLAYER_TESTS[@]}" -gt 0 ] && [ "${#RENDER_TESTS[@]}" -gt 0 ] \
  || stop ".git/t27-deploy.env must name BRANCH, PLAYER_TESTS and RENDER_TESTS"

export PATH="$HOME/homebrew/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export NVM_DIR="$HOME/.nvm"
# shellcheck disable=SC1091
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" && { nvm use 22 >/dev/null 2>&1 || nvm install 22; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a===22&&b>=18?0:1)' \
  || stop "Node 22.18 or newer 22.x is needed, found $(node -v 2>/dev/null || echo none)"

say "1/5 the VPS answers"
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=20)
"${SSH[@]}" "$DEST" 'docker ps --format "{{.Names}} {{.Image}} {{.Status}}" | grep t27ai; df -h / | tail -1' \
  || stop "no ssh to $DEST. If the name is wrong: VPS_SSH_DEST=root@HOST bash deploy-vps.command"

say "2/5 the commit"
if [ -d "$WORK/.git" ]; then git -C "$WORK" fetch -q origin "$BRANCH" || stop fetch
else mkdir -p "$(dirname "$WORK")" && git clone -q --shared --no-checkout "$REPO" "$WORK" && git -C "$WORK" fetch -q origin "$BRANCH" || stop clone; fi
git -C "$WORK" checkout -q --detach FETCH_HEAD || stop checkout
SHA="$(git -C "$WORK" rev-parse --short=9 HEAD)"; git -C "$WORK" log --oneline -1

say "3/5 tests of what changed"
cd "$WORK/apps/vibee-editor/player" || stop player
[ -d node_modules ] || npm ci --no-audit --no-fund || stop "npm ci (player)"
npx tsc -p tsconfig.app.json --noEmit 2>&1 | grep -E "^src/(components|pages|lib|atoms)/" | grep -vE "\.test\." | head -20
npx vitest run "${PLAYER_TESTS[@]}" \
  || stop "player tests failed, nothing was shipped"
cd "$WORK/apps/vibee-editor/render" || stop render
[ -e node_modules ] || npm ci --no-audit --no-fund || stop "npm ci (render)"
npx vitest run "${RENDER_TESTS[@]}" \
  || stop "render tests failed, nothing was shipped"

say "4/5 the mini app"
"${SSH[@]}" "$DEST" 'docker image inspect t27ai-editor:local >/dev/null 2>&1 && docker tag t27ai-editor:local t27ai-editor:before-deploy' || true
if ! VPS_SSH_DEST="$DEST" bash "$WORK/bin/helpers/deploy-editor.sh"; then
  "${SSH[@]}" "$DEST" 'docker image inspect t27ai-editor:before-deploy >/dev/null 2>&1 && { docker rm -f t27ai-editor; docker tag t27ai-editor:before-deploy t27ai-editor:local; docker run -d --name t27ai-editor --restart unless-stopped -p 127.0.0.1:8099:8080 t27ai-editor:local; } >/dev/null && echo "mini app: previous version is back"'
  stop "the mini app did not ship"
fi
WANT="$(grep -o 'index-[A-Za-z0-9_-]*\.js' "$WORK/apps/vibee-editor/player/dist/index.html" | head -1)"
LIVE="$(curl -fsS https://app.t27.ai/ | grep -o 'index-[A-Za-z0-9_-]*\.js' | head -1)"
echo "built $WANT, live $LIVE"
[ "$WANT" = "$LIVE" ] && echo "MINI APP IS LIVE" || echo "WARNING: app.t27.ai serves another bundle"

say "5/5 the render server"
# The README says another session once put a different build on this unit.
# Ship only over sources this repository knows; anything else needs a person.
R=/opt/t27ai-render/src/apps/vibee-editor/render
for f in render-server.ts src/agent/tools.ts; do
  H="$("${SSH[@]}" "$DEST" "cat $R/$f" 2>/dev/null | git -C "$WORK" hash-object --stdin)"
  [ "$H" != e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 ] && git -C "$WORK" cat-file -e "$H" 2>/dev/null \
    || stop "the mini app is live, the server was NOT touched: $f on the VPS is not a version from this repository"
done
"${SSH[@]}" "$DEST" 'systemctl cat t27ai-render | grep -q "t27ai-render:local"' \
  || stop "the mini app is live, the server was NOT touched: its unit does not run t27ai-render:local"
git -C "$WORK" archive HEAD apps/vibee-editor/packages apps/vibee-editor/render apps/vibee-editor/.dockerignore | gzip \
  | "${SSH[@]}" "$DEST" "mkdir -p /opt/t27ai-render/src-$SHA && tar -xz -C /opt/t27ai-render/src-$SHA" || stop "upload"
"${SSH[@]}" "$DEST" SHA="$SHA" bash -s <<'REMOTE' || stop "the mini app is live, the server did not ship"
set -u
healthy() { for _ in $(seq 1 36); do curl -fsS -m 5 http://127.0.0.1:8090/health >/dev/null 2>&1 && return 0; sleep 5; done; return 1; }
cd "/opt/t27ai-render/src-$SHA/apps/vibee-editor" || exit 1
echo "building, about 6 minutes"
DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 3g --cpu-quota 200000 -f render/Dockerfile -t "t27ai-render:$SHA" . > "/root/t27ai-render-$SHA.log" 2>&1 \
  || { echo "build failed, the old server keeps running; log: /root/t27ai-render-$SHA.log"; exit 1; }
docker tag t27ai-render:local t27ai-render:before-deploy || exit 1
docker tag "t27ai-render:$SHA" t27ai-render:local
systemctl restart t27ai-render
code() { curl -s -m 10 -o /dev/null -w '%{http_code}' "http://127.0.0.1:8090$1"; }
if healthy && [ "$(code /api/passport)" = 401 ]; then
  rm -rf /opt/t27ai-render/src-before-deploy
  mv /opt/t27ai-render/src /opt/t27ai-render/src-before-deploy && mv "/opt/t27ai-render/src-$SHA" /opt/t27ai-render/src
  echo "SERVER IS LIVE"; exit 0
fi
echo "health check failed, putting the previous server back"
docker tag t27ai-render:before-deploy t27ai-render:local; systemctl restart t27ai-render
healthy && echo "previous server is back" || echo "THE PREVIOUS SERVER DOES NOT ANSWER"
exit 1
REMOTE
say "DONE $SHA"
