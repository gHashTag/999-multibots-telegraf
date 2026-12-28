#!/usr/bin/env python3
"""The door to Hermes and DSH, the two agents that live on this server.

It listens on a unix socket that only root and the group of the passport's container can open: no port, no key.
The passport process stands in front and lets admins through (src/crew/routes.ts); here a line becomes one run of
the agent's own command, without a shell, and its answer comes back. DSH thinks with the ladder of this server
(127.0.0.1:3131), Hermes with the model of its own profile. One request and one answer, as JSON lines:

    {"do": "status"}  ("wake": true wakes at once)   -> {"ok": true, "crew": {"hermes": {"awake": true}, ...}}
    {"do": "ask", "agent": "hermes", "text": "...", "run": "trace id"}  -> {"ok": true, "text": "...", "trace": "..."}
    {"do": "ask", ..., "stream": true}                before the answer, one line per step of DSH: {"ev": "tool" | "done" | "diff"}
    {"do": "ask", ..., "wait": 900, "run": "id"}     a step of a run (GODMODE): more time, and it can be stopped
    {"do": "pr", "run": "id", "repo": "t27"}          a DRAFT pull request of what that run committed, outside the box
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
import tempfile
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
    "dsh": ["/usr/bin/node", "/root/deepseek-harness/apps/cli/lib/bin.js", "headless", "--patch", f"{HOME}/dsh.yml", "--json", "-"],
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
FREE_ENV = {**{k: v for k, v in os.environ.items() if k not in (SPEC.SHELL_VAR, "CREW_PR_KEY_FILE")}, "HOME": "/root", "PATH": "/root/.local/bin:/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
# /var/lib is empty inside the box but for what is named here: the one folder to write in, the rest to read.
SEES = {"hermes": [f"BindReadOnlyPaths={HERMES}/hermes-agent {HERMES}/tools", f"BindPaths={HOME}/hermes:{PROFILE}", f"BindPaths={HOME}/installs:{HERMES}/installs",
                   f"BindPaths={HOME}/work {HOME}/home"],
        "dsh": ["BindReadOnlyPaths=/root/deepseek-harness", f"BindPaths={HOME}/work", f"BindReadOnlyPaths={HOME}/dsh.yml -{HOME}/AGENTS.md {HOME}/bin -{HOME}/mirrors"]}
# Inside the box, as the user of the box: the folder of the run is made, the law is put in it, the program is run.
# Root never writes into a folder the agent can write into.
PRELUDE = ('mkdir -p -- "$1/.home" || exit 70; cp -f -- "$2" "$1/AGENTS.md" 2>/dev/null; cd -- "$1" || exit 70; shift 2; '
           '"$@"; s=$?; [ -n "$CREW_RUN_DIR" ] && workshop report; exit $s')
# The workshop, as the box runs it: a tree of a public repository for one run, and at the end what the run changed.
# The mirror is root's and read only, so the tree is a clone that borrows its objects (--shared): a `git worktree`
# would have to write into the mirror, one mirror for all runs. It runs as the user of the box, never as root.
WORKSHOP = """#!/usr/bin/python3 -I
import json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(HERE + "/workshop.json"))
RUN_DIR = os.environ.get("CREW_RUN_DIR", "")
RUN = os.path.basename(RUN_DIR)


def git(tree, *args):
    r = subprocess.run(["git", "-c", "core.hooksPath=/dev/null", "-c", "core.quotePath=false", "-C", tree, *args], capture_output=True)
    if r.returncode:
        sys.exit("git " + args[0] + ": " + r.stderr.decode("utf-8", "replace")[-300:])
    return r.stdout.decode("utf-8", "replace")


