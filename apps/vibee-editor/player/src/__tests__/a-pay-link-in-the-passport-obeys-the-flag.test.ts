/**
 * THE PAY LINK OBEYS THE FLAG (owner, 2026-12-30).
 *
 * The owner's order: the payment page and its link live behind the flag, and
 * the flag is OFF by default. What is checked here is the shape of the two
 * screens that must obey it:
 *
 *   1. the passport page asks the server (`GET /api/course/checkout`) and
 *      draws the pay link only when the answer says `on`;
 *   2. the pay screen gates every method on the same answer, so a closed shop
 *      shows no Stars button, no rouble form, no TON card and no USDC note;
 *   3. neither screen has a place where the flag is decided locally -- there
 *      is no literal `payOpen = true`, no env read, no hostname check.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const passport = readFileSync('src/pages/Passport.tsx', 'utf8')
const pay = readFileSync('src/pages/Pay.tsx', 'utf8')

describe('the pay link obeys the flag, and the flag is off by default', () => {
  it('the passport reads the flag from the server and guards every pay link', () => {
    expect(passport).toMatch(/checkoutOffer\(/)
    expect(passport).toMatch(/setPayOpen\(\s*offer\.on === true\s*\)/)
    // The state starts closed, and a failed read leaves it closed.
    expect(passport).toMatch(/useState\(false\)/)
    expect(passport).toMatch(/catch \{\s*if \(live\) setPayOpen\(false\)/)
    // Every link to the pay page is behind the flag.
    const links = passport.match(/<KitLink to="\/pay">/g) ?? []
    expect(links.length).toBeGreaterThan(0)
    const guarded = passport.match(/\{payOpen && <KitLink to="\/pay">/g) ?? []
    expect(guarded).toHaveLength(links.length)
  })

  it('the pay screen gates every method on the server answer, nothing locally', () => {
    // Four method sections, each one behind payOpen.
    const sections = pay.match(/<section className="pay__method/g) ?? []
    const flat = pay.replace(/\s+/g, ' ')
    // The window after payOpen is wide enough for the Stars rail's own law
    // ("payOpen && inside && starsOffered(mode) &&", payment-sandbox.t27):
    // removing payOpen from any section still leaves it ungated here.
    const gated =
      flat.match(/\{payOpen && [^<]{0,48}<section className="pay__method/g) ??
      []
    expect(sections.length).toBeGreaterThan(0)
    expect(gated).toHaveLength(sections.length)
    // The flag comes from the server's answer, not from the screen.
    expect(pay).toMatch(/const payOpen = offerOn/)
    expect(pay).toMatch(/const offerOn = offer\?\.on === true/)
    // No local way to open the shop.
    expect(pay).not.toMatch(/payOpen = true/)
    expect(pay).not.toMatch(/import\.meta\.env/)
    expect(pay).not.toMatch(/process\.env/)
    expect(pay).not.toMatch(/hostname/)
  })
})
