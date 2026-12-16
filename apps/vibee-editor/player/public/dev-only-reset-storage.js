// DEV ONLY. This deletes local editor work.
// No application code calls this; it is not a user flow or migration.
// The user path is the automatic editor storage upgrade in @vibee/atoms.
// Production hosts are refused on purpose.

;(function devOnlyResetEditorStorage() {
  const isLocalDev =
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    location.hostname === '[::1]' ||
    location.hostname.endsWith('.local')

  if (!isLocalDev) {
    console.error(
      '[dev-only-reset-storage] refused: only a local development host may reset editor storage.'
    )
    return
  }

  if (
    !confirm(
      'DEV ONLY: delete the local VIBEE editor state (assets, templates, tracks)? This is not part of the user flow.'
    )
  ) {
    return
  }

  const keys = [
    'vibee-assets-v15',
    'vibee-templates-v2',
    'vibee-selected-template-v2',
    'vibee-template-settings-v2',
    'vibee-tracks-v18',
    'vibee-render-session',
  ]

  keys.forEach(key => {
    localStorage.removeItem(key)
    console.log(`✅ Removed: ${key}`)
  })

  console.log('🎉 Development reset complete. Refresh the page.')
})()
