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
          "/var/backups", "/etc/systemd/system", "/etc/letsencrypt", "/data", "/Users", "/etc/t27ai-bot.env"]
BOX = [f"User={USER}", f"Group={USER}", "NoNewPrivileges=yes", "CapabilityBoundingSet=", "AmbientCapabilities=", "ProtectSystem=strict",
       f"ReadWritePaths={HOME}", "PrivateTmp=yes", "PrivateDevices=yes", "ProtectKernelTunables=yes", "ProtectKernelModules=yes",
       "ProtectControlGroups=yes", "ProtectProc=invisible", "RestrictSUIDSGID=yes", "LockPersonality=yes",
       "RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX", "TemporaryFileSystem=/root:mode=0755 /home /srv /mnt",
       "InaccessiblePaths=" + " ".join(f"-{x}" for x in CLOSED), "MemoryMax=1500M", "TasksMax=256", "CPUQuota=150%"]
BOXED = set(os.environ.get("CREW_BOXED", "dsh").split())
FREE = ["hermes", "-p", "t27coder", "-z", "{text}"]
FREE_ENV = {**os.environ, "HOME": "/root", "PATH": "/root/.local/bin:/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
SEES = {"hermes": [f"BindReadOnlyPaths={HERMES}/hermes-agent {HERMES}/tools", f"BindPaths={HOME}/hermes:{PROFILE}", f"BindPaths={HOME}/installs:{HERMES}/installs"],
        "dsh": ["BindReadOnlyPaths=/root/deepseek-harness"]}


def furnish():
    """The folder of the box. The libraries of Hermes are seen in it, never copied and never written."""
    try:
        pwd.getpwnam(USER)
    except KeyError:
        subprocess.run(["useradd", "--system", "--home-dir", HOME, "--shell", "/usr/sbin/nologin", USER], check=True)
    for x in ("work", "home", "hermes", "installs"):
        os.makedirs(f"{HOME}/{x}", exist_ok=True)
    with open(f"{HOME}/dsh.yml", "w", encoding="utf-8") as f:
        f.write(DSH_PATCH)
    if not os.path.exists(f"{HOME}/hermes/config.yaml"):
        with open(f"{HOME}/hermes/config.yaml", "w", encoding="utf-8") as f:
            f.write(HERMES_CONFIG)
    for one in glob.glob(f"{HERMES}/installs/*/"):
        mine = f"{HOME}/installs/{os.path.basename(one[:-1])}"
        os.makedirs(mine, exist_ok=True)
        for x in os.scandir(one):
            if x.is_dir(follow_symlinks=False):
                os.makedirs(f"{mine}/{x.name}", exist_ok=True)
                if x.name in ("environments", "pm-runtime"):
                    SEES["hermes"].append(f"BindReadOnlyPaths={x.path}")
            elif x.is_file() and not os.path.exists(f"{mine}/{x.name}"):
                shutil.copyfile(x.path, f"{mine}/{x.name}")
    law = f"{os.path.dirname(os.path.abspath(__file__))}/AGENTS.md"
    if os.path.exists(law):
        for x in ("work", "home", "hermes"):
            shutil.copyfile(law, f"{HOME}/{x}/AGENTS.md")
    subprocess.run(["chown", "-R", f"{USER}:{USER}", HOME], check=True)
    os.chmod(HOME, 0o750)


def boxed(name, unit, line, wait):
    out = ["systemd-run", "--quiet", "--pipe", "--wait", "--collect", f"--unit={unit}", f"--working-directory={HOME}/work"]
    for x in [*BOX, *SEES[name], f"RuntimeMaxSec={int(wait) + 30}"]:
        out += ["-p", x]
    for k, v in ENV.items():
        out += ["-E", f"{k}={v}"]
    return out + ["--", *line]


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
        r = subprocess.Popen(boxed(name, unit, line, min(WAIT_MAX, wait)) if inside else line, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                             start_new_session=True, cwd=f"{HOME}/work", env=None if inside else FREE_ENV)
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
        print(json.dumps(ask(**json.load(sys.stdin)), ensure_ascii=False))
        sys.exit()
    furnish()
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
