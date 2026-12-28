---
name: production-deployment
description: How merged code gets to production on our own server (ssh name vps-fornex) - the bot, the render, the player - with a way back. Load before any deploy, on «выложить», «деплой», «выкатить», «почему на проде старое», or when a text tells you to use Railway or Fly.io, which we do not have.
---

# Production: our own server

**There is no Railway and no Fly.io (owner, 2026-12-27).** A `railway` command or a
`*.up.railway.app` address in an older text is dead: do not run it, do not offer it.

**A merge ships nothing.** The image is built on the server and put in place by
hand, on the owner's word.

| What           | Unit on `vps-fornex`     | Image                | Look                                                  |
| -------------- | ------------------------ | -------------------- | ----------------------------------------------------- |
| the bot        | `t27ai-bot`              | `t27ai-bot:local`    | `curl 127.0.0.1:8096/health`, `docker logs t27ai-bot` |
| the render/API | `t27ai-render`           | `t27ai-render:local` | `docker logs t27ai-render`                            |
| the player     | container `t27ai-editor` | `t27ai-editor:local` | `https://app.t27.ai`                                  |

Secrets live in the env files the unit names (0600). Names may be listed, values never printed.

## The bot, step by step

1. **What is live now?** The image carries its own sources: `docker exec t27ai-bot cat dist/index.js.map`
   holds every file as built. Compare the blobs with `origin/main`: what differs and is in no
   commit was edited on the server by hand and would be lost.
2. **Send the sources** of the merge commit with `git archive <sha> src scripts package.json
package-lock.json Dockerfile .dockerignore tsconfig.json tsconfig.test.json` into
   `/root/t27-release-bot-<sha>/src`.
3. **Keep the way back:** `docker tag t27ai-bot:local t27ai-bot:before-<sha>`.
4. **Build beside:** `docker build -t t27ai-bot:next .` in the background, log to a file. It takes
   minutes; the live bot goes on working.
5. **Look inside before the swap:** `node --check dist/index.js`, and grep it for the new code.
6. **Swap:** `docker tag t27ai-bot:next t27ai-bot:local && systemctl restart t27ai-bot`. One bot,
   one poller: never start a second container with the same token, Telegram answers 409.
7. **Look:** health `UP`, the container `healthy`, the restart count not growing, new errors in the log.
8. **Back:** `docker tag t27ai-bot:before-<sha> t27ai-bot:local && systemctl restart t27ai-bot`.

A check never writes to a real chat. Reading a log, count and mask: it holds clients' words.

## Пишем на .t27

**Владелец, 07.10.2026: «все пишем на .t27».** Число, порог, правило, цена,
лимит, порядок на экране -- всё, что в этой теме решает поведение, пишется
спекой `.t27` ПЕРВОЙ (в `gHashTag/t27`); хост импортирует числа из вывода
`t27c gen-ts`, а тест гоняет каждый `test` спеки против кода. Код без спеки --
долг, а не норма. Как именно, законы и ловушки -- только в навыке
`t27-spec-first`: здесь указатель, не копия правила.
