/*
 * Doors of the mini app that need server routes this build cannot reach.
 *
 * The mini app ships ahead of the render server (deploy/vps-2026-12-25 is
 * the player only): the server on the VPS is a build this repository does
 * not own, `/api/passport` answers 404 there, and the admin's welcome
 * controls lead to screens whose writes have nowhere to go. An admin who
 * pressed one of them got an empty panel.
 *
 * Both doors stay closed while the server trails the app. Flip the flag to
 * `true` in the commit that ships the server build, and delete this file in
 * the same change: the server's own flag (`DIGITAL_PASSPORT`) is what
 * decides the passport after that, and the admin controls have no reason to
 * hide.
 */

/** The passport door in the profile (`/passport`). */
export const PASSPORT_DOOR = false

/** The admin's welcome controls: open a step, open the road, pass a step. */
export const WELCOME_ADMIN_TOOLS = false
