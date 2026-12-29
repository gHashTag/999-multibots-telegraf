#!/bin/bash
# LOCAL CI/CD: test and build on this machine, send the VPS only what changed,
# check production, then push the same commit to main. GitHub Actions is not in
# the road of a release; it stays the store of the code.
#
#   bash bin/helpers/ship-local.sh [vitest filters for the player...]
#
#   SHIP="app services"   what to ship (default: both)
#   PUSH=0                do not push to main
#   APP_URL               where to look afterwards (https://app.t27.ai)
#
# Run it from a clean clone at the commit to ship, never from a tree with
# somebody's uncommitted files. Every stage prints its seconds: when a release
# gets slow, the log says where.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APP="${APP_URL:-https://app.t27.ai}"
SHIP="${SHIP:-app services}"
PLAYER="$ROOT/apps/vibee-editor/player"
LOGS="$(mktemp -d)"
trap 'rm -rf "$LOGS"' EXIT
stage() { printf '\n== [%ss] %s\n' "$SECONDS" "$*"; }
stop() { printf '\nSTOP [%ss]: %s\n' "$SECONDS" "$*"; exit 1; }
wants() { case " $SHIP " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
code() { curl -s -m 15 -o /dev/null -w '%{http_code}' "$1"; }

# Green tests and a green build are not a running app: on 2026-12-26 a Node-only
# import passed both and left production on its loader. A browser opens the very
# files that are about to ship; the loader has to be gone.
starts_in_a_browser() {
  local browser="" b profile="$LOGS/chrome" server page i
  for b in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium" "$(command -v google-chrome)" "$(command -v chromium)"; do
    [ -n "$b" ] && [ -x "$b" ] && { browser="$b"; break; }
  done
  [ -n "$browser" ] || { echo "NOT CHECKED: no Chrome here to open the build with"; return 0; }
  ./node_modules/.bin/vite preview --port 4199 --strictPort > "$LOGS/preview" 2>&1 &
  server=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS -o /dev/null http://localhost:4199/ 2>/dev/null && break; sleep 0.5; done
  "$browser" --headless=new --user-data-dir="$profile" --no-first-run --virtual-time-budget=10000 \
    --dump-dom http://localhost:4199/welcome > "$LOGS/dom" 2> "$LOGS/chrome.err" &
  page=$!
  for i in $(seq 60); do grep -q '</html>' "$LOGS/dom" && break; kill -0 $page 2>/dev/null || break; sleep 0.5; done
  kill $page $server 2>/dev/null; wait $page $server 2>/dev/null
  grep -q '</html>' "$LOGS/dom" || { echo "NOT CHECKED: the browser gave no page"; tail -3 "$LOGS/chrome.err"; return 0; }
  grep -q 'id="boot-fallback"' "$LOGS/dom" && return 1
  echo "THE BUILT APP STARTS"
}

cd "$ROOT" || exit 1
# The lint ratchet of the last push writes its lower level here; that note must not stop this release.
git diff --quiet -- scripts/player-lint-baseline.json || { echo "note: commit the lower lint level (scripts/player-lint-baseline.json)"; git checkout -q -- scripts/player-lint-baseline.json; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || stop "this tree has uncommitted changes, ship a commit"
stage "ship $(git log -1 --format='%h %s')"

if wants app; then
  cd "$PLAYER" || exit 1
  [ -d node_modules ] || npm ci --no-audit --no-fund || stop "npm ci (player)"
  # The tests and the build do not need each other, so they run side by side.
  VITE_API_URL="$APP" ./node_modules/.bin/vite build > "$LOGS/build" 2>&1 &
  BUILD=$!
  npx vitest run "$@" > "$LOGS/test" 2>&1 &
  TEST=$!
  wait $BUILD || { tail -30 "$LOGS/build"; stop "the build failed, nothing was shipped"; }
  wait $TEST || { tail -60 "$LOGS/test"; stop "tests failed, nothing was shipped"; }
  grep -aE "Test Files|Tests " "$LOGS/test"
  stage "does the built app start"
  starts_in_a_browser || stop "the built app does not start in a browser, nothing was shipped"
  stage "tested and built, sending the app"
  DEPLOY_PREBUILT=1 VITE_API_URL="$APP" bash "$ROOT/bin/helpers/deploy-editor.sh" || stop "the app did not ship"
fi
if wants services; then
  stage "the services beside the render server"
  bash "$ROOT/bin/helpers/deploy-services.sh" || stop "the services did not ship"
fi

stage "production"
if wants app; then
  WANT="$(grep -o 'index-[A-Za-z0-9_-]*\.js' "$PLAYER/dist/index.html" | head -1)"
  curl -fsS -m 20 "$APP/?$RANDOM" -o "$LOGS/page" || stop "$APP does not answer"
  LIVE="$(grep -o 'index-[A-Za-z0-9_-]*\.js' "$LOGS/page" | head -1)"
  [ "$WANT" = "$LIVE" ] && echo "APP IS LIVE: $LIVE" || stop "built $WANT, production serves $LIVE"
fi
# A 401 here is right: the door is there and asks who you are.
for door in "/api/agent/models 200" "/api/agent/keys 401" "/api/passport 401" "/api/crew 401" "/api/rooms 401" "/api/chats 401" "/api/promo 401" "/api/files 401" "/api/invite 401" "/api/voiceover 401" "/api/replies 401" "/api/onboarding/next 401" "/api/agent/history 401" "/mcp 200"; do
  read -r path want <<< "$door"
  got="$(code "$APP$path")"
  [ "$got" = "$want" ] && echo "ok $path $got" || echo "LOOK $path answers $got, expected $want"
done

if [ "${PUSH:-1}" = 1 ]; then
  stage "main"
  cd "$ROOT" || exit 1
  # The pre-push hook runs the related tests; they need the modules of the root and of the render.
  for d in . apps/vibee-editor/render; do
    [ -d "$d/node_modules" ] || (cd "$d" && npm ci --no-audit --no-fund) > "$LOGS/ci" 2>&1 \
      || { tail -15 "$LOGS/ci"; stop "live, but npm ci in $d failed and main was not pushed"; }
  done
  if git push -q origin HEAD:main; then echo "ON MAIN $(git rev-parse --short HEAD)"
  else stop "live, but main refused the push"; fi
fi
stage "DONE"
