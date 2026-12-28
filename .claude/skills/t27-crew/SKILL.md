---
name: t27-crew
description: Hand out work to several agents of the T27 crew by MCP and judge it by evidence. Load it when a goal has to be split between agents, when several agents write into one repository, when a crew task is red, waiting or lost, or before touching packages/t27-crew.
---

# The crew: you hand out, agents work, a check decides

`/goal -> decompose -> delegate -> execute -> evidence -> verify -> weakness scan -> Pareto -> rule -> next /goal`

## As the conductor (MCP server `t27-crew`)

1. `desk_board` first: what is in work, which agents and checks exist. Never give a second task for paths that are at work.
2. `desk_goal`, then `desk_plan` with every task at once. A task holds all the agent needs: he does not ask back.
3. Give different paths to tasks that should run side by side; use `after` where one needs the result of another.
4. `desk_wait` sleeps until you are needed; do not ask the board again and again.
5. For each task in `review`: `desk_diff`, then `desk_accept` with its `proof` or `desk_reject` with words the agent can act on. Read the change, not the words of the agent: green is not right yet.
6. Do not do the work yourself: you have no tool for it, and that is on purpose.

## As a worker (`tri crew mcp --worker`)

`work_claim` -> write only in `folder` and only under `paths` -> `work_submit`. More than 15 minutes: `work_beat`.
"not yours any more" means stop writing at once: somebody else has the task.

## When something is off

| Seen                                          | Do                                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `waiting`                                     | read `note`; the owner answers in the browser or `tri crew yes <id> "..."`                |
| the same red three times                      | the brief is wrong, not the agent: stop the task and give a smaller one                   |
| nothing starts                                | `tri crew doctor`                                                                         |
| a lesson was seen twice                       | the owner presses "Make a rule"; then `tri crew learn` writes `RULES.md` beside this file |
| your branch and `crew/integration` went apart | merge `crew/integration` into your branch; the desk goes on from there by itself          |

## Laws

- The rule lives in `specs/crew-desk.t27`. A new state, limit or gate is a row there, never an `if` in `src/`.
- Colours and radii live in the kit of the app (`packages/vibee-atoms/src/spec/kit-controls.t27`), there is no copy here; `web/app.css` holds places only, a test reads it.
- The eleven invariants of GODMODE are `specs/godmode-invariants.t27`; each has a test of its name in `test/godmode.test.mjs`. A new invariant is a row and a test.
- Agents are `"cost": "free"` or get nothing. Free models get public code only.
- Cron is safe beside a running desk: one lock, the second one leaves with `busy`.
- Never `--force`, `--no-verify`, `git clean`, `git stash`. The desk never moves `main`; it only adds to `crew/integration`.
- An agent and a check run in a box (`src/box.mjs`, macOS). It has the network: what it can read may leave.

## Paid for already

- A pull request whose checks were all `skipped` looked green. Only `success` proves something.
- A word search in a prompt met `ASK` inside `TASK`: look for whole words.
- A long command in a card pushed the phone page sideways: `minmax(0, 1fr)` and `overflow-wrap: anywhere`.
- An agent that works fine in your terminal may answer 401 from the desk: it gets a short environment. Try it by hand first: `echo "write a.txt" | <cmd>`.
- GitHub shows a pull request without a red mark also when every job was skipped (`CI_ENABLED` off) or never started (billing). Read the annotations of the run; then the proof is a local run.

## Пишем на .t27

**Владелец, 07.10.2026: «все пишем на .t27».** Число, порог, правило, цена,
лимит, порядок на экране -- всё, что в этой теме решает поведение, пишется
спекой `.t27` ПЕРВОЙ (в `gHashTag/t27`); хост импортирует числа из вывода
`t27c gen-ts`, а тест гоняет каждый `test` спеки против кода. Код без спеки --
долг, а не норма. Как именно, законы и ловушки -- только в навыке
`t27-spec-first`: здесь указатель, не копия правила.