def open_tree(name):
    repo = C["repos"].get(name)
    mirror = C["mirrors"] + "/" + name + ".git"
    if not repo or not os.path.isdir(mirror):
        sys.exit("not available. Public repositories of this run: " + (", ".join(n for n in C["repos"] if os.path.isdir(C["mirrors"] + "/" + n + ".git")) or "none"))
    tree = RUN_DIR + "/" + name
    if not os.path.isdir(tree + "/.git"):
        if shutil.disk_usage(RUN_DIR).free < C["free_min"]:
            sys.exit("the disk of the server is too full to open a repository")
        git(RUN_DIR, "clone", "--quiet", "--shared", "--no-checkout", mirror, tree)
        for key, value in (("remote.origin.url", repo["url"]), ("core.repositoryformatversion", "1"), ("extensions.partialclone", "origin"),
                           ("remote.origin.promisor", "true"), ("remote.origin.partialclonefilter", "blob:none")):
            git(tree, "config", key, value)
        git(tree, "checkout", "-q", "-B", C["prefix"] + RUN, "origin/" + repo["branch"])
        with open(tree + ".base", "w") as f:
            f.write(git(tree, "rev-parse", "HEAD").strip())
    print(tree)


def report():
    for name in C["repos"]:
        tree = RUN_DIR + "/" + name
        if not os.path.isdir(tree + "/.git") or not os.path.isfile(tree + ".base"):
            continue
        base = open(tree + ".base").read().strip()
        git(tree, "add", "-A")
        if git(tree, "status", "--porcelain").strip():
            git(tree, "commit", "-q", "--no-verify", "-m", "crew run " + RUN + ": what the run left")
        head = git(tree, "rev-parse", "HEAD").strip()
        if head == base:
            continue
        rows = [x.split("\\t", 2) for x in git(tree, "diff", "--no-renames", "--numstat", base, head).splitlines()]
        files = [{"path": p, "plus": int(a) if a.isdigit() else 0, "minus": int(d) if d.isdigit() else 0,
                  "patch": git(tree, "diff", "--no-renames", "--no-ext-diff", base, head, "--", p)[:C["patch_chars"] * 4]}
                 for a, d, p in rows[: C["files_max"]]]
        with open(tree + ".patch", "w") as f:
            f.write(git(tree, "format-patch", "--stdout", base + ".." + head))
        print(json.dumps({"type": "crew_workshop", "repo": name, "base": base, "commit": head, "branch": C["prefix"] + RUN,
                          "more": max(0, len(rows) - C["files_max"]), "files": files}), flush=True)


if not RUN_DIR:
    sys.exit("no run")
report() if sys.argv[1:] == ["report"] else open_tree(sys.argv[1] if sys.argv[1:] else "")
"""


def repo_url(i):
    return f"{SPEC.REPO_HOST}{SPEC.REPO_SLUGS[i]}"


def mirrors():
    """One mirror of each public repository, root's, by partial clone. Fetched when older than the rule says."""
    os.makedirs(f"{HOME}/mirrors", exist_ok=True)
    # No login of anyone: what cannot be read by everyone cannot be mirrored, whatever the list says.
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1", "HOME": "/nonexistent", "GIT_ASKPASS": "/bin/false"}
    for i, name in enumerate(SPEC.REPO_NAMES):
        at = f"{HOME}/mirrors/{name}.git"
        try:
            if not os.path.isdir(at):
                shutil.rmtree(f"{at}.tmp", ignore_errors=True)
                subprocess.run(["git", "clone", "--quiet", "--bare", "--single-branch", "--branch", SPEC.REPO_BRANCHES[i], "--filter=blob:none", repo_url(i), f"{at}.tmp"], env=env, check=True, capture_output=True, timeout=900)
                subprocess.run(["git", "-C", f"{at}.tmp", "config", "gc.auto", "0"], check=True)  # runs borrow these objects
                os.rename(f"{at}.tmp", at)
            elif time.time() - os.path.getmtime(at) > SPEC.MIRROR_FRESH_MIN * 60:
                subprocess.run(["git", "-C", at, "fetch", "--quiet", "--filter=blob:none", "origin", f"+refs/heads/{SPEC.REPO_BRANCHES[i]}:refs/heads/{SPEC.REPO_BRANCHES[i]}"], env=env, check=True, capture_output=True, timeout=300)
                os.utime(at)
        except (OSError, subprocess.SubprocessError) as e:
            print(json.dumps({"mirror": name, "ok": False, "why": type(e).__name__}), flush=True)


def open_repos():
    """The repositories a run can really open now."""
    try:
        if shutil.disk_usage(HOME).free < SPEC.FREE_MIN_GB * 2**30:
            return []
    except OSError:
        return []
    return [n for n in SPEC.REPO_NAMES if os.path.isdir(f"{HOME}/mirrors/{n}.git")]


