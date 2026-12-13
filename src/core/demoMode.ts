/**
 * Demo mode that runs /start and the main menu without a database.
 *
 * This is intentionally opt-in and local/demo-only: it must never be enabled
 * in production by accident. All data is stubbed; no users, balances or
 * subscriptions are read or written.
 */
export function demoNoDb(): boolean {
  // t27-plumbing: demo-only env switch, not a product rule
  return process.env.DEMO_NO_DB === 'true'
}
