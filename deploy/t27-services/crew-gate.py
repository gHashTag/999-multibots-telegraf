#!/usr/bin/env python3
"""The door to Hermes and DSH, the two agents that live on this server.

It listens on a unix socket that only root and the group of the passport's container can open: no port, no key.
The passport process stands in front and lets admins through (src/crew/routes.ts); here a line becomes one run of
the agent's own command, without a shell, and its answer comes back. DSH thinks with the ladder of this server
(127.0.0.1:3131), Hermes with the model of its own profile. One request and one answer, as JSON lines:

    {"do": "status"}  ("wake": true wakes at once)   -> {"ok": true, "crew": {"hermes": {"awake": true}, ...}}
    {"do": "ask", "agent": "hermes", "text": "..."}  -> {"ok": true, "text": "..."}
    {"do": "ask", ..., "wait": 900, "run": "id"}     a step of a run (GODMODE): more time, and it can be stopped
    {"do": "stop", "agent": "hermes", "run": "id"}   ends the program of that run and no other
    {"do": "file", "path": "...", "most": 20}        a finished file out of the work folder, and from nowhere else
    {"do": "think", "text": "...", "model": "auto"}  -> a model of the ladder, through the agent gate beside

DSH works in a box (issue 4222): a user of its own without any right to become root, one folder to write in, and
nothing of this server to read: no keys, no other service, no docker, no files of people. It is never run outside of it.
In the box, and behind the wall of its network, DSH has its shell (crew-workshop.t27): the harness's own inner
sandbox has no runner on this server (no bwrap, no built landlock-run), so every command of it was refused.
Hermes is NOT in the box yet: in it, on 2026-12-27, it answered "Gateway inaccessible: service_manager_unavailable".
Until that is solved it runs as before, as root, and its rights must not be widened. CREW_BOXED names who is boxed.
"""
import base64
import glob
import json
import os
import pwd
import re
import secrets
import shutil
import signal
import socketserver
import stat
import subprocess
import sys
import threading
import time
import urllib.request

SOCKET = os.environ.get("CREW_SOCKET", "/run/t27-crew/crew.sock")
HOME = os.environ.get("CREW_HOME", "/var/lib/t27-crew")
USER = "t27crew"
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import crew_workshop_gen as SPEC  # noqa: E402  the tables of automation/crew-workshop.t27

HERMES, PROFILE = "/root/.hermes", "/root/.hermes/profiles/box"
LADDER = "http://127.0.0.1:3131/v1"
MODEL = "glm-5.3-flash"
THINK = os.environ.get("CREW_THINK", "http://127.0.0.1:8093/think")
TEXT_MAX, WAIT_S, WAIT_MAX, THINK_S, AGAIN_S = 48000, 170, 900, 130, 600
FILE_MAX_MB = 20  # agent-run.t27 FILE_MB
GROUP = 65534  # the user of the passport's container