def size(path):
    total = 0
    for folder, _, files in os.walk(path):
        for f in files:
            try:
                total += os.lstat(f"{folder}/{f}").st_blocks * 512
            except OSError:
                pass
    return total


def sweep(busy=()):
    """The work of old runs goes away: too old, too many, or too large together. Only folders named like a run."""
    try:
        found = [x for x in os.scandir(f"{HOME}/work") if x.is_dir(follow_symlinks=False) and re.match(SPEC.TRACE, x.name)]
    except OSError:
        return
    found.sort(key=lambda x: x.stat(follow_symlinks=False).st_mtime, reverse=True)
    kept, total = 0, 0
    for x in found:
        if x.name in busy:
            continue
        old = time.time() - x.stat(follow_symlinks=False).st_mtime > SPEC.KEEP_HOURS * 3600
        total += size(x.path)
        if old or kept >= SPEC.RUNS_KEEP or total > SPEC.DISK_MB * 1048576:
            shutil.rmtree(x.path, ignore_errors=True)  # never follows a link out
        else:
            kept += 1


def furnish_workshop():
    os.makedirs(f"{HOME}/bin", exist_ok=True)
    conf = {"mirrors": f"{HOME}/mirrors", "prefix": SPEC.PR_PREFIX, "files_max": SPEC.FILES_MAX, "patch_chars": SPEC.PATCH_CHARS,
            "free_min": SPEC.FREE_MIN_GB * 2**30,
            "repos": {n: {"url": repo_url(i), "branch": SPEC.REPO_BRANCHES[i]} for i, n in enumerate(SPEC.REPO_NAMES)}}
    for name, text, mode in (("workshop", WORKSHOP, 0o750), ("workshop.json", json.dumps(conf), 0o640)):
        write_own(f"{HOME}/bin/{name}", text, mode)


