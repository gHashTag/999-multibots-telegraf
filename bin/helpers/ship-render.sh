#!/bin/bash
# Ship the RENDER SERVER (the t27ai-render container) from this commit.
#
# The app and the passport service travel in ship-local.sh. The render does not:
# its image is built ON THE VPS from a copied tree at /opt/t27ai-render/src,
# from apps/vibee-editor/render/Dockerfile. Nothing in this repository rebuilt
# it, so a merge into main did not reach the container -- measured 2027-01-02:
# main had payment-sandbox for an hour, the live image did not know pay-mode.ts,
# and /api/course/checkout answered without the mode word.
#
#   VPS_SSH_DEST=vps-fornex bash bin/helpers/ship-render.sh
#
# What it does: sends the git-tracked source of packages/vibee-atoms and render
# (manifests included, node_modules and .env never), backs the tree up on the
# box, builds t27ai-render:new, and only after a green build swaps the tags,
# keeping prev-<time> for the way back. After the restart it checks the render's
# own answers: /health and the checkout route's mode word.
#
# The env of the container is its own (--env-file /opt/t27ai-render/.env), so a
# restart picks up the words the owner wrote there. This script writes no env.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:-givel-vps}"
SRC="/opt/t27ai-render/src/apps/vibee-editor"
LOGS="$(mktemp -d)"
trap 'rm -rf "$LOGS"' EXIT
stage() { printf '\n== [%ss] %s\n' "$SECONDS" "$*"; }
stop() { printf '\nSTOP [%ss]: %s\n' "$SECONDS" "$*"; exit 1; }

cd "$ROOT" || exit 1
[ -z "$(git status --porcelain --untracked-files=no)" ] || stop "this tree has uncommitted changes, ship a commit"
stage "ship-render $(git log -1 --format='%h %s')"

# Source only: the manifests the build needs, and nothing the box must keep for us.
stage "packing the render source"
PACK="$LOGS/pack"
mkdir -p "$PACK/apps/vibee-editor"
git ls-files -z apps/vibee-editor/packages/vibee-atoms apps/vibee-editor/render |
  while IFS= read -r -d '' f; do
    case "$f" in
      *node_modules/*|*.env|*/out/*|*/dist/*) continue ;;
    esac
    mkdir -p "$PACK/$(dirname "${f#apps/vibee-editor/}")"
    cp "$f" "$PACK/$(dirname "${f#apps/vibee-editor/}")/"
  done
[ -d "$PACK/render" ] || stop "no render source packed"
NFILES=$(find "$PACK" -type f | wc -l | tr -d ' ')
echo "  $NFILES files, $(du -sh "$PACK" | cut -f1)"

stage "sending the render source"
REMOTE_DIR="/root/t27-render-$(date +%Y%m%d-%H%M%S)"
(
  cd "$PACK" && tar -cf - packages render
) | ssh "$DEST" "mkdir -p $REMOTE_DIR && tar -xf - -C $REMOTE_DIR && ls $REMOTE_DIR" | sed 's/^/  sent: /'

# The remote steps go in a file: ssh has one stdin, and it carries the archive
# in the step above. Writing the script into a heredoc on the ssh call would
# feed the script and throw the archive away (measured: "does not look like a
# tar archive").
cat > "$LOGS/build-and-swap.sh" <<'EOSH'
set -uo pipefail
D="$1"
SRC="/opt/t27ai-render/src/apps/vibee-editor"
BUILD_LOG="/opt/t27ai-render/build-render-$(date +%Y%m%d-%H%M%S).log"
ts=$(date +%Y%m%d-%H%M%S)
cd "$SRC/.." 2>/dev/null || { echo "no $SRC"; exit 1; }
cp -a render "/opt/t27ai-render/render.prev-$ts" 2>/dev/null
cp -a packages/vibee-atoms "/opt/t27ai-render/atoms.prev-$ts" 2>/dev/null
command -v rsync >/dev/null || { echo "no rsync on the box"; exit 1; }
rsync -a --exclude node_modules --exclude .env --exclude out --exclude dist "$D/render/" "$SRC/render/"
rsync -a --exclude node_modules --exclude .env "$D/packages/vibee-atoms/" "$SRC/packages/vibee-atoms/"
echo "  tree replaced, backups: render.prev-$ts atoms.prev-$ts"
cd "$SRC" || exit 1
docker build -f render/Dockerfile -t t27ai-render:new . > "$BUILD_LOG" 2>&1
rc=$?
tail -6 "$BUILD_LOG" | sed 's/^/  build: /'
[ $rc -eq 0 ] || { echo "  build FAILED, the running image is untouched (log: $BUILD_LOG)"; exit 1; }
echo "  build log: $BUILD_LOG"
docker tag t27ai-render:local t27ai-render:prev-$(date +%Y%m%d%H%M)
docker tag t27ai-render:new t27ai-render:local
systemctl restart t27ai-render
code=""
for i in $(seq 40); do
  code=$(curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:8090/health 2>/dev/null)
  [ "$code" = "200" ] && break
  sleep 5
done
echo "  health: $code"
[ "$code" = "200" ] || {
  echo "  the new image did not answer; rolling the tag back"
  docker tag t27ai-render:local t27ai-render:failed-$(date +%Y%m%d%H%M)
  prev=$(docker images --format '{{.Tag}}' t27ai-render | grep '^prev-' | head -1)
  docker tag "t27ai-render:$prev" t27ai-render:local
  systemctl restart t27ai-render
  exit 1
}
EOSH

stage "building on the VPS"
ssh "$DEST" bash -s -- "$REMOTE_DIR" < "$LOGS/build-and-swap.sh"
[ $? -eq 0 ] || stop "the render did not ship"

stage "production"
code=$(curl -s -m 15 -o "$LOGS/ck.json" -w '%{http_code}' "https://app.t27.ai/api/course/checkout")
echo "  GET /api/course/checkout -> $code"
head -c 260 "$LOGS/ck.json"; echo
ssh "$DEST" "docker exec t27ai-render sh -c 'ls /workspace/render/src/agent/pay-mode.ts 2>/dev/null && echo THE_WORD_IS_IN_THE_IMAGE || echo NO_PAY_MODE_IN_THE_IMAGE'" | sed 's/^/  /'
ssh "$DEST" "docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' t27ai-render" | grep -E '^(PAY_MODE|PAY_ENABLED|ROBOKASSA_TEST_MODE)=' | sed 's/^/  /'

stage "DONE"