DSH_PATCH = f"""- id: llm-pi-ai
  name: "@deepseek-ai/dsh-llm-pi-ai"
  config:
    providers:
      t27-ladder:
        displayName: T27 ladder
        api: openai-completions
        baseURL: {LADDER}
        apiKeyEnv: T27_LOCAL_KEY
        models:
          - id: {MODEL}
            name: {MODEL}
            contextWindow: 131072
            maxTokens: 8192
- id: agent-default-model
  config:
    provider: t27-ladder
    model: {MODEL}
"""
RUN = {
    # "-z" is its one-shot door; "chat --query-file" answered invalid_params with the same profile.
    "hermes": [f"{HERMES}/hermes-agent/.hermes/bin/hermes", "-z", "{text}"],
    "dsh": ["/usr/bin/node", "/root/deepseek-harness/apps/cli/lib/bin.js", "headless", "--patch", f"{HOME}/dsh.yml", "-"],
}
ENV = {"HOME": f"{HOME}/home", "HERMES_HOME": PROFILE, "PATH": "/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
HERMES_CONFIG = f"""model:
  provider: custom
  base_url: {LADDER}
  default: {MODEL}
  api_key: local
security:
  allow_lazy_installs: false
platforms:
  telegram:
    enabled: false
"""
CLOSED = ["/opt", "/etc/caddy", "/var/lib/docker", "/run/docker.sock", "/run/containerd", "/run/t27-crew", "/var/lib/t27-files", "/var/log",
          "/var/backups", "/etc/systemd/system", "/etc/letsencrypt"]
CLOSED += SPEC.HIDDEN
BOX = [f"User={USER}", f"Group={USER}", "NoNewPrivileges=yes", "CapabilityBoundingSet=", "AmbientCapabilities=", "ProtectSystem=strict",
       "PrivateTmp=yes", "PrivateDevices=yes", "ProtectKernelTunables=yes", "ProtectKernelModules=yes",
       "ProtectControlGroups=yes", "ProtectProc=invisible", "RestrictSUIDSGID=yes", "LockPersonality=yes",
       "RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX", "TemporaryFileSystem=/root:mode=0755 /var/lib:mode=0755 /home /srv /mnt",
       "InaccessiblePaths=" + " ".join(f"-{x}" for x in CLOSED), "MemoryMax=1500M", "TasksMax=256", "CPUQuota=150%",
       f"LimitFSIZE={SPEC.FILE_LIMIT_MB}M"]
BOXED = set(os.environ.get("CREW_BOXED", "dsh").split())
FREE = ["hermes", "-p", "t27coder", "-z", "{text}"]
FREE_ENV = {**{k: v for k, v in os.environ.items() if k != SPEC.SHELL_VAR}, "HOME": "/root", "PATH": "/root/.local/bin:/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
# /var/lib is empty inside the box but for what is named here: the one folder to write in, the rest to read.
SEES = {"hermes": [f"BindReadOnlyPaths={HERMES}/hermes-agent {HERMES}/tools", f"BindPaths={HOME}/hermes:{PROFILE}", f"BindPaths={HOME}/installs:{HERMES}/installs",
                   f"BindPaths={HOME}/work {HOME}/home"],
        "dsh": ["BindReadOnlyPaths=/root/deepseek-harness", f"BindPaths={HOME}/work", f"BindReadOnlyPaths={HOME}/dsh.yml -{HOME}/AGENTS.md"]}
# Inside the box, as the user of the box: the folder of the run is made, the law is put in it, the program is run.
# Root never writes into a folder the agent can write into.
PRELUDE = 'mkdir -p -- "$1/.home" || exit 70; cp -f -- "$2" "$1/AGENTS.md" 2>/dev/null; cd -- "$1" || exit 70; shift 2; exec "$@"'
WALLED = False


def wall_rules(uid):
    """The network of the box's user: of this machine only name lookup and the models, and no private network."""
    ports = ", ".join(str(x) for x in SPEC.OWN_PORTS)
    lines = [f"meta skuid != {uid} accept", "udp dport 53 accept", f"fib daddr type local tcp dport {{ {ports} }} accept",
             "fib daddr type local reject", f"ip daddr {{ {', '.join(SPEC.PRIVATE_NETS)} }} reject", "ip6 daddr { fc00::/7, fe80::/10 } reject"]
    body = "\n".join(f"        {x}" for x in lines)
    return ("add table inet t27crew\ndelete table inet t27crew\ntable inet t27crew {\n    chain out {\n"
            f"        type filter hook output priority 0; policy accept;\n{body}\n    }}\n}}\n")


def wall():
    """Puts the wall up. Without it there is no shell: the services of this machine listen without a password."""
    global WALLED
    try:
        r = subprocess.run(["nft", "-f", "-"], input=wall_rules(pwd.getpwnam(USER).pw_uid), capture_output=True, text=True, timeout=30, check=False)
        WALLED = r.returncode == 0
    except (OSError, KeyError, subprocess.SubprocessError):
        WALLED = False
    if not WALLED:
        print(json.dumps({"wall": False, "why": "nft refused: no shell for anyone"}), flush=True)
    return WALLED


def shell_open(name, inside):
    have = {"listed": name in SPEC.SHELL_AGENTS, "boxed": inside, "walled": WALLED}
    return all(have[x] for x in SPEC.SHELL_NEEDS)


def env_for(name, inside, run):
    """The environment of one run. The open mode of the harness is set here and nowhere else."""
    if not inside:
        return dict(FREE_ENV)
    env = dict(ENV)
    if name == "dsh":
        env["HOME"] = f"{HOME}/work/{run}/.home"  # a home per run: what one run leaves there orders no other
    if shell_open(name, inside):
        env[SPEC.SHELL_VAR] = SPEC.SHELL_MODE
    return env


def furnish():
    """The folder of the box. The libraries of Hermes are seen in it, never copied and never written."""
    try:
        pwd.getpwnam(USER)
    except KeyError:
        subprocess.run(["useradd", "--system", "--home-dir", HOME, "--shell", "/usr/sbin/nologin", USER], check=True)
    os.makedirs(HOME, exist_ok=True)
    os.chown(HOME, 0, pwd.getpwnam(USER).pw_gid)  # the folder of folders is root's: nothing in it can be swapped for a link
    os.chmod(HOME, 0o750)
    for x in ("work", "home", "hermes", "installs"):
        if os.path.islink(f"{HOME}/{x}"):
            os.unlink(f"{HOME}/{x}")
        os.makedirs(f"{HOME}/{x}", exist_ok=True)
        os.chown(f"{HOME}/{x}", pwd.getpwnam(USER).pw_uid, pwd.getpwnam(USER).pw_gid)
    write_own(f"{HOME}/dsh.yml", DSH_PATCH)
    law = f"{HERE}/AGENTS.md"
    if os.path.exists(law):
        with open(law, encoding="utf-8") as f:
            text = f.read()
        write_own(f"{HOME}/AGENTS.md", text)
        for x in ("home", "hermes"):
            write_new(f"{HOME}/{x}/AGENTS.md", text, replace=True)
    write_new(f"{HOME}/hermes/config.yaml", HERMES_CONFIG)
    for one in glob.glob(f"{HERMES}/installs/*/"):
        mine = f"{HOME}/installs/{os.path.basename(one[:-1])}"
        if os.path.islink(mine):
            os.unlink(mine)
        os.makedirs(mine, exist_ok=True)
        for x in os.scandir(one):
            if x.is_dir(follow_symlinks=False):
                if not os.path.islink(f"{mine}/{x.name}"):
                    os.makedirs(f"{mine}/{x.name}", exist_ok=True)
                if x.name in ("environments", "pm-runtime"):
                    SEES["hermes"].append(f"BindReadOnlyPaths={x.path}")
            elif x.is_file():
                with open(x.path, "rb") as f:
                    write_new(f"{mine}/{x.name}", f.read())
    subprocess.run(["chown", "-R", "-P", f"{USER}:{USER}", f"{HOME}/home", f"{HOME}/hermes", f"{HOME}/installs"], check=True)


def write_own(path, text):
    """A file of root in the folder of root: the agent reads it and cannot change it."""
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    os.chown(path, 0, pwd.getpwnam(USER).pw_gid)
    os.chmod(path, 0o640)


def write_new(path, data, replace=False):
    """A file in a folder the agent can write into: never through a link it may have left there."""
    if replace and os.path.lexists(path):
        os.unlink(path)
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644)
    except FileExistsError:
        return
    with os.fdopen(fd, "wb") as f:
        f.write(data.encode() if isinstance(data, str) else data)


def boxed(name, unit, line, wait, run):
    out = ["systemd-run", "--quiet", "--pipe", "--wait", "--collect", f"--unit={unit}", f"--working-directory={HOME}/work"]
    for x in [*BOX, *SEES[name], f"RuntimeMaxSec={int(wait) + 30}"]:
        out += ["-p", x]
    for k, v in env_for(name, True, run).items():
        out += ["-E", f"{k}={v}"]
    return out + ["--", "/bin/sh", "-c", PRELUDE, "crew", f"{HOME}/work/{run}", f"{HOME}/AGENTS.md", *line]


state = {name: {"awake": False, "at": 0.0, "why": "not asked yet"} for name in RUN}
turn = {name: threading.Lock() for name in RUN}
running = {}  # agent -> (run, program, unit)


def clean(text):
    text = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text)
    keep = [x for x in text.splitlines() if not re.match(r"^\s*(session_id:|session:|resume this session|\[trinity-ui-kit\]|dsh: skipping)", x, re.I)]
    return "\n".join(keep).strip()


