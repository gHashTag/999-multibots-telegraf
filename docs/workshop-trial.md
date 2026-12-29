# The crew workshop: a trial beside the running gate

For whoever has the owner's yes to run it on `vps-fornex`. It was not run there. The running gate, its folder
`/var/lib/t27-crew`, its socket and the network rules in force are not touched: the trial has its own folder
`/var/lib/t27-try` and only CHECKS the network rules (`nft -c`). Network: step 4 reads one public repository from
GitHub, from the server and from the box; nothing is sent.
If a step fails, stop, do section 7, report what it printed.

## 1. Copy

From a checkout of this branch:

    ssh vps-fornex 'mkdir -m 700 /root/t27-try-gate'
    scp deploy/t27-services/crew-gate.py deploy/t27-services/crew_workshop_gen.py deploy/t27-services/AGENTS.md vps-fornex:/root/t27-try-gate/

## 2. Furnish and walk the box

    ssh vps-fornex 'cd /root/t27-try-gate && CREW_HOME=/var/lib/t27-try python3 - ' <<'PY'
    import importlib.util
    spec = importlib.util.spec_from_file_location("g", "/root/t27-try-gate/crew-gate.py")
    g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
    assert g.HOME == "/var/lib/t27-try"
    g.furnish()
    print("box clean:", g.check_box())
    print("found:", g.FOUND)
    PY

Expected: `box clean: True`, and `found` names at least `git`, `python3`, `zig`.

## 3. One command in the box, on a disk of its own, then unmount

    ssh vps-fornex 'cd /root/t27-try-gate && CREW_HOME=/var/lib/t27-try python3 - ' <<'PY'
    import importlib.util
    spec = importlib.util.spec_from_file_location("g", "/root/t27-try-gate/crew-gate.py")
    g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
    assert g.HOME == "/var/lib/t27-try"
    g.furnish()
    print("disk:", g.disk("trial", "dsh"))
    line = ["/bin/sh", "-c", "id -un; pwd; ls /; ls /etc /root; df -h . | tail -1; git --version; zig version"]
    r = g.system(g.boxed("dsh", "t27-try-one", line, 60, "trial"), input="", timeout=120)
    print(r.returncode, r.stdout, r.stderr)
    print("unmounted:", g.system(["umount", f"{g.HOME}/work/trial/dsh"]).returncode == 0)
    PY

Expected: user `t27crew`, the folder `/var/lib/t27-try/work/trial/dsh`, no `/data` or `/Users`, a disk of 1.5 GB,
`unmounted: True`.

## 4. The agent's program starts in the box; one mirror, one change, one card

    ssh vps-fornex 'cd /root/t27-try-gate && CREW_HOME=/var/lib/t27-try python3 - ' <<'PY'
    import importlib.util
    spec = importlib.util.spec_from_file_location("g", "/root/t27-try-gate/crew-gate.py")
    g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
    assert g.HOME == "/var/lib/t27-try"
    r = g.system(g.boxed("dsh", "t27-try-help", [*g.RUN["dsh"][:2], "--help"], 60, "trial"), input="", timeout=120)
    print("help:", r.returncode, r.stdout[:600], r.stderr[-600:])
    i = g.SPEC.REPO_NAMES.index("t27-god-mode")  # the small one only
    g.SPEC.REPO_NAMES, g.SPEC.REPO_SLUGS, g.SPEC.REPO_BRANCHES = [[x[i]] for x in (g.SPEC.REPO_NAMES, g.SPEC.REPO_SLUGS, g.SPEC.REPO_BRANCHES)]
    g.furnish()
    g.mirrors()
    print("open:", g.open_repos())
    print("disk:", g.disk("trial-collect", "dsh"))
    line = ["/bin/sh", "-c", 'set -e; cd "$(workshop t27-god-mode)"; echo trial >> README.md; workshop report']
    r = g.system(g.boxed("dsh", "t27-try-change", line, 300, "trial-collect"), input="", timeout=360)
    print("change:", r.returncode, r.stderr[-600:])
    card = g.collect("trial-collect", "t27-god-mode")
    print({k: v for k, v in card.items() if k != "files"} if card else card)
    print([(f["path"], f["plus"], f["minus"]) for f in (card or {}).get("files", [])])
    PY

Expected: `help: 0` with the usage of the program, `open: ['t27-god-mode']`, `change: 0`, and a card with a commit,
`blocked: ''` and `README.md` `+1`. This runs `git` under the new limits of memory, time and size on Linux for the
first time.

## 5. The network rules, checked and not applied

    ssh vps-fornex 'cd /root/t27-try-gate && CREW_HOME=/var/lib/t27-try python3 - ' <<'PY'
    import importlib.util, pwd, subprocess
    spec = importlib.util.spec_from_file_location("g", "/root/t27-try-gate/crew-gate.py")
    g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
    names = g.resolvers()
    print("resolvers:", names)
    text = g.wall_rules(pwd.getpwnam(g.USER).pw_uid, names)
    print(subprocess.run(["nft", "-c", "-f", "-"], input=text, text=True, capture_output=True))
    PY

Expected: at least one resolver and `returncode=0`.

## 6. Not tried by this

- The model call: the program is started with `--help` only; no task, no ladder, no streamed events.
- The wall really set: the rules are only checked, never applied; nothing here shows the box is walled.
- The push: no key, nothing goes to GitHub, no pull request.
- Also the gate as a service: its socket, the passport, the screen.

## 7. Remove

    ssh vps-fornex 'for m in /var/lib/t27-try/work/*/*; do mountpoint -q "$m" && umount "$m"; done
      findmnt -rn -o TARGET | grep /var/lib/t27-try || rm -rf /var/lib/t27-try /root/t27-try-gate
      ls -d /var/lib/t27-try /root/t27-try-gate 2>/dev/null; systemctl is-active t27-crew'

Expected: no folder listed (a line from `findmnt` means something is still mounted: unmount it, do not delete),
and `active`. The user `t27crew` stays: the running gate has it.
