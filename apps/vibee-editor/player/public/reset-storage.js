// Reset VIBEE Editor localStorage
// DEV-ONLY: this is a development tool, it is NOT part of the user flow —
// neither index.html nor the app code references it. It deletes working
// data (vibee-tracks-*, vibee-assets-*, a person's projects), so it lives
// here only for console debugging. For users, resetting stale state is done
// by bumping key versions (packages/vibee-atoms/src/keys.ts), not by this file.
// Run this in browser console to reset all editor state

;(function resetEditorStorage() {
  console.log('Resetting VIBEE Editor storage...')

  // The keys in use today, from @vibee/atoms STORAGE_KEYS. Older reset scripts
  // removed names that no longer exist, so a person could "reset" and still
  // see an empty template list from the keys that remained.
  const STORAGE_KEYS = [
    'vibee-assets-v14',
    'vibee-templates',
    'vibee-selected-template',
    'vibee-template-settings-v1',
    'vibee-tracks-v17',
    'vibee-render-session',
  ]

  STORAGE_KEYS.forEach(key => {
    localStorage.removeItem(key)
    console.log(`✅ Removed: ${key}`)
  })

  console.log('🎉 Storage reset complete! Refresh the page.')
  console.log('💡 Default assets and templates will be loaded on refresh.')
})()