def box_env(run):
    """What git and the workshop need inside the box. The mirrors are root's, so git must be told they are meant."""
    who = {"GIT_AUTHOR_NAME": "t27 crew", "GIT_AUTHOR_EMAIL": "crew@t27.ai", "GIT_COMMITTER_NAME": "t27 crew", "GIT_COMMITTER_EMAIL": "crew@t27.ai"}
    return {**who, "PATH": f"{HOME}/bin:{ENV['PATH']}", "CREW_RUN_DIR": f"{HOME}/work/{run}",
            "GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "safe.directory", "GIT_CONFIG_VALUE_0": "*", "GIT_TERMINAL_PROMPT": "0"}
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
        env.update(box_env(run))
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
    furnish_workshop()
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


def write_own(path, text, mode=0o640):
    """A file of root in the folder of root: the agent reads it and cannot change it."""
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    if os.geteuid() == 0:
        os.chown(path, 0, pwd.getpwnam(USER).pw_gid)
    os.chmod(path, mode)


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


SECRET = [re.compile(x) for x in SPEC.SECRETS]


def redact(text):
    for one in SECRET:
        text = one.sub(SPEC.SECRET_CUT, text)
    return text


def short(text, most):
    return text if len(text) <= most else text[: most - 1] + "\u2026"


class Seeing:
    """The harness's event stream, told on as the chat shows it. Secrets are cut before anything is shortened."""

    def __init__(self, emit):
        self.emit, self.steps, self.log, self.trees, self.final, self.plain = emit, {}, [], [], None, []

    def line(self, raw):
        try:
            e = json.loads(raw)
            kind = e["type"]
        except (ValueError, KeyError, TypeError):
            self.plain.append(raw)  # not the harness's stream: Hermes answers in plain words
            return
        if kind == "tool_call":
            self.call(e)
        elif kind == "tool_result":
            self.result(e)
        elif kind == "crew_workshop":
            self.diff(e)
        elif kind == "final":
            self.final = str(e.get("text") or "")

    def call(self, e):
        tool, given = str(e.get("tool")), e.get("input") if isinstance(e.get("input"), dict) else {}
        kind = ("command" if tool in SPEC.COMMAND_TOOLS else "read" if tool in SPEC.READ_TOOLS
                else "write" if tool in SPEC.WRITE_TOOLS else "other")
        what = str(next((given[k] for k in ("command", "file_path", "path", "pattern", "url") if given.get(k)), ""))
        step = {"ev": "tool", "id": str(e.get("callId")), "tool": tool, "kind": kind, "what": short(redact(what), SPEC.WHAT_CHARS)}
        self.steps[step["id"]] = step
        self.tell(step)

    def result(self, e):
        lines = redact(str(e.get("result") or "")).rstrip("\n").split("\n")
        step = self.steps.get(str(e.get("callId")), {})
        ok, code = e.get("status") == "completed", None
        if step.get("kind") == "command":
            mark = re.search(r"\[exit code: (\d+)\]$", lines[-1])
            stopped = re.search(r"\[(killed by signal|timed out|stopped)[^\]]*\]$", lines[-1])
            if mark:
                code, lines = int(mark.group(1)), lines[:-1]
            elif not stopped and not e.get("truncated"):  # a cut result has lost its end, where the code stands
                code = 0 if ok else None
            ok = ok and code == 0
        kept = [short(x, SPEC.LINE_CHARS) for x in lines[-SPEC.TAIL_LINES:]]
        done = {"ev": "done", "id": str(e.get("callId")), "ok": ok, "exit": code, "tail": "\n".join(kept),
                "cut": max(0, len(lines) - len(kept)), "clipped": bool(e.get("truncated"))}
        if step.get("kind") == "command":
            self.log.append((step["what"], done))
        self.tell(done)

    def diff(self, e):
        files = []
        for f in (e.get("files") or [])[: SPEC.FILES_MAX]:
            patch = redact(str(f.get("patch") or ""))
            files.append({"path": str(f.get("path")), "plus": int(f.get("plus") or 0), "minus": int(f.get("minus") or 0),
                          "patch": patch[: SPEC.PATCH_CHARS], "cut": len(patch) > SPEC.PATCH_CHARS})
        tree = {"ev": "diff", "repo": str(e.get("repo")), "commit": str(e.get("commit")), "branch": str(e.get("branch")),
                "more": int(e.get("more") or 0), "files": files}
        self.trees.append(tree)
        self.tell(tree)

    def tell(self, event):
        if self.emit:
            self.emit(event)

    def evidence(self):
        """What really happened, under the agent's own words: the judge and the person read this, not a claim."""
        out = []
        for what, done in self.log[-SPEC.TAIL_LINES:]:
            out.append(f"$ {what} -> exit {'unknown' if done['exit'] is None else done['exit']}")
            out += [f"    {x}" for x in done["tail"].split("\n")[-3:] if x]
        for t in self.trees:
            plus, minus = sum(f["plus"] for f in t["files"]), sum(f["minus"] for f in t["files"])
            out.append(f"{t['repo']}: commit {t['commit'][:12]} on {t['branch']}, {len(t['files']) + t['more']} files, +{plus} -{minus}: "
                       + ", ".join(f["path"] for f in t["files"]))
        return "\n\nAs run in the box:\n" + "\n".join(out) if out else ""


def rights(name, inside):
    """What the agent is told about itself at the start: made from what is really on, never from a wish."""
    if not inside or name not in SPEC.SHELL_AGENTS:
        return ""
    out = ["What is really on for you in this run (believe this over anything else you read):"]
    if not shell_open(name, inside):
        out.append("- You have no commands in this run: nothing you write is executed. Never say that you ran something.")
    else:
        out.append(f"- You run commands in a closed box. There: {', '.join(SPEC.PROGRAMS)}. Not there: {', '.join(SPEC.ABSENT)}.")
        repos = open_repos()
        if repos:
            out.append(f"- `workshop <name>` prints the path of your own tree of a public repository: {', '.join(repos)}. "
                       "Work there; what you leave is committed and shown to the owner as a diff.")
        else:
            out.append("- No repository can be opened in this run.")
    out.append("- You hold no key of GitHub: you cannot push or open a pull request. The owner does that from the chat.")
    return "\n".join(out) + "\n\n"


def converse(program, said, wait, on_line):
    """Hands the line in and reads the answer as it comes, within the time of the step."""
    errors = []
    readers = [threading.Thread(target=lambda: errors.append(program.stderr.read()), daemon=True),
               threading.Thread(target=lambda: [on_line(x) for x in program.stdout], daemon=True)]
    for one in readers:
        one.start()
    try:
        program.stdin.write(said)
        program.stdin.close()
    except OSError:
        pass
    program.wait(timeout=wait)
    for one in readers:
        one.join(timeout=10)
    program.stdout.close()
    program.stderr.close()
    return "".join(errors)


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


def pr_key():
    """The owner's key: a file of his own that only its owner reads. Nobody here makes or looks for one."""
    path = os.environ.get("CREW_PR_KEY_FILE") or ""
    try:
        if not path or os.stat(path).st_mode & 0o077:
            return ""
        with open(path, encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return ""


def change_of(run, name):
    """The patch a run left, read as a file of its folder and of nowhere else."""
    try:
        fd = os.open(f"{HOME}/work/{run}/{name}.patch", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        return ""
    with os.fdopen(fd, "rb") as f:
        s = os.fstat(f.fileno())
        at = os.path.realpath(f"{HOME}/work/{run}")
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or at != f"{os.path.realpath(HOME)}/work/{run}" or s.st_size > SPEC.PR_PATCH_MB * 1048576:
            return ""
        return f.read().decode("utf-8", "surrogateescape")


def github(url, key, body):
    head = {"Authorization": f"Bearer {key}", "Accept": "application/vnd.github+json", "User-Agent": "t27-crew"}
    with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), head), timeout=60) as r:
        return json.loads(r.read(400000))