def end(program, unit):
    # The program of the box is a child of systemd, not ours: the unit is stopped, then the one who waits for it.
    subprocess.run(["systemctl", "stop", f"{unit}.service"], capture_output=True, timeout=60, check=False)
    try:
        os.killpg(program.pid, signal.SIGTERM)
    except OSError:
        pass


def stop(name, run):
    mine, program, unit = running.get(name, ("", None, ""))
    if program and run and mine == run:
        end(program, unit)
        return {"ok": True}
    return {"ok": False, "error": "not running"}


def hand_over(path, most):
    """One plain file of the work folder. The opened file is looked at, not its name: a link leads nowhere."""
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC)
    except (OSError, ValueError):
        return {"ok": False, "error": "no file"}
    with os.fdopen(fd, "rb") as f:
        s = os.fstat(f.fileno())
        real = os.readlink(f"/proc/self/fd/{f.fileno()}")
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or not real.startswith(f"{os.path.realpath(HOME)}/work/"):
            return {"ok": False, "error": "closed"}
        if s.st_size > min(FILE_MAX_MB, most) * 1048576:
            return {"ok": False, "error": "too large"}
        return {"ok": True, "data": base64.b64encode(f.read()).decode()}


def think(text, model):
    body = json.dumps({"prompt": text[:TEXT_MAX], "model": model}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(THINK, body, {"Content-Type": "application/json"}), timeout=THINK_S) as r:
            said = json.loads(r.read(400000))
        return {"ok": True, "text": said["text"], "model": said.get("model", "")}
    except Exception as e:  # no rung answered, or the gate is down
        return {"ok": False, "error": type(e).__name__}


