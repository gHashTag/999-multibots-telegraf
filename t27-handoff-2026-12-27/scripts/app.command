#!/bin/bash
# Release 11, the app and its services: bin/helpers/ship-local.sh of the branch, in a clone of its own.
HERE="$(cd "$(dirname "$0")" && pwd)"
exec > >(tee "$HERE/app.log") 2>&1
REPO="$HOME/src/999-multibots-telegraf"; URL=https://github.com/gHashTag/999-multibots-telegraf.git
BR=feat/passport-welcome-kit; W="$HOME/.cache/t27-ship-claude/src"; MODS="$HOME/.cache/t27-ship/src"; OLD="$HOME/.cache/t27-deploy/src/apps/vibee-editor/player/node_modules"
export PATH="$HOME/homebrew/bin:/opt/homebrew/bin:/usr/local/bin:$PATH" NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" && nvm use 22 >/dev/null 2>&1
date; node -v
if [ ! -d "$W/.git" ]; then
  mkdir -p "$(dirname "$W")" && git clone -q --shared --no-checkout "$REPO" "$W" && git -C "$W" remote set-url origin "$URL" || exit 1
fi
git -C "$W" fetch -q origin main || { echo "NOT DONE: GitHub does not answer"; exit 1; }
git -C "$W" rev-parse -q --verify HEAD >/dev/null && git -C "$W" checkout -q -- scripts/player-lint-baseline.json 2>/dev/null
git -C "$W" fetch -q "$HERE/app.bundle" "$BR" && git -C "$W" checkout -q --detach FETCH_HEAD || { echo "NOT DONE: no commit"; exit 1; }
git -C "$W" fetch -q origin main && { git -C "$W" merge-base --is-ancestor origin/main HEAD || { echo "STOP: main has commits this release was not made from"; git -C "$W" log --oneline HEAD..origin/main | head; exit 1; }; }
P="$W/apps/vibee-editor/player"
# The same checks before a push as in the other clone.
for h in pre-commit commit-msg pre-push; do [ -e "$W/.git/hooks/$h" ] || cp -p "$MODS/.git/hooks/$h" "$W/.git/hooks/$h" || { echo "NOT DONE: no $h hook"; exit 1; }; done
# Another agent works in $MODS: only its packages are copied from there, nothing in it is changed.
(cd "$MODS" && find . -maxdepth 6 -name node_modules -not -path "*/node_modules/*") | while read -r m; do [ -e "$W/$m" ] || { mkdir -p "$W/$(dirname "$m")"; cp -Rc "$MODS/$m" "$W/$m"; }; done
[ -d "$W/apps/vibee-editor/render/node_modules" ] || cp -Rc "${OLD%/player/*}/render/node_modules" "$W/apps/vibee-editor/render/node_modules"
[ -d "$P/node_modules" ] || { [ -d "$OLD" ] && cp -Rc "$OLD" "$P/node_modules"; }
for d in givel-vps vps-fornex; do ssh -o BatchMode=yes -o ConnectTimeout=15 "$d" true 2>/dev/null && { export VPS_SSH_DEST="$d"; break; }; done
bash "$W/bin/helpers/ship-local.sh" src/__tests__/embed-chrome.test.tsx src/__tests__/one-row-of-destinations.test.ts src/__tests__/welcome- src/__tests__/no-server-renderer src/__tests__/client-doors src/__tests__/no-sideways-scroll src/__tests__/kit-controls src/__tests__/sign-out-everywhere src/__tests__/logout-only src/components/Header src/components/Auth src/lib/freshApp src/lib/studio src/lib/chatKeep src/__tests__/head-meta src/components/Telegram src/__tests__/embed-ready src/__tests__/pair-deep src/__tests__/launch- src/lib/invite ../render/src/crew ../packages/vibee-atoms/src/spec/agent-run ../render/src/replies ../packages/vibee-atoms/src/spec/reply-desk ../render/src/promo src/pages/Chat ../render/src/voiceover ../packages/vibee-atoms/src/spec/voice-over ../render/src/passport src/pages/Passport src/components/Studio src/components/BrandLoader ../render/src/invite ../packages/vibee-atoms/src/spec/invite-links ../render/src/onboarding ../render/no-url-buttons ../render/src/files ../packages/vibee-atoms/src/spec/file-shelf src/lib/uploadCarries src/lib/clientErrorBeacon ../render/crm-memory-tools ../render/media- ../render/cdn-upload ../render/miniapp-files ../render/the-agent-sees ../render/src/app-links ../render/web-guard ../render/src/agent/voice-clone ../render/channel-env src/__tests__/bridge- ../render/src/promo ../packages/vibee-atoms/src/spec/promo-factory src/lib/conversations src/lib/chatTabMemory src/__tests__/last-conversation ../render/src/chats ../packages/vibee-atoms/src/spec/chat-keep ../packages/vibee-atoms/src/spec/chat-studio ../packages/vibee-atoms/src/spec/kit-controls src/pages src/components/Chat src/components/Browser src/components/Panels src/__tests__/player-nginx src/__tests__/profile-redirect src/components/Kit src/components/Auth/__tests__/oneDoorOneSentence src/pages/Agents src/components/Agents src/components/Level src/lib/mcpClients src/lib/copyText src/pages/profileGate src/components/Profile src/components/Navigation src/pages/HiveAccount ../render/src/crew ../render/src/onboarding ../packages/vibee-atoms/src/spec/welcome-doors src/components/Telegram src/__tests__/launch-start-param src/components/BrandLoader ../render/src/spec/onboarding-road
echo "APP EXIT $?"; date
