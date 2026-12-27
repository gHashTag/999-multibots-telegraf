---
name: star-particles-app
description: Star particles in the app - decks and films in the chat, headings of the profile. Read before touching deck.html, StudioCard, DustEmblem, DustWord, ProfileRooms, or when a deck jerks, reloads or a film does not save.
---

# Star particles in the app

## What was learned (2026-12-27)

- **A jerk between slides was a double ease.** The engine eases by itself between 15% and 85% of the way; an ease on top of it squeezed the flight of 1.5 s into half a second. Move the way evenly and skip the still ends (`way()` in `public/kit/deck/deck.html`). Measure the grains, not the position: the position looked smooth all the time.
- **Drawings that arrive later must not reload the deck.** The iframe is keyed by its size only; a new code goes in by the message `t27-deck:deck`.
- **On a phone a file is saved by the press itself.** Nothing may be awaited between the press and the share sheet or `openLink`; an address with `download=1` is the way that also works in Telegram.
- **One field, one canvas in the app.** `DustEmblem`, `DustWord` and `StarArt` take the same canvas, so two of them on one page take it from each other.
- **Letters have one home:** `src/components/Kit/letters.ts`. The Cyrillic there is JetBrains Mono, Outfit has none.
- **A new card or section of one's own profile** gets a room in `profile-rooms.t27` first; `ProfileRooms` only draws the law.

## Before a merge

- A merge into `main` that touches the player, the render or `deploy/t27-services` starts `vps-deploy.yml`, which is production. Ask the owner.
- `CI_ENABLED` is off and runs may not start because of billing. A pull request without red marks is not a green one: run the tests here and say so.
- The disk of the server refuses uploads and voice below its limit (`disk` in the answer): look at the free space before looking for a bug in the player.

## Пишем на .t27

**Владелец, 07.10.2026: «все пишем на .t27».** Число, порог, правило, цена,
лимит, порядок на экране -- всё, что в этой теме решает поведение, пишется
спекой `.t27` ПЕРВОЙ (в `gHashTag/t27`); хост импортирует числа из вывода
`t27c gen-ts`, а тест гоняет каждый `test` спеки против кода. Код без спеки --
долг, а не норма. Как именно, законы и ловушки -- только в навыке
`t27-spec-first`: здесь указатель, не копия правила.
