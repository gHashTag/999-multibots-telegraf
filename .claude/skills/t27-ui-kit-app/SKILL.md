---
name: t27-ui-kit-app
description: One design system for the app - the T27 UI Kit, its look in kit-controls.t27, the generated controls.css, the kit parts and the census of controls drawn by hand (tri kit). Read before adding a button, field, card or tab, before moving a screen to the kit, or before changing a colour or size.
---

# The T27 UI Kit in the app

The rules and the table of files are in `AGENTS.md`, section 8a. This is how to do the work.

## Move a screen to the kit

1. `tri kit` names the files with the most controls drawn by hand.
2. Replace each raw tag by the part with the same role. Keep the screen's class name and pass `own` when the screen sets the size itself.
3. Take the class name out of the `WEAR_` list of `kit-controls.t27` when no raw element wears it, then `t27c gen-ts` and `tri kit sheet`.
4. `tri kit --write`, player tests, `node scripts/player-lint-ratchet.cjs` (a move leaves an unused `Link` import behind), and a comparison with the old version.

## What was learned (2026-12-27)

- **280 controls were moved in one pass and no box moved by a pixel**, because the parts carry the same rules the class names used to borrow.
- **The later rule wins.** The lists `LOOK_*` are read in the order of `LOOKS`; a rule put into another list may lose to a neighbour of the same weight.
- **Compare with motion at rest, and look at every difference.** The old sign-in button kept its light running for people who asked for reduced motion; the kit's part stands still. That was the one real difference between the versions.
- **A list of lists longer than 32 rows does not pass tsc** in what `t27c gen-ts` writes. Keep each list shorter.
- **A name of another file is a promise.** A file on the list `unreached` may be opened by the render or by `tri shot`.
- **Six parts came with the editor** (spec v3): the roles `tab` and `link` of `KitButton`, and `KitRange`, `KitSwatch`, `KitCheck` (`role="switch"` makes it a switch), `KitFile`. A field takes `own` too.
- **`on` replaces the class `active`.** Look for `.<name>.active .<child>` in the sheet: a chosen tab kept a black label on a black ground until it became `[aria-pressed='true']`.
- **Numbers do not show it all.** Open each tab and each dialog in both versions and look at the pictures side by side: a round button as wide as the screen is an oval, and no box in the report said so.
- **When a sheet is cleaned, keep the size**: `width`, `flex`, `margin` and the finger's height stay with the screen, the kit does not know them.
- **The CRM brought the role `bare`** (spec v4): a press or an input whose look is what holds it, such as a heading that folds or the input inside a search box. The box itself wears `kitClass('field', 'kit-own ...')`. `aria="tab"` of `KitButton` passes the role for a screen reader; a tab and a choice are chosen by `aria-selected` too.
- **`display` of a part carries no weight** (`%round` without `^ `), so a screen can still hide it with `display: none`: a close button had appeared on the wide screen.
- **A role stands first in its selector**: `%bare:is(input)`, never `input%bare`, which reached the browser unopened and was dropped without a word.
- **A page of `player/harness` loads the kit's two sheets**, or it shows the parts naked. A comparison there without them proves nothing.
- **A container may share its name with a control** (`.story-reel__stepper`): look at the pictures after cleaning a sheet, the edge around the counter had gone.
- **Run `tri shot` at 320 and 390 after a move**: line height 1.45 made a field 43 px, which no test in jsdom sees.
- **The weight of `bare` is a wish** (spec v5): a title that opens stays bold because its screen says so.
- **A screen with no stand gets a page for an hour**: a file in `src/harness` and one in `harness/`, copied into the old version too, deleted before the commit. One width per run: six pages in one Chromium killed it.
- **Three sheets can dress one control** (`CanvasOverlays.css`, `Timeline.css`, `board-shell.css`; `BeeLog.css` for the card chat): search the class name in all of them before cleaning.

## Пишем на .t27

**Владелец, 07.10.2026: «все пишем на .t27».** Число, порог, правило, цена,
лимит, порядок на экране -- всё, что в этой теме решает поведение, пишется
спекой `.t27` ПЕРВОЙ (в `gHashTag/t27`); хост импортирует числа из вывода
`t27c gen-ts`, а тест гоняет каждый `test` спеки против кода. Код без спеки --
долг, а не норма. Как именно, законы и ловушки -- только в навыке
`t27-spec-first`: здесь указатель, не копия правила.
