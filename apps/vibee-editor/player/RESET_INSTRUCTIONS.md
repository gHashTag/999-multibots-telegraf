# Editor storage upgrades

The editor no longer asks a person to clear `localStorage`.

Old persisted state is upgraded automatically when `@vibee/atoms` loads:
`runBrowserEditorStorageUpgrades()` copies old keys to the new ones, repairs
dead asset paths, drops invalid values, and removes the old key only after the
new value is written.

`public/dev-only-reset-storage.js` is for local development only. It refuses to
run outside `localhost`, asks for confirmation, and is never called by the app.
It deletes local editor work — never use it as a migration.

## If you still need a manual development reset

On `http://localhost:<port>/dev-only-reset-storage.js`, run the script from the
console. Current keys are:

```text
vibee-assets-v15
vibee-templates-v2
vibee-selected-template-v2
vibee-template-settings-v2
vibee-tracks-v18
vibee-render-session
```

## Real assets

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
