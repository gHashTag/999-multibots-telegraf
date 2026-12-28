# t27-crew

A conductor hands out tasks by MCP or in a browser, agents work side by side in worktrees of their own, a check with an exit code decides. No dependencies, Node 22.13 or newer.

## Use it here

```bash
bash bin/tri crew doctor
bash bin/tri crew up        # prints the link of the desk in a browser
```

The conductor finds it in `.mcp.json` as `t27-crew`. An agent that takes work by himself: `bash bin/tri crew mcp --worker`. Over HTTP: `POST http://127.0.0.1:4127/mcp` with `Authorization: Bearer <mcp.key>`; the key is in `~/.t27-crew/<repository>/`.

Cron: `tri crew cron` prints the line, you install it.

## Acceptance

Green checks are not the end. A task goes to `review`; the conductor reads `desk_diff` and the evidence and names its `proof` in `desk_accept`, or sends it back with words. Then the checks run once more on what is merged by now, and only then the branch moves. `desk_recheck` tries finished work again; when it is red, the task goes back to work.

`"accept": "check"` in crew.json leaves the word to the checks alone.

## The box

Every agent and every check runs in `sandbox-exec` with an empty home of its own: it cannot read the folder of the owner, write outside of its own folder, start programs outside of the box, or reach git. A check has no network either. `reads` names folders both may read, `path` where their programs are. There is a box for macOS only; elsewhere nothing runs unless crew.json says `"box": false`.

What it does not stop: an agent has the network, because its model is there, so whatever it can read may leave. Give it nothing private.

`examples/t27.json` is the desk of the public repository t27 with four free models and `checks/t27-spec.mjs`: each changed spec compiles, all its tests are green, no test and no assert went away.

## crew.json

`agents.<name>.cost` must be `"free"`, or the agent gets no task. For OpenCode the model in the command must be named as a free one.

`agents.<name>.cmd` is a program that takes the task on stdin (or in `{prompt}`); `env` names variables it may see. `agents.<name>.socket` is the door of `crew-gate.py` (Hermes, DSH; `name` when it is called otherwise there) and gets reading tasks only, because those agents write into a folder of their own. An agent with `{}` comes by MCP. `checks` are commands that judge. `share` are folders linked into each worktree, such as `node_modules`. `planner` is the agent that splits goals from the browser.

`crew.json` is read from the main folder of the repository; when that has none, from the folder the command is given in. No task may change it.

## GitHub of a person

The client id in `crew.json` is the public one of the OAuth App "Trinity S3AI", the same as in `render/src/tri-claim.ts`; the device flow needs no secret. Desk -> Profile -> Connect GitHub, enter the code there, choose the repository.

An OAuth App asks for the wide scope `repo`. A GitHub App with rights to chosen repositories only (Contents, Issues, Pull requests: write; Checks: read) is narrower: put its client id there instead.

The token lies encrypted (AES-256-GCM) beside its key, both readable by you only: that protects a copied database, not a stolen account of the machine. Issues, the pull request and the merge happen by a press.

## Tests

`npm test`, `npm run coverage`, `npm run e2e` (needs Playwright with Chromium; `SHOTS=folder` keeps screenshots).
