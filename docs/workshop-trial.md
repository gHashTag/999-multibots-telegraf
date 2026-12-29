# The crew workshop: a trial beside the running gate

For whoever has the owner's yes to run it on `vps-fornex`. It was not run there. The running gate, its folder
`/var/lib/t27-crew`, its socket and the network rules in force are not touched: the trial has its own folder
`/var/lib/t27-try` and only CHECKS the network rules (`nft -c`). The commands in the box use no network.
If a step fails, stop, do section 5, report what it printed.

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

## 4. The network rules, checked and not applied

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

## 5. Remove

    ssh vps-fornex 'mountpoint -q /var/lib/t27-try/work/trial/dsh && umount /var/lib/t27-try/work/trial/dsh
      findmnt -rn -o TARGET | grep /var/lib/t27-try || rm -rf /var/lib/t27-try /root/t27-try-gate
      ls -d /var/lib/t27-try /root/t27-try-gate 2>/dev/null; systemctl is-active t27-crew'

Expected: no folder listed (a line from `findmnt` means something is still mounted: unmount it, do not delete),
and `active`. The user `t27crew` stays: the running gate has it.
