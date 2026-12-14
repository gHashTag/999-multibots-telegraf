# VIBEE Editor - Reset Instructions

## Why this exists

The editor persists templates in `localStorage`. If an older build wrote an
empty or stale template list, the fresh defaults in code are not shown until the
old stored value is removed.

## Solution 1: Browser console

Open the editor, then press `F12` and paste this in `Console`:

```javascript
;[
  'vibee-assets-v14',
  'vibee-templates',
  'vibee-selected-template',
  'vibee-template-settings-v1',
  'vibee-tracks-v17',
  'vibee-render-session',
].forEach(k => localStorage.removeItem(k))
location.reload()
```

## Solution 2: Reset script

Open `http://localhost:5178/reset-storage.js`, then run the code from
`public/reset-storage.js` in the console and refresh.

## Actual default assets in this repo

```text
Lipsync video:  /lipsync/lipsync.mp4
Captions:       /lipsync/captions.json
Cover:          /covers/poster.jpeg
Music:          /audio/music/bgmusic.mp3
Background 1:   /backgrounds/business/bg00.mp4
Background 2:   /backgrounds/business/bg01.mp4
Background 3:   /backgrounds/business/bg02.mp4
Background 4:   /backgrounds/business/bg03.mp4
Background 5:   /backgrounds/business/bg04.mp4
```

`/music/business.mp3`, `/music/corporate.mp3`, `/music/upbeat.mp3` and
`/covers/cover.jpeg` are not files in this repo and are no longer used by
`DEFAULT_ASSETS`.
