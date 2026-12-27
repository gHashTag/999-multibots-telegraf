#!/bin/bash
# Build the Queen's board and put it in a folder: the app serves it at /queen/.
#
#   bash bin/helpers/build-board.sh OUT_DIR
#
# The board is developed in gHashTag/trinity (apps/website). Which commit ships
# is named in ONE place, ARG QUEEN_REF in apps/vibee-editor/Dockerfile; bumping
# it there is how a new board is released. A built board is kept per commit in
# BOARD_CACHE (~/.cache/t27-board), so a release of the app alone copies it.
set -euo pipefail
mkdir -p "${1:?usage: build-board.sh OUT_DIR}"
OUT="$(cd "$1" && pwd)" # absolute: the build below changes the folder
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PINS="$ROOT/apps/vibee-editor/Dockerfile"
REPO="$(sed -n 's/^ARG QUEEN_REPO=\(.*\)$/\1/p' "$PINS")"
REF="$(sed -n 's/^ARG QUEEN_REF=\([0-9a-f]\{40\}\)$/\1/p' "$PINS")"
[ -n "$REPO" ] && [ -n "$REF" ] || { echo "no QUEEN_REPO / QUEEN_REF in $PINS" >&2; exit 1; }
# This script is part of the name: change how the board is built, build it anew.
RECIPE="$(git hash-object "${BASH_SOURCE[0]}" | cut -c1-8)"
CACHE="${BOARD_CACHE:-$HOME/.cache/t27-board}"
KEPT="$CACHE/$REF-$RECIPE"

if [ ! -f "$KEPT/index.html" ]; then
  echo "board: building ${REF:0:9}"
  mkdir -p "$CACHE"
  WORK="$(mktemp -d "$CACHE/work.XXXXXX")"
  trap 'rm -rf "$WORK"' EXIT
  git init -q "$WORK/src"
  # By commit id: a branch or a tag can be moved after the fact.
  git -C "$WORK/src" fetch -q --depth 1 "$REPO" "$REF"
  git -C "$WORK/src" checkout -q FETCH_HEAD
  cd "$WORK/src/apps/website"
  npm ci --no-audit --no-fund > "$WORK/log" 2>&1 || { tail -30 "$WORK/log" >&2; exit 1; }
  # The Queen's own server left Railway and has no address yet. Asked under our
  # /api it answers 404 in JSON, so the board says the backend is away.
  VITE_QUEEN_API=https://app.t27.ai/api VITE_QUEEN_CHAT_URL=https://app.t27.ai/api \
    npm run build > "$WORK/log" 2>&1 || { tail -30 "$WORK/log" >&2; exit 1; }
  # The board's code still names Railway hosts that are gone; the render server
  # among them moved to app.t27.ai, as in the app itself (#4144, #4151). The
  # vercel.app name is t27.ai from before it had its own domain.
  find dist -type f -name '*.js' -exec perl -pi -e \
    's#https://[a-z0-9-]+\.up\.railway\.app#https://app.t27.ai#g;
     s#https://trinity-site-one\.vercel\.app#https://t27.ai#g' {} +
  [ -s dist/index.html ] || { echo "the board built no index.html" >&2; exit 1; }
  chmod -R u=rwX,go=rX dist
  # One built board is kept: 160 MB each, and only the pinned one ever ships.
  find "$CACHE" -mindepth 1 -maxdepth 1 -type d ! -name 'work.*' -exec rm -rf {} +
  mv dist "$KEPT"
fi

rsync -a --delete "$KEPT/" "$OUT/"
echo "board: ${REF:0:9}, $(find "$OUT" -type f | wc -l | tr -d ' ') files, $(du -sh "$OUT" | cut -f1 | tr -d ' ')"