def ask(name, text, wait=WAIT_S, run=""):
    if not turn[name].acquire(timeout=5):
        return {"ok": False, "error": "busy"}
    try:
        text = text[:TEXT_MAX].replace("\0", "")
        line = [text if x == "{text}" else x for x in (RUN[name] if name in BOXED else FREE)]
        unit = f"t27-box-{name}-{secrets.token_hex(4)}"
        inside = name in BOXED
        run_dir = run if re.match(SPEC.TRACE, run) else secrets.token_hex(9)
        r = subprocess.Popen(boxed(name, unit, line, min(WAIT_MAX, wait), run_dir) if inside else line, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                             start_new_session=True, cwd=f"{HOME}/work", env=None if inside else env_for(name, False, run_dir))
        running[name] = (run, r, unit)
        out, err = r.communicate("" if text in line else text, timeout=max(1, min(WAIT_MAX, wait)))
        said = clean(out)
        good = r.returncode == 0 and bool(said)
        why = "" if good else (clean(err) or said or f"exit {r.returncode}")[-300:]
    except subprocess.TimeoutExpired:
        end(r, unit)
        try:
            r.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(r.pid, signal.SIGKILL)
        good, said, why = False, "", "too slow"
    except OSError as e:
        good, said, why = False, "", type(e).__name__
    finally:
        running.pop(name, None)
        turn[name].release()
    state[name] = {"awake": good or why == "too slow", "at": time.time(), "why": why}
    print(json.dumps({"agent": name, "ok": good, "why": why[:160]}), flush=True)
    return {"ok": True, "text": said} if good else {"ok": False, "error": why}


def wake(name):
    threading.Thread(target=ask, args=(name, "Answer with one word: pong"), daemon=True).start()


class Door(socketserver.StreamRequestHandler):
    def handle(self):
        try:
            q = json.loads(self.rfile.readline(200000))
            name = q.get("agent")
            if q.get("do") == "status":
                for n, s in state.items():
                    if not s["awake"] and (q.get("wake") or time.time() - s["at"] > AGAIN_S) and not turn[n].locked():
                        wake(n)
                out = {"ok": True, "crew": {n: {"awake": s["awake"]} for n, s in state.items()}}
            elif q.get("do") == "ask" and name in RUN and str(q.get("text", "")).strip():
                out = ask(name, str(q["text"]), int(q.get("wait") or WAIT_S), str(q.get("run") or ""))
            elif q.get("do") == "stop" and name in RUN:
                out = stop(name, str(q.get("run") or ""))
            elif q.get("do") == "file":
                out = hand_over(str(q.get("path") or ""), int(q.get("most") or FILE_MAX_MB))
            elif q.get("do") == "think" and str(q.get("text", "")).strip():
                out = think(str(q["text"]), str(q.get("model") or "auto"))
            else:
                out = {"ok": False, "error": "bad request"}
        except (ValueError, AttributeError):
            out = {"ok": False, "error": "bad request"}
        try:
            self.wfile.write(json.dumps(out).encode() + b"\n")
        except OSError:
            pass


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


if __name__ == "__main__":
    if sys.argv[1:] == ["--ask"]:  # by hand: crew-gate.py --ask < line.json
        furnish()
        wall()
        print(json.dumps(ask(**json.load(sys.stdin)), ensure_ascii=False))
        sys.exit()
    furnish()
    wall()
    folder = os.path.dirname(SOCKET)
    os.makedirs(folder, exist_ok=True)
    if os.path.exists(SOCKET):
        os.unlink(SOCKET)
    with Server(SOCKET, Door) as s:
        if os.geteuid() == 0:
            os.chown(folder, 0, GROUP)
            os.chown(SOCKET, 0, GROUP)
        os.chmod(folder, 0o750)
        os.chmod(SOCKET, 0o660)
        for one in RUN:
            wake(one)
        s.serve_forever()
