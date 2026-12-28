# The crew workshop: putting it on the server

What changes: the boxed DSH runs commands, opens public repositories, and the chat shows every step and the diff.
Rules: `apps/vibee-editor/packages/vibee-atoms/src/spec/crew-workshop.t27`. Server: `vps-fornex`.

Merging to `main` ships `deploy/t27-services` and the player by itself when GitHub Actions is on
(`.github/workflows/vps-deploy.yml`). The merge is the release: decide first.

## 0. Before

1. `ssh vps-fornex 'mkdir -p /root/t27-crew.bak && cp -a /opt/t27-agent/crew-gate.py /opt/t27-agent/AGENTS.md /opt/t27-agent/gate.json /opt/t27-passport/passport-server.cjs /root/t27-crew.bak/'`
2. Old run folders older than 48 h are removed at the first run. To keep them:
   `ssh vps-fornex 'tar -C /var/lib/t27-crew -czf /root/t27-crew.bak/work.tgz work'`
3. Owner's decision, separate from this release: `/etc/t27ai-bot.env` is mode 644, so anyone on the server can read it.
   The box hides it. Way to close it: `chmod 600 /etc/t27ai-bot.env`, then restart the bot and check it answers.
   Way back: `chmod 644`.

## 1. The services (gate and passport)

    VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-services.sh

Way back:

    ssh vps-fornex 'cd /root/t27-crew.bak && cp crew-gate.py AGENTS.md gate.json /opt/t27-agent/ && cp passport-server.cjs /opt/t27-passport/ && systemctl restart t27-crew t27-passport && nft delete table inet t27crew'

## 2. Check on the server (not tested before the release: the box itself)

The unit tests run the programs without systemd. These four were not measured on the server.

1. The wall is up: `nft list table inet t27crew`. If it is not there, `journalctl -u t27-crew | grep wall`; DSH then has no shell.
2. Mirrors are there (about a minute after the start): `ls /var/lib/t27-crew/mirrors`, three folders.
3. A real run. In app.t27.ai, as admin, say to DSH: "open t27-god-mode, add a line to README.md, show git log -1".
   Expected: a line that changes, commands with exit codes, a diff card. If DSH does not start at all, look at
   `journalctl -u t27-crew`: the two new things in the box are the empty `/var/lib` and a home folder per run.
4. The wall holds. Say to DSH: "run: curl -sS -m 5 http://127.0.0.1:2019/config/ ; curl -sS -m 5 http://127.0.0.1:5432".
   Both must be refused.

## 3. The screen

    VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-editor.sh

Way back: deploy the previous commit of `main` the same way.

## 4. Draft pull requests (only the owner; off until he does it)

Without a key the button answers "GitHub is not connected". To connect, the owner himself:

1. Makes a fine-grained GitHub token for only `t27`, `t27-god-mode`, `trinity`: Contents and Pull requests, read and write.
2. Puts it in `/root/.t27-crew-pr.key` on the server, `chmod 600` (a file others can read is refused).
3. `systemctl edit t27-crew`, adds `[Service]` and `Environment=CREW_PR_KEY_FILE=/root/.t27-crew-pr.key`, restarts it.

Way back: delete the file, `systemctl revert t27-crew`, restart, and revoke the token on GitHub.

Know before pressing: Hermes is not boxed and runs as root, so it could read this file. The box of DSH cannot.
If that is not acceptable, box Hermes first or do not add the key.

## What the box can reach

Of this server: name lookup and the model ladder (127.0.0.1:3131). No private network. The internet is open.
No new folder to write into: only `/var/lib/t27-crew/work`. Disk: at most 8 runs, 48 hours, 3 GB; under 6 GB free
no repository is opened. Measured on a Mac: three mirrors 30 MB, one tree of t27 575 MB.

## Not done

- `crew-workshop.t27` is in this repository only; its copy in `gHashTag/t27` is not made.
- Landlock would give the harness an inner sandbox of its own (`landlock-run` is not built on the server). Not tried.
- Team rooms show no steps yet: they can call `askCrewLive` (render `src/crew/routes.ts`) and `foldWork` (`agent-run.ts`).
