# t27-chat, vendored

`lib/homeDeck.ts`, `lib/homeAgent.ts`, `lib/zip.ts` and the two `*.gen.ts` are
the bytes of gHashTag/t27-chat at 2ef5c36 (its laws: `specs/chat/home-chat.t27`,
`home-agent.t27`, `home-drawings.t27`). Do not edit or format them here: change
them there and copy again. `src/config.ts` and `lib/homeApi.ts` are the app's.

`public/kit/deck/deck.html` is the slide player of the same repository.

Changed here (2026-12-27, #4224), because the commit it was built from is not on
GitHub: one ease of a flight (`way`), a new deck taken in place
(`t27-deck:deck`), the code in `t27-deck:at`. Carry these over before the file is
built again; `src/__tests__/deck-flight.test.ts` holds them.
