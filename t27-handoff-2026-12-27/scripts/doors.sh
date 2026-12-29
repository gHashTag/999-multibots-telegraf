#!/bin/bash
# The owner's order, 2026-12-27 00:25: every task in GitHub issues. Opens an issue only when its title is not there yet.
HERE="$(cd "$(dirname "$0")" && pwd)"
exec > >(tee "$HERE/doors.log") 2>&1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
R=gHashTag/999-multibots-telegraf
gh auth status >/dev/null 2>&1 || { echo "STOP: gh is not signed in on this Mac"; exit 1; }
gh issue list -R $R --state all --limit 400 --json title -q '.[].title' > "$HERE/titles.txt" || { echo "STOP: the list of issues did not load"; exit 1; }
one() { # title, body, done?
  grep -qxF "$1" "$HERE/titles.txt" && { echo "there already: $1"; return; }
  local u; u=$(gh issue create -R $R --title "$1" --body "$2") || { echo "NOT MADE: $1"; return; }
  echo "$u"; [ -n "${3:-}" ] && gh issue close -R $R "$u" --comment "$3" >/dev/null && echo "  closed"
}
W="Writer: Claude (session of 2026-12-27). Write paths: apps/vibee-editor/{player/src/{components/{Rooms,Studio,Kit},lib},render/src/{crew,rooms}}, deploy/t27-services."
W="Writer: Claude (session of 2026-12-27)."
one "files: a shelf on our own server — MCP upload" "LAW: specs/automation/file-shelf.t27. $W" "Live in 8f3b5c4. Seen on production: a picture attached in the chat opens by its link. Tests: no key, no upload. Not checked: an upload from another computer through MCP."
one "invite: a link, a QR and a 9:16 story, the count of who came and paid — referral" "LAW: specs/automation/invite-links.t27. $W
OPEN: the reward is the owner's number, 0 until he names it." "Live in 8f3b5c4, the QR is read back by a reader. Not checked: a real new person."
one "voice: the owner's voice over his film — Qwen3-TTS on the VPS" "LAW: specs/automation/voice-over.t27. $W
DONE: the whole way tried on the server with a voice of macOS (12 s film, 80 s of work).
OPEN: the first film in the owner's voice waits for his press of the consent; voice over promo stories."
one "replies: an answer and a presentation for whoever waits — premoderation" "LAW: specs/automation/reply-desk.t27. $W
DONE: live in 58b481a, six checks on a real Postgres.
OPEN: a real talk; the Telegram session of the owner has expired and he has to connect it again."
one "crew: bring Hermes into the box — service_manager_unavailable" "DSH is in the box (user t27crew). Hermes answered 'Gateway inaccessible: service_manager_unavailable' there and still runs as root.
ACCEPTANCE: crew-gate.py with CREW_BOXED='dsh hermes' answers for both. $W"
gh release view -R $R app-2026-12-27 >/dev/null 2>&1 && echo "release is there" || gh release create -R $R app-2026-12-27 --target main --title "app.t27.ai, 27 December 2026" --notes "- Files up to 200 MB through MCP, by a link and from the chat, on our own server
- /invite: a link, a QR, a 9:16 story and the count of who came and who paid
- The owner's voice over a film, by a consent that stands in the passport
- Auto replies: an answer and a presentation on the theme of the talk, sent by a press
- Black and white icons, robots.txt, sitemap.xml, llms.txt
- DSH works in a closed box; AGENTS.md for the repository and for the agents"
echo "DOORS DONE"
