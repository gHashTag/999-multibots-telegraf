/*
 * Doors of the mini app that need a server beside it.
 *
 * The render server on the VPS is a build this repository does not own. The
 * passport is served next to it by render/passport-server.ts, and Caddy sends
 * /api/passport there, so both doors are open. Who may walk through is the
 * server's word: it answers nobody but the admins until DIGITAL_PASSPORT=on.
 *
 * To close a door while the server is being repaired, flip its flag here.
 */

/** The passport door in the profile (`/passport`) and on the last welcome step. */
export const PASSPORT_DOOR = true

/** The admin's welcome controls: open a step, open the road, pass a step. */
export const WELCOME_ADMIN_TOOLS = true
