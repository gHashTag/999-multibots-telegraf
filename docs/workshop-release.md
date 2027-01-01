# The crew workshop: putting it on the server

What changes: the boxed DSH runs commands, opens public repositories, and the chat shows every step and the diff.
Rules: `apps/vibee-editor/packages/vibee-atoms/src/spec/crew-workshop.t27`. Server: `vps-fornex`.

**Merging to `main` is a release.** With GitHub Actions on, `.github/workflows/vps-deploy.yml` ships the services
and the player by itself. To release by hand instead, first: `gh workflow disable "VPS deploy"`
(back: `gh workflow enable "VPS deploy"`). Do section 0 BEFORE the merge either way.

## 0. Before

Trial beside the running gate first: `docs/workshop-trial.md`.

1.  The way back is the file that runs TODAY: `/opt/t27-agent/crew-gate.py` with `/data`, `/Users` and
    `/etc/t27ai-bot.env` closed (added on the server by the owner's yes). NOT `crew-gate.py.before-20261229`, which is
    the file without that line. Keep today's:

        ssh vps-fornex 'mkdir -p /root/t27-crew.bak && cp -a /opt/t27-agent/crew-gate.py /opt/t27-agent/AGENTS.md /opt/t27-agent/gate.json /opt/t27-passport/passport-server.cjs /root/t27-crew.bak/ && grep -c t27ai-bot.env /root/t27-crew.bak/crew-gate.py'

    The last number must not be 0.

2.  Nothing in `work` is removed by the new gate unless it wrote the run down itself (`/var/lib/t27-crew/register`).
    Folders of earlier runs, and files Hermes left there, stay; the journal names them (`"sweep": "not made by the gate"`).
3.  Owner's decision, separate from this release: `/etc/t27ai-bot.env` is mode 644, so anyone on the server can read it.
    The box hides it. Way to close it: `chmod 600 /etc/t27ai-bot.env`, then restart the bot and check it answers.
    Way back: `chmod 644`.

## 1. The services (gate and passport)

    VPS_SSH_DEST=vps-fornex bash bin/helpers/deploy-services.sh

Way back, released by hand:

    ssh vps-fornex 'systemctl stop t27-crew; for m in /var/lib/t27-crew/work/*/*; do mountpoint -q "$m" && umount -l "$m"; done
      cd /root/t27-crew.bak && cp crew-gate.py AGENTS.md gate.json /opt/t27-agent/ && cp passport-server.cjs /opt/t27-passport/
      nft delete table inet t27crew; systemctl restart t27-crew t27-passport'

Way back when `main` deployed it: the copies above alone are overwritten by the next push. Revert first,
on `main` (`git revert -m 1 <the merge commit>`, push by pull request), which ships the old code by itself; then run
the `umount` and `nft delete` lines above. In a hurry: `gh workflow disable "VPS deploy"`, restore by hand as above,
then revert, then enable it again.

A revert gives the file of `main` before this merge. It has the closed line only if branch `fix/crew-box-closed` was
merged before. If it was not, merge it first, or copy today's file back by hand and keep the workflow off.

Merge conflict to expect with that branch: one line in `deploy/t27-services/crew-gate.py`, the list `CLOSED`. Keep this
branch's version: there is no `CLOSED` list any more, the box starts from an empty root and never had those paths.

## 2. Check on the server (none of this was measured there)

The unit tests run the programs without systemd, `mkfs`, `mount` or `nft`.

1. The box is empty: `journalctl -u t27-crew | grep -E '"box"|"wall"'` prints nothing. `"box": "not clean"` lists what
   it could read and DSH does not start at all; `"wall": false` the same. That is the safe side: do not work around it.
2. Mirrors: `ls /var/lib/t27-crew/mirrors`, three folders. Disks: `findmnt | grep t27-crew` shows one per run and agent, 1.5 GB.
3. A real run. As admin say to DSH: "open t27-god-mode, add a line to README.md, show git log -1".
   Expected: a changing line, commands with exit codes, a diff card.
4. The box sees nothing of the server. Say: "run: ls / /etc /var/lib /data /Users /opt /root". No `/data`, no `/Users`,
   in `/etc` only the few names of the list, in `/opt` only zig, in `/root` only the program.
5. The wall holds: "run: curl -sS -m 5 http://127.0.0.1:2019/config/ ; curl -sS -m 5 http://127.0.0.1:5432". Both refused.
6. The disk holds: "run: dd if=/dev/zero of=big bs=1M count=3000". It must stop with "No space" or "File too large".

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

It starts from an empty root. Of this server it reads only the list in the spec (`SEEN`), the agent's program
without its `.git`, zig, the public mirrors and its own run folder. At the start the gate walks the box as its user;
anything else readable, and there is no shell.

Network: **the internet is open** (any address, TCP), so whatever is in the box can be sent out; that is why nothing
of the server is in it. The task's text and the owner's confirmed rules are in it. Of this machine: the model ladder
(127.0.0.1:3131). Name lookup only at the server's own resolvers, no other UDP, no private network.

Disk: each run has its own 1.5 GB filesystem; ended runs are kept at most 48 hours, 8 of them, 3 GB together.

A pull request: whatever the card does not show whole cannot be sent (a binary file, hidden characters, a patch over
40 000 characters or 120 000 together). Nor can an added line that holds a secret: a token of a known shape (test and
placeholder ones too), or a literal value after a name like `password`. The card names the file and the line; the value
is taken out, the agent reports again, and the new card can go up.

## Not done

- `crew-workshop.t27` is in this repository only; its copy in `gHashTag/t27` is not made.
- Landlock would give the harness an inner sandbox of its own (`landlock-run` is not built on the server). Not tried.
- Team rooms show no steps yet: they can call `askCrewLive` (render `src/crew/routes.ts`) and `foldWork` (`agent-run.ts`).
