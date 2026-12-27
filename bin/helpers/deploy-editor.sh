#!/bin/bash
# Build the Telegram mini-app player (apps/vibee-editor/player) and ship it
# to the t27ai-editor container on givel-vps (Caddy app.t27.ai -> 127.0.0.1:8099).
#
#   tri deploy-editor           # VPS_SSH_DEST=root@HOST for CI
#
# The player image is nginx + a PREBUILT dist/ (player/Dockerfile), so the
# build happens here: npm ci -> vite build -> tar(dist, board, nginx.conf, Dockerfile)
# -> docker build on the VPS -> recreate the container (same flags, no unit).
# The verdict is the compiled spec automation/deploy-gate
# (deployment/ci-bridge/deploy-gate.mjs): the shell gathers facts, the spec
# answers ship_stage + rollback_required. Rollback: the previous release stays
# on the VPS as /root/t27ai-editor-previous.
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
if [ -n "${DEPLOY_PREBUILT:-}" ] && [ -f dist/index.html ]; then
  echo "dist is already built (ship-local.sh)"
else
  ./node_modules/.bin/vite build
fi

# The Queen's board, served at /queen/. Without it the game page has nothing to
# frame, so a release that cannot build it stops here.
bash "$ROOT/bin/helpers/build-board.sh" "$PLAYER/board"

# URL GATE (spec automation/url-gate -> deployment/ci-bridge/url-gate.mjs):
# the 2026-12-07 incident twice shipped dead hosts inside dist assets --
# they rode in bridge/bridge.js and sw-video-cache.js, NOT index, so the
# facts below cover every .js asset. The shell only greps the facts; the
# compiled spec answers ship or refuse, and set -e turns a refusal into a
# dead deploy before the tar leaves the runner.
URL_GATE="$ROOT/deployment/ci-bridge/url-gate.mjs"
URL_GATE_DEAD_RE='vibee-render-production\.up\.railway\.app|vibee-api-server\.fly\.dev|vibee-telegram-bridge\.fly\.dev|vibee-editor-production\.up\.railway\.app|bucket-production-[0-9]+\.up\.railway\.app|three-head-dragon\.shop'
# LAW 2: a host of the dead ones' shape (ephemeral PaaS) must be vetted by
# name; extend URL_GATE_KNOWN_HOSTS when a new PaaS host is signed off.
URL_GATE_KNOWN_RE="${URL_GATE_KNOWN_HOSTS:-^(app\\.t27\\.ai|([a-z0-9-]+\\.)*t27\\.ai|localhost|127\\.0\\.0\\.1|0\\.0\\.0\\.0|api\\.telegram\\.org)$}"
URL_GATE_UNITS_TOTAL="$(find dist board -type f -name '*.js' | wc -l | tr -d ' ' || true)"
# checked = every file grep could read, plus the empty ones (a 0-byte asset
# is fully scanned by definition); anything unreadable stays missing and
# refuses via the spec's scan_complete.
URL_GATE_UNITS_CHECKED="$( { grep -rlaE '' --include='*.js' dist board 2>/dev/null; find dist board -type f -name '*.js' -empty; } | sort -u | wc -l | tr -d ' ' || true)"
URL_GATE_DEAD_HITS="$(grep -rahoE "$URL_GATE_DEAD_RE" --include='*.js' dist board | wc -l | tr -d ' ' || true)"
URL_GATE_UNKNOWN_HITS="$(grep -rahoE 'https?://[A-Za-z0-9][A-Za-z0-9.-]*' --include='*.js' dist board \
  | sed -E 's#^https?://##' | sort -u \
  | grep -E '(railway\.app|fly\.dev|onrender\.com|vercel\.app|netlify\.app|herokuapp\.com|\.shop)$' \
  | grep -cvE "$URL_GATE_KNOWN_RE" || true)"
URL_GATE_PINNED="${VITE_API_URL:-https://app.t27.ai}"
URL_GATE_PINNED_ORIGIN=0; URL_GATE_HTTPS=0
case "$URL_GATE_PINNED" in
  https://app.t27.ai) URL_GATE_PINNED_ORIGIN=1; URL_GATE_HTTPS=1 ;;
  https://*) URL_GATE_HTTPS=1 ;;