def open_pr(run, name):
    """Outside the box: the run's commits on a tree of root's own, one branch crew/<run>, a draft. Nothing is merged."""
    if not re.match(SPEC.TRACE, run) or name not in SPEC.REPO_NAMES:
        return {"ok": False, "error": "no such run"}
    key = pr_key()
    if not key:
        return {"ok": False, "error": SPEC.NOT_CONNECTED}
    i = SPEC.REPO_NAMES.index(name)
    base, branch = SPEC.REPO_BRANCHES[i], f"{SPEC.PR_PREFIX}{run}"
    patch = change_of(run, name)
    if not patch or name not in open_repos():
        return {"ok": False, "error": "nothing to send"}
    if branch in SPEC.PR_NEVER or branch == base:
        return {"ok": False, "error": "closed branch"}
    if redact(patch) != patch:
        return {"ok": False, "error": "a secret in the change"}
    signed = base64.b64encode(f"x-access-token:{key}".encode()).decode()
    # The key goes to git through the environment of one program, never its arguments and never the box.
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_COMMITTER_NAME": "t27 crew", "GIT_COMMITTER_EMAIL": "crew@t27.ai"}
    with tempfile.TemporaryDirectory() as tmp:
        def git(*args, extra=None):
            return subprocess.run(["git", "-c", "core.hooksPath=/dev/null", "-c", "core.quotePath=false", "-C", f"{tmp}/t", *args],
                                  env={**env, **(extra or {})}, input=None, check=True, capture_output=True, text=True, timeout=300).stdout
        try:
            subprocess.run(["git", "clone", "--quiet", "--shared", "--no-checkout", f"{HOME}/mirrors/{name}.git", f"{tmp}/t"], env=env, check=True, capture_output=True, timeout=300)
            for k, v in (("remote.origin.url", repo_url(i)), ("core.repositoryformatversion", "1"), ("extensions.partialclone", "origin"),
                         ("remote.origin.promisor", "true"), ("remote.origin.partialclonefilter", "blob:none")):
                git("config", k, v)
            git("checkout", "-q", "-B", branch, f"origin/{base}")
            with open(f"{tmp}/change", "w", encoding="utf-8", errors="surrogateescape") as f:
                f.write(patch)
            git("am", "--quiet", f"{tmp}/change")
            touched = git("diff", "--no-renames", "--name-only", f"origin/{base}", "HEAD").splitlines()
            if any(x.startswith(tuple(SPEC.PR_CLOSED)) for x in touched):
                return {"ok": False, "error": "a workflow in the change"}
            git("push", "--quiet", "origin", f"HEAD:refs/heads/{branch}",
                extra={"GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "http.extraheader", "GIT_CONFIG_VALUE_0": f"AUTHORIZATION: basic {signed}"})
            title = git("log", "-1", "--format=%s").strip()[:200]
            said = github(f"{SPEC.PR_API}{SPEC.REPO_SLUGS[i]}/pulls", key,
                          {"title": title, "head": branch, "base": base, "draft": SPEC.PR_DRAFT,
                           "body": f"Run {run} of the crew of app.t27.ai. A draft: nothing here was reviewed."})
            return {"ok": True, "url": str(said["html_url"])}
        except (OSError, KeyError, ValueError, subprocess.SubprocessError) as e:
            print(json.dumps({"pr": run, "ok": False, "why": type(e).__name__}), flush=True)
            return {"ok": False, "error": "git or GitHub refused"}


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


def ask(name, text, wait=WAIT_S, run="", emit=None):
    if not re.match(SPEC.TRACE, run):
        return {"ok": False, "error": "no trace"}  # INV-02: nothing starts that cannot be found again
    seen = Seeing(emit)
    if not turn[name].acquire(timeout=5):
        return {"ok": False, "error": "busy"}
    try:
        text = rights(name, name in BOXED) + text[:TEXT_MAX].replace("\0", "")
        line = [text if x == "{text}" else x for x in (RUN[name] if name in BOXED else FREE)]
        unit = f"t27-box-{name}-{secrets.token_hex(4)}"
        inside = name in BOXED
        if inside:
            sweep(busy={run, *(x[0] for x in list(running.values()))})
        r = subprocess.Popen(boxed(name, unit, line, min(WAIT_MAX, wait), run) if inside else line, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                             start_new_session=True, cwd=f"{HOME}/work", env=None if inside else env_for(name, False, run))
        running[name] = (run, r, unit)
        err = converse(r, "" if text in line else text, max(1, min(WAIT_MAX, wait)), seen.line)
        said = redact(clean(seen.final if seen.final is not None else "".join(seen.plain)))
        good = r.returncode == 0 and bool(said)
        why = "" if good else (clean(err) or said or f"exit {r.returncode}")[-300:]
    except subprocess.TimeoutExpired:
        end(r, unit)
        try:
            r.wait(timeout=10)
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
    if good:
        return {"ok": True, "text": said + seen.evidence(), "trace": run}
    return {"ok": False, "error": redact(why), "trace": run}


def keep_mirrors():
    while True:
        mirrors()
        time.sleep(SPEC.MIRROR_FRESH_MIN * 60)


def wake(name):
    threading.Thread(target=ask, args=(name, "Answer with one word: pong", WAIT_S, "wake-pong"), daemon=True).start()


class Door(socketserver.StreamRequestHandler):
    def say(self, line):
        try:
            self.wfile.write(json.dumps(line).encode() + b"\n")
            self.wfile.flush()
        except (OSError, ValueError):
            pass  # who listened has gone; the run goes on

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
                out = ask(name, str(q["text"]), int(q.get("wait") or WAIT_S), str(q.get("run") or ""), self.say if q.get("stream") else None)
            elif q.get("do") == "stop" and name in RUN:
                out = stop(name, str(q.get("run") or ""))
            elif q.get("do") == "pr":
                out = open_pr(str(q.get("run") or ""), str(q.get("repo") or ""))
            elif q.get("do") == "file":
                out = hand_over(str(q.get("path") or ""), int(q.get("most") or FILE_MAX_MB))
            elif q.get("do") == "think" and str(q.get("text", "")).strip():
                out = think(str(q["text"]), str(q.get("model") or "auto"))
            else:
                out = {"ok": False, "error": "bad request"}
        except (ValueError, AttributeError):
            out = {"ok": False, "error": "bad request"}
        self.say(out)


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


if __name__ == "__main__":
    if sys.argv[1:] == ["--ask"]:  # by hand: crew-gate.py --ask < line.json
        furnish()
        wall()
        print(json.dumps(ask(**{"run": f"hand-{secrets.token_hex(6)}", **json.load(sys.stdin)}), ensure_ascii=False))
        sys.exit()
    furnish()
    wall()
    threading.Thread(target=keep_mirrors, daemon=True).start()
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