esac
# The compiled spec answers; the shell only passes the facts through.
node "$URL_GATE" --dead-hits="$URL_GATE_DEAD_HITS" --unknown-hits="$URL_GATE_UNKNOWN_HITS" \
  --units-total="$URL_GATE_UNITS_TOTAL" --units-checked="$URL_GATE_UNITS_CHECKED" \
  --pinned-is-origin="$URL_GATE_PINNED_ORIGIN" --url-https="$URL_GATE_HTTPS"

MANIFEST="/tmp/t27ai-editor-$SHA.sha256"
find dist board nginx.conf Dockerfile -type f -print0 | sort -z | xargs -0 shasum -a 256 > "$MANIFEST"
# The names the VPS lacks or holds with other bytes. A first deploy lacks them all.
ssh "$DEST" 'mkdir -p /root/t27ai-editor-build && cd /root/t27ai-editor-build && cat > .manifest \
  && { sha256sum -c .manifest 2>/dev/null || true; } | sed -n "s/: FAILED.*$//p"' < "$MANIFEST" > "$TAR.list"
if [ -s "$TAR.list" ]; then
  COPYFILE_DISABLE=1 tar --no-xattrs -czf "$TAR" -T "$TAR.list"
else
  : | tar -czf "$TAR" -T /dev/null
fi
echo "upload: $(wc -l < "$TAR.list" | tr -d ' ') of $(wc -l < "$MANIFEST" | tr -d ' ') files, $(du -h "$TAR" | cut -f1)"
scp -q "$TAR" "$DEST:/root/t27ai-editor-$SHA.tar.gz"

FACTS="$(ssh "$DEST" SHA="$SHA" bash -s <<'REMOTE'
set -u
cd /root
NEXT=/root/t27ai-editor-next
rm -rf "$NEXT"
# Hard links: the new release costs only its new files, the old one stays whole.
cp -al t27ai-editor-build "$NEXT"
tar --unlink-first -xzf "t27ai-editor-$SHA.tar.gz" -C "$NEXT" 2>/dev/null
rm -f "t27ai-editor-$SHA.tar.gz"
CONTEXT_OK=0; BUILT=0
cd "$NEXT" || exit 1
# What this release does not name leaves it, then every byte is checked.
find . -type f ! -name .manifest ! -name build.log | sed 's#^\./##' | sort > /tmp/t27ai-editor.have
cut -c67- .manifest | sort | comm -23 /tmp/t27ai-editor.have - | while IFS= read -r f; do rm -f -- "$f"; done
sha256sum -c --quiet .manifest >&2 && CONTEXT_OK=1
if [ "$CONTEXT_OK" = 1 ] && DOCKER_BUILDKIT=0 nice -n 19 docker build --memory 2g --cpu-quota 100000 \
    -t t27ai-editor:local . > build.log 2>&1; then BUILT=1; fi
GATE=0; GATE_VALUE=0; SMOKE=0; SMOKE_VALUE=0
if [ "$BUILT" = "1" ]; then
  docker stop t27ai-editor >/dev/null 2>&1 && docker rm t27ai-editor >/dev/null 2>&1
  docker run -d --name t27ai-editor --restart unless-stopped \
    -p 127.0.0.1:8099:8080 t27ai-editor:local >/dev/null
  sleep 3
  GATE=1
  BUNDLE="$(curl -sf http://127.0.0.1:8099/ | grep -o 'index-[A-Za-z0-9_-]*\.js' | head -1)"
  if [ -n "$BUNDLE" ]; then GATE_VALUE=1; SMOKE=1; fi
  # The board is live when /queen/ answers the very file that was shipped,
  # asked the way the frame asks. Any other answer is the app framing itself.
  if [ "$SMOKE" = 1 ] && curl -sf -H 'Sec-Fetch-Dest: iframe' http://127.0.0.1:8099/queen/ \
      | cmp -s - board/index.html; then SMOKE_VALUE=1; fi
fi
PREV_KEPT=0
cd /root
if [ "$SMOKE_VALUE" = 1 ]; then
  rm -rf t27ai-editor-previous
  mv t27ai-editor-build t27ai-editor-previous && mv "$NEXT" t27ai-editor-build
fi
[ -d t27ai-editor-previous/dist ] && PREV_KEPT=1
echo "FACTS --context=$CONTEXT_OK --built=$BUILT --gate=$GATE --gate-value=$GATE_VALUE --smoke=$SMOKE --smoke-value=$SMOKE_VALUE --previous-kept=$PREV_KEPT"
REMOTE
)"

# The compiled spec answers; the shell only passes the facts through.
# shellcheck disable=SC2086
node "$GATE" ${FACTS#FACTS}
