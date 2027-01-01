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
    {"do": "pr", "run": "id", "repo": "t27", "commit": "sha"}   a DRAFT pull request of exactly the commit that was shown
    {"do": "stop", "agent": "hermes", "run": "id"}   ends the program of that run and no other
    {"do": "file", "path": "...", "most": 20}        a finished file out of the work folder, and from nowhere else
    {"do": "think", "text": "...", "model": "auto"}  -> a model of the ladder, through the agent gate beside

DSH works in a box (issue 4222): a user of its own without any right to become root, one folder to write in, and
nothing of this server to read: no keys, no other service, no docker, no files of people. It is never run outside of it.
The box begins from an empty root and sees only the short list of crew-workshop.t27. In it, behind the wall of its
network and after a walk has found nothing else readable there, DSH has its shell (crew-workshop.t27): the harness's own inner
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
import resource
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
import unicodedata
import urllib.request
import zlib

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
BOX = [f"User={USER}", f"Group={USER}", "NoNewPrivileges=yes", "CapabilityBoundingSet=", "AmbientCapabilities=", "ProtectSystem=strict",
       f"RootDirectory={HOME}/root", "MountAPIVFS=yes", "PrivateDevices=yes", "ProtectKernelTunables=yes", "ProtectKernelModules=yes",
       "ProtectControlGroups=yes", "ProtectProc=invisible", "RestrictSUIDSGID=yes", "LockPersonality=yes",
       "RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX",
       f"TemporaryFileSystem=/tmp:mode=1777,size={SPEC.TMP_MB}M /var/tmp:mode=1777,size={SPEC.TMP_MB}M",
       "MemoryMax=1500M", "TasksMax=256", "CPUQuota=150%", f"LimitFSIZE={SPEC.FILE_LIMIT_MB}M"]
BOXED = set(os.environ.get("CREW_BOXED", "dsh").split())
FREE = ["hermes", "-p", "t27coder", "-z", "{text}"]
FREE_ENV = {**{k: v for k, v in os.environ.items() if k not in (SPEC.SHELL_VAR, "CREW_PR_KEY_FILE")}, "HOME": "/root", "PATH": "/root/.local/bin:/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
# What the one who is not the shell's program needs besides (Hermes, if it is ever boxed).
ALSO = {"hermes": [f"BindReadOnlyPaths={HERMES}/hermes-agent {HERMES}/tools", f"BindPaths={HOME}/hermes:{PROFILE}", f"BindPaths={HOME}/installs:{HERMES}/installs"],
        "dsh": []}


def zig_home():
    at = os.path.dirname(os.path.realpath(shutil.which("zig") or "/nonexistent/zig"))
    return [at] if at.startswith(SPEC.ZIG_PREFIX) else []


def shown(run, name="dsh"):
    """Everything of this server the box of a run sees, read only but for the run's own folder."""
    return [*SPEC.SEEN, *zig_home(), SPEC.PROGRAM, f"{HOME}/bin", f"{HOME}/dsh.yml", f"{HOME}/AGENTS.md", f"{HOME}/mirrors"], f"{HOME}/work/{run}/{name}"


def seen(name, run):
    read, own = shown(run, name)
    return ["BindReadOnlyPaths=" + " ".join(f"-{x}" for x in read), f"BindPaths={own}",
            "InaccessiblePaths=" + " ".join(f"-{SPEC.PROGRAM}/{x}" for x in SPEC.PROGRAM_HIDDEN), *ALSO[name]]


# The walk, run inside the box as its user: every file it can read that is not under the list.
PROBE = """
import json, os, sys
allowed, top = json.loads(sys.argv[1]), (sys.argv[2:] or ["/"])[0]
def listed(p): return any(p == a or p.startswith(a + "/") for a in allowed)
bad = []
for folder, dirs, files in os.walk(top):
    dirs[:] = [d for d in dirs if os.path.join(folder, d) not in ("/proc", "/sys", "/dev") and not listed(os.path.join(folder, d))]
    for f in files:
        p = os.path.join(folder, f)
        if not listed(p) and not os.path.islink(p) and os.access(p, os.R_OK):
            bad.append(p)
print(json.dumps(sorted(bad)[:50]))
"""
CLEAN, FOUND = False, []
ASK = 'for p in "$@"; do command -v "$p" >/dev/null 2>&1 && echo "$p"; done; true'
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
RUN = os.path.basename(os.path.dirname(RUN_DIR))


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
    print(tree)


def report():
    for name, repo in C["repos"].items():
        tree, bundle = RUN_DIR + "/" + name, RUN_DIR + "/" + name + ".bundle"
        if not os.path.isdir(tree + "/.git"):
            continue
        git(tree, "add", "-A")
        if git(tree, "status", "--porcelain").strip():
            git(tree, "commit", "-q", "--no-verify", "-m", "crew run " + RUN + ": what the run left")
        new = "origin/" + repo["branch"] + "..HEAD"
        if git(tree, "rev-list", "--count", new).strip() == "0":
            if os.path.lexists(bundle):
                os.unlink(bundle)
        else:
            git(tree, "bundle", "create", "-q", bundle, new, "HEAD")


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
    if os.path.isfile(path) and not os.path.islink(path):
        return os.lstat(path).st_blocks * 512
    for folder, _, files in os.walk(path):
        for f in files:
            try:
                total += os.lstat(f"{folder}/{f}").st_blocks * 512
            except OSError:
                pass
    return total


LIVE, SWEEPING = set(), threading.Lock()


def register(run):
    """The gate's own list of what it made. Only what stands here is ever swept."""
    os.makedirs(f"{HOME}/register", exist_ok=True)
    with open(f"{HOME}/register/{run}", "a", encoding="utf-8"):
        pass
    os.utime(f"{HOME}/register/{run}")


def disk(run, name):
    """The filesystem of one agent in one run, of the size the rule says: what it writes cannot grow past it."""
    at, image = f"{HOME}/work/{run}/{name}", f"{HOME}/disks/{run}.{name}.img"
    register(run)
    if os.path.ismount(at):
        return True
    fresh = not os.path.exists(image)
    try:
        os.makedirs(f"{HOME}/disks", exist_ok=True)
        if os.path.islink(f"{HOME}/work/{run}") or os.path.islink(at):
            raise OSError("a link stands where the run goes")
        os.makedirs(at, exist_ok=True)
        os.chmod(f"{HOME}/work/{run}", 0o755)  # root's, and the box's user can pass through to its own folder
        if fresh:
            with open(image, "xb") as f:
                f.truncate(SPEC.RUN_MB * 1048576)  # sparse: the server's disk is used only as the run writes
            if system(["mkfs.ext4", "-q", "-F", "-m", "0", image], timeout=120).returncode:
                raise OSError("mkfs")
        if system(["mount", "-o", "loop,nosuid,nodev", image, at]).returncode:
            raise OSError("mount")
        me = pwd.getpwnam(USER)
        os.chown(at, me.pw_uid, me.pw_gid)
        os.chmod(at, 0o750)
        if os.path.isdir(f"{at}/lost+found"):
            os.rmdir(f"{at}/lost+found")
        return True
    except (OSError, KeyError, subprocess.SubprocessError):
        if fresh and os.path.exists(image):
            os.unlink(image)
        return False


def images(run):
    return glob.glob(f"{HOME}/disks/{run}.*.img")


def rmdir_empty(path):
    try:
        os.rmdir(path)
    except OSError:
        pass  # not empty: someone else's files are in it


def drop(run):
    """Takes away what the gate made for a run: its disks, its kept change. Never a file another left in work."""
    for image in images(run):
        at = f"{HOME}/work/{run}/{os.path.basename(image)[len(run) + 1:-4]}"
        if os.path.ismount(at) and system(["umount", "-l", at]).returncode:
            return  # still ours: tried again next time
        rmdir_empty(at)
        os.unlink(image)
    rmdir_empty(f"{HOME}/work/{run}")
    shutil.rmtree(f"{HOME}/store/{run}", ignore_errors=True)
    shutil.rmtree(f"{HOME}/root{HOME}/work/{run}", ignore_errors=True)  # the empty mount point of the box
    os.unlink(f"{HOME}/register/{run}")


LEFT = [None]


def sweep(busy=()):
    """Ended runs of the register go when too old, one too many, or too large with the newer ones. Anything the gate
    did not write down is named in the journal and left where it is."""
    with SWEEPING:
        try:
            ours = os.listdir(f"{HOME}/register")
        except OSError:
            ours = []
        when = {run: os.stat(f"{HOME}/register/{run}").st_mtime for run in ours}
        kept, total = 0, 0
        for run in sorted(set(ours) - {*busy, *LIVE}, key=when.get, reverse=True):
            total += sum(size(x) for x in [*images(run), f"{HOME}/store/{run}"])
            if time.time() - when[run] <= SPEC.KEEP_HOURS * 3600 and kept < SPEC.RUNS_KEEP and total <= SPEC.DISK_MB * 1048576:
                kept += 1
            else:
                drop(run)
        left = []
        for folder in ("work", "disks", "store"):
            try:
                left += [f"{folder}/{x}" for x in os.listdir(f"{HOME}/{folder}") if x.split(".")[0] not in ours]
            except OSError:
                pass
        if left and sorted(left) != LEFT[0]:
            LEFT[0] = sorted(left)
            print(json.dumps({"sweep": "not made by the gate, left alone", "found": LEFT[0][:30]}), flush=True)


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
    return {**who, "PATH": ":".join([f"{HOME}/bin", *zig_home(), ENV["PATH"]]), "CREW_RUN_DIR": f"{HOME}/work/{run}/dsh",
            "GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "safe.directory", "GIT_CONFIG_VALUE_0": "*", "GIT_TERMINAL_PROMPT": "0"}
WALLED, WALL_SEEN = False, ""


def system(line, **more):
    """One program of the system, run by root; what it said is the answer."""
    return subprocess.run(line, capture_output=True, text=True, timeout=more.pop("timeout", 30), check=False, **more)


def resolvers():
    with open(SPEC.RESOLVER_FILE, encoding="utf-8") as f:
        found = [x.split()[1] for x in f if x.startswith("nameserver ") and len(x.split()) > 1]
    return [x for x in found if re.fullmatch(r"[0-9a-fA-F.:]+", x)]


def wall_rules(uid, names):
    """The network of the box's user: the models, name lookup at the server's own resolvers, no other datagram, no
    private network. Everything else of the internet is open."""
    ports = ", ".join(str(x) for x in SPEC.OWN_PORTS)
    lines = [f"meta skuid != {uid} accept"]
    for x in names:
        family = "ip6" if ":" in x else "ip"
        lines += [f"{family} daddr {x} udp dport 53 accept", f"{family} daddr {x} tcp dport 53 accept"]
    lines += ["meta l4proto udp reject", "tcp dport 53 reject", f"fib daddr type local tcp dport {{ {ports} }} accept",
              "fib daddr type local reject", f"ip daddr {{ {', '.join(SPEC.PRIVATE_NETS)} }} reject", "ip6 daddr { fc00::/7, fe80::/10 } reject"]
    body = "\n".join(f"        {x}" for x in lines)
    return ("add table inet t27crew\ndelete table inet t27crew\ntable inet t27crew {\n    chain out {\n"
            f"        type filter hook output priority 0; policy accept;\n{body}\n    }}\n}}\n")


def listing():
    r = system(["nft", "list", "table", "inet", "t27crew"])
    return r.stdout if r.returncode == 0 else ""


def wall():
    """Puts the wall up, and keeps how it then looks. Without it there is no shell."""
    global WALLED, WALL_SEEN
    try:
        names = resolvers()
        r = system(["nft", "-f", "-"], input=wall_rules(pwd.getpwnam(USER).pw_uid, names)) if names else None
        WALL_SEEN = listing() if r and r.returncode == 0 else ""
    except (OSError, KeyError, subprocess.SubprocessError):
        WALL_SEEN = ""
    WALLED = "reject" in WALL_SEEN
    if not WALLED:
        print(json.dumps({"wall": False, "why": "no resolver, or nft refused: no shell for anyone"}), flush=True)
    return WALLED


def walled_now():
    """Looked at before every run: a wall that was flushed or changed is no wall."""
    try:
        return WALLED and listing() == WALL_SEEN
    except (OSError, subprocess.SubprocessError):
        return False


def shell_open(name, inside):
    have = {"listed": name in SPEC.SHELL_AGENTS, "boxed": inside, "walled": WALLED, "clean": CLEAN}
    return all(have[x] for x in SPEC.SHELL_NEEDS)


def env_for(name, inside, run):
    """The environment of one run. The open mode of the harness is set here and nowhere else."""
    if not inside:
        return dict(FREE_ENV)
    env = dict(ENV)
    if name == "dsh":
        env["HOME"] = f"{HOME}/work/{run}/{name}/.home"  # a home per run: what one run leaves there orders no other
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
    for x in ("work", "disks", "store", "register", "root", "mirrors"):  # root's: a run gets its own folder under work, and only that
        os.makedirs(f"{HOME}/{x}", exist_ok=True)
        os.chown(f"{HOME}/{x}", 0, 0 if x in ("store", "register") else pwd.getpwnam(USER).pw_gid)
        os.chmod(f"{HOME}/{x}", 0o700 if x in ("store", "register") else 0o750 if x in ("work", "disks") else 0o755)
    for x in SPEC.ROOT_LINKS:
        if not os.path.islink(f"{HOME}/root/{x}"):
            os.symlink(f"usr/{x}", f"{HOME}/root/{x}")
    for x in ("home", "hermes", "installs"):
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
        os.chmod(f"{HOME}/AGENTS.md", 0o644)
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
                    ALSO["hermes"].append(f"BindReadOnlyPaths={x.path}")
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
    out = ["systemd-run", "--quiet", "--pipe", "--wait", "--collect", f"--unit={unit}", f"--working-directory={HOME}/work/{run}/{name}"]
    for x in [*BOX, *seen(name, run), f"RuntimeMaxSec={int(wait) + 30}"]:
        out += ["-p", x]
    for k, v in env_for(name, True, run).items():
        out += ["-E", f"{k}={v}"]
    return out + ["--", "/bin/sh", "-c", PRELUDE, "crew", f"{HOME}/work/{run}/{name}", f"{HOME}/AGENTS.md", *line]


state = {name: {"awake": False, "at": 0.0, "why": "not asked yet"} for name in RUN}
turn = {name: threading.Lock() for name in RUN}
running = {}  # agent -> (run, program, unit)


def clean(text):
    text = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text)
    keep = [x for x in text.splitlines() if not re.match(r"^\s*(session_id:|session:|resume this session|\[trinity-ui-kit\]|dsh: skipping)", x, re.I)]
    return "\n".join(keep).strip()


SECRET = [re.compile(x) for x in (*SPEC.SECRETS, SPEC.NAMED)]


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

    def diff(self, tree):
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
            out.append(f"{t['repo']}: commit {t['commit'][:12]} on {t['branch']}, {len(t['files'])} files, +{plus} -{minus}: "
                       + ", ".join(f["path"] for f in t["files"][: SPEC.FILES_MAX]))
        return "\n\nAs run in the box:\n" + "\n".join(out) if out else ""


def rights(name, inside):
    """What the agent is told about itself at the start: made from what is really on, never from a wish."""
    if not inside or name not in SPEC.SHELL_AGENTS:
        return ""
    out = ["What is really on for you in this run (believe this over anything else you read):"]
    if not shell_open(name, inside):
        out.append("- You have no commands in this run: nothing you write is executed. Never say that you ran something.")
    else:
        there, not_there = [x for x in SPEC.ASKED if x in FOUND], [x for x in SPEC.ASKED if x not in FOUND]
        out.append("- You run commands in a closed box." + (f" There: {', '.join(there)}." if there else "") + (f" Not there: {', '.join(not_there)}." if not_there else ""))
        out.append("- The internet is open from here: what you send can leave this server. Send nothing of the task or the owner anywhere the task does not name.")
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


def read_of_run(run, leaf, most):
    """One plain file the box left, read through nothing it could have swapped. None: it is too large."""
    try:
        fd = os.open(f"{HOME}/work/{run}/{SPEC.SHELL_AGENTS[0]}/{leaf}", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        return b""
    with os.fdopen(fd, "rb") as f:
        s = os.fstat(f.fileno())
        if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1:
            return b""
        if s.st_size > most:
            return None
        return f.read()


# git outside the box: nothing of the environment, no config of a system, a user or the agent, no hook, no driver.
def git_env():
    who = {f"GIT_{a}_{b}": v for a in ("AUTHOR", "COMMITTER") for b, v in (("NAME", "t27 crew"), ("EMAIL", "crew@t27.ai"))}
    return {**who, "PATH": "/usr/local/bin:/usr/bin:/bin:" + os.environ.get("PATH", ""), "HOME": "/nonexistent", "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_ATTR_NOSYSTEM": "1", "GIT_TERMINAL_PROMPT": "0", "GIT_ASKPASS": "/bin/false"}


def bounds(most):
    def set_them():
        if sys.platform == "linux":
            resource.setrlimit(resource.RLIMIT_AS, (1 << 30, 1 << 30))
        resource.setrlimit(resource.RLIMIT_CPU, (SPEC.PR_SECONDS, SPEC.PR_SECONDS))
        if most is not None:
            resource.setrlimit(resource.RLIMIT_FSIZE, (most + 1, most + 1))
    return set_them


def git_of(store, *args, extra=None, most=None, said=None):
    """One git command on a repository of root's own. More output than `most` is None."""
    line = ["git", "-c", "core.hooksPath=/dev/null", "-c", "core.attributesFile=/dev/null", "-c", "core.fsmonitor=false",
            *(["--git-dir", store] if store else []), *args]
    with tempfile.TemporaryFile() as out:
        slow = args[0] in ("clone", "push")  # these wait for the network
        r = subprocess.run(line, env={**git_env(), **(extra or {})}, stdout=out, stderr=subprocess.PIPE, check=False, input=None if said is None else said.encode(),
                           timeout=300 if slow else SPEC.PR_SECONDS, preexec_fn=None if slow else bounds(most))
        big = most is not None and out.tell() > most
        if r.returncode and not big:
            raise OSError(f"git {args[0]}: {r.stderr.decode('utf-8', 'replace')[-200:]}")
        out.seek(0)
        return None if big else out.read().decode("utf-8", "surrogateescape")


def store_of(run, i):
    """The repository of root's where a run's change is kept: the box never sees it."""
    name = SPEC.REPO_NAMES[i]
    store = f"{HOME}/store/{run}/{name}.git"
    if not os.path.isdir(store):
        os.makedirs(os.path.dirname(store), exist_ok=True)
        git_of(None, "clone", "-q", "--bare", "--shared", f"{HOME}/mirrors/{name}.git", store)
        for k, v in (("remote.origin.url", repo_url(i)), ("core.repositoryformatversion", "1"), ("extensions.partialclone", "origin"),
                     ("remote.origin.promisor", "true"), ("remote.origin.partialclonefilter", "blob:none")):
            git_of(store, "config", k, v)
    return store


def kept(run, name):
    try:
        with open(f"{HOME}/store/{run}/{name}.json", encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def plain(path):
    parts = path.split("/")
    return all(re.fullmatch(SPEC.PLAIN_NAME, x) and x not in (".", "..") and x.lower() not in SPEC.PR_CLOSED for x in parts)


class Large(Exception):
    """A change above one of the limits of the rule: refused before it is read."""


def weigh(bundle):
    """The objects of a bundle and their size unpacked, counted from the pack itself, before git is given it."""
    at = bundle.find(b"\n\n") + 2
    if at < 2 or bundle[at:at + 4] != b"PACK":
        raise ValueError("not a bundle")
    count = int.from_bytes(bundle[at + 8:at + 12], "big")
    if count > SPEC.PR_OBJECTS:
        raise Large("objects")
    view, pos, total, most = memoryview(bundle), at + 12, 0, SPEC.PR_UNPACKED_MB * 1048576
    for _ in range(count):
        byte = bundle[pos]
        kind = (byte >> 4) & 7
        pos += 1
        while byte & 0x80:
            byte, pos = bundle[pos], pos + 1
        if kind == 6:  # a delta names its base by how far back it stands
            byte, pos = bundle[pos], pos + 1
            while byte & 0x80:
                byte, pos = bundle[pos], pos + 1
        elif kind == 7:
            pos += 20
        unpack, head, fed = zlib.decompressobj(), b"", b""
        while not unpack.eof:
            if not fed:
                fed, pos = view[pos:pos + 4096], pos + min(4096, len(bundle) - pos)
                if not fed:
                    raise ValueError("cut short")
            got = unpack.decompress(fed, 65536)
            fed = unpack.unconsumed_tail
            head = head or got[:32]
            total += len(got)
            if total > most:
                raise Large("unpacked")
        pos -= len(unpack.unused_data)
        if kind in (6, 7):  # what the delta builds is unpacked too: its second number
            numbers, value, shift = [], 0, 0
            for byte in head:
                value, shift = value | (byte & 0x7F) << shift, shift + 7
                if not byte & 0x80:
                    numbers.append(value)
                    value, shift = 0, 0
                    if len(numbers) == 2:
                        break
            total += numbers[1]
            if total > most:
                raise Large("unpacked")


def changed(store, base, commit):
    """The files a commit changes, read no further than the limits: (modes, path) of each."""
    line = ["git", "-c", "core.fsmonitor=false", "--git-dir", store, "diff-tree", "-r", "-z", "--no-renames", base, commit]
    program = subprocess.Popen(line, env=git_env(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, preexec_fn=bounds(None))
    clock = threading.Timer(SPEC.PR_SECONDS, program.kill)
    clock.start()
    got = b""
    try:
        for chunk in iter(lambda: program.stdout.read1(65536), b""):
            got += chunk
            if got.count(b"\0") > 2 * SPEC.PR_ENTRIES or len(got) > SPEC.PR_ENTRIES * 1024:
                raise Large("files")
        if program.wait() != 0:
            raise Large("time")
    finally:
        clock.cancel()
        program.kill()
        program.wait()
        program.stdout.close()
    parts = got.decode("utf-8", "surrogateescape").split("\0")[:-1]
    rows = [(head.lstrip(":").split(), path) for head, path in zip(parts[::2], parts[1::2])]
    if any(path.count("/") >= SPEC.PR_DEPTH for _, path in rows):
        raise Large("depth")
    new = [head[3] for head, _ in rows if head[1] != "160000" and set(head[3]) != {"0"}]
    sizes = git_of(store, "cat-file", "--batch-check=%(objectsize)", said="".join(f"{x}\n" for x in new)).split()
    if sum(int(x) for x in sizes if x.isdigit()) > SPEC.PR_BYTES_MB * 1048576:
        raise Large("bytes")
    return [(head[:2], path) for head, path in rows]


IGNORABLE = re.compile("[" + "".join(f"\\U{a:08x}-\\U{b:08x}" for a, b in zip(SPEC.UNSEEN_FROM, SPEC.UNSEEN_TO)) + "]")


def unseen(text):
    """Characters a screen does not show, or shows as something else."""
    for m in IGNORABLE.finditer(text):
        before = text[m.start() - 1] if m.start() else " "
        if not (ord(m.group()) in SPEC.SELECTORS and unicodedata.category(before) == "So"):
            return True
    return any(c not in "\n\t " and unicodedata.category(c)[0] in "CZ" for c in set(text) - set(IGNORABLE.findall(text)))


HELD = [re.compile(x, re.MULTILINE) for x in (*SPEC.SECRETS, *SPEC.HELD)]


def cut_held(block):
    """A run of added lines with its secrets cut out, and the number of the first line that held one (or None).
    The lines stay as many as they were."""
    first = None
    for one in HELD:
        found = one.search(block)
        if found:
            line = block.count("\n", 0, found.start())
            first = line if first is None else min(first, line)
            block = one.sub(lambda m: SPEC.SECRET_CUT + "\n" * m.group().count("\n"), block)
    return block, first


def added(patch):
    """The one look at what a patch of one file ADDS: the patch as it may be shown, the new number of the first line
    that holds a secret (or None), and whether an added line holds characters a screen does not show."""
    lines, out, at, hidden, number, i = patch.split("\n"), [], None, False, 0, 0
    while i < len(lines):
        head = re.match(r"@@ -\S+ \+(\d+)", lines[i])
        if head:
            number = int(head.group(1))
        if not (number and lines[i].startswith("+")):
            out.append(cut_held(lines[i])[0] if not number else lines[i])
            number += 1 if number and lines[i].startswith(" ") else 0
            i += 1
            continue
        end = i
        while end < len(lines) and lines[end].startswith("+"):
            end += 1
        block = "\n".join(x[1:].removesuffix("\r") for x in lines[i:end])
        hidden = hidden or unseen(block)
        shown, line = cut_held(block)
        if line is None:
            out += lines[i:end]
        else:
            at = number + line if at is None else at
            out += ["+" + x for x in shown.split("\n")]
        number += end - i
        i = end
    return "\n".join(out), at, hidden


def card(store, base, commit):
    """THE ONE READING of a commit, for the card and for the door, so the two cannot differ: what the card shows,
    and why the commit cannot be sent. Whatever the card cuts, hides or cannot show is such a reason."""
    modes = changed(store, base, commit)
    two = ["--no-renames", "--no-ext-diff", "--no-textconv", "--no-color", base, commit]
    files, left, why, where = [], SPEC.CARD_CHARS, set(), ""
    if not all(x in SPEC.PR_MODES for pair, _ in modes for x in pair):
        why.add("mode")
    for n, row in enumerate(x for x in git_of(store, "diff", "--numstat", "-z", *two).split("\0") if x):
        plus, minus, path = row.split("\t", 2)
        patch = git_of(store, "diff", "--patch", *two, "--", f":(literal){path}", most=SPEC.PR_DIFF_MB * 1048576) if n < SPEC.FILES_MAX else None
        (shown, line, hidden), name = added(patch or ""), cut_held(path)[0]
        room = max(0, min(SPEC.PATCH_CHARS, left))
        lost = set()
        if line is not None or name != path:
            lost.add("secret")
            where = where or name.encode("utf-8", "surrogateescape").decode("utf-8", "replace") + (f":{line}" if line is not None else "")
        if patch is None or plus == "-" or len(shown) > room:
            lost.add("not shown")
        if hidden:
            lost.add("hidden characters")
        if not plain(path):
            why.add("path")
        shown = shown[:room].encode("utf-8", "surrogateescape").decode("utf-8", "replace")
        left -= len(shown)
        why |= lost
        files.append({"path": name.encode("utf-8", "surrogateescape").decode("utf-8", "replace"), "plus": int(plus) if plus.isdigit() else 0,
                      "minus": int(minus) if minus.isdigit() else 0, "patch": shown, "cut": bool(lost)})
    return files, next((x for x in ("secret", "path", "mode", "hidden characters", "not shown") if x in why), ""), where


def collect(run, name):
    """What a run changed, taken out of the box as a bundle and made into ONE commit of the gate's own: the tree the
    agent left on top of what is public. The card is drawn from that commit, and only that commit can be pushed."""
    i = SPEC.REPO_NAMES.index(name)
    note = f"{HOME}/store/{run}/{name}.json"
    drawn = {"ev": "diff", "repo": name, "branch": f"{SPEC.PR_PREFIX}{run}"}
    try:
        bundle = read_of_run(run, f"{name}.bundle", SPEC.PR_PATCH_MB * 1048576)
        if bundle is None:
            raise Large("bundle")
        if not bundle:
            if os.path.exists(note):
                os.unlink(note)
            return None
        weigh(bundle)
        store = store_of(run, i)
        with open(f"{store}.bundle", "wb") as f:
            f.write(bundle)
        git_of(store, "-c", "fetch.fsckObjects=true", "fetch", "-q", "--no-tags", f"{store}.bundle", "HEAD")
        head = git_of(store, "rev-parse", "FETCH_HEAD").strip()
        upstream = git_of(f"{HOME}/mirrors/{name}.git", "rev-parse", f"refs/heads/{SPEC.REPO_BRANCHES[i]}", extra={"GIT_CONFIG_COUNT": "1",
                          "GIT_CONFIG_KEY_0": "safe.directory", "GIT_CONFIG_VALUE_0": "*"}).strip()
        base = git_of(store, "merge-base", head, upstream).strip()
        tree = git_of(store, "rev-parse", f"{head}^{{tree}}").strip()
        if tree == git_of(store, "rev-parse", f"{base}^{{tree}}").strip():
            if os.path.exists(note):
                os.unlink(note)
            return None
        before = kept(run, name)
        commit = before.get("commit") if (before.get("base"), before.get("tree")) == (base, tree) else None
        commit = commit or git_of(store, "commit-tree", tree, "-p", base, "-m", f"crew run {run}").strip()
        git_of(store, "update-ref", "refs/crew/keep", commit)
        files, why, at = card(store, base, commit)
        with open(note, "w", encoding="utf-8") as f:
            json.dump({"commit": commit, "base": base, "tree": tree, "blocked": why, "at": at, "files": len(files)}, f)
        return {**drawn, "commit": commit, "blocked": why, "at": at if why == "secret" else "",
                "cut": sum(x["cut"] for x in files), "files": files}
    except (Large, subprocess.TimeoutExpired) as e:
        print(json.dumps({"collect": run, "repo": name, "refused": str(e)[:80]}), flush=True)
        os.makedirs(os.path.dirname(note), exist_ok=True)
        with open(note, "w", encoding="utf-8") as f:
            json.dump({"commit": "", "blocked": "too large", "files": 0}, f)
        return {**drawn, "commit": "", "blocked": "too large", "cut": 0, "files": []}
    except (OSError, ValueError, IndexError, zlib.error, subprocess.SubprocessError) as e:
        print(json.dumps({"collect": run, "repo": name, "ok": False, "why": str(e)[:160]}), flush=True)
        return None


def github(url, key, body):
    head = {"Authorization": f"Bearer {key}", "Accept": "application/vnd.github+json", "User-Agent": "t27-crew"}
    with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), head), timeout=60) as r:
        return json.loads(r.read(400000))


def open_pr(run, name, commit):
    """Outside the box: the very commit that was shown goes to one branch crew/<run>, as a draft. Nothing is merged."""
    if not re.fullmatch(SPEC.TRACE, run) or name not in SPEC.REPO_NAMES:
        return {"ok": False, "error": "no such run"}
    key = pr_key()
    if not key:
        return {"ok": False, "error": SPEC.NOT_CONNECTED}
    i = SPEC.REPO_NAMES.index(name)
    base, branch = SPEC.REPO_BRANCHES[i], f"{SPEC.PR_PREFIX}{run}"
    note = kept(run, name)
    if not note:
        return {"ok": False, "error": "nothing to send"}
    if commit != note["commit"]:
        return {"ok": False, "error": "changed since it was shown"}
    if note["blocked"]:
        return {"ok": False, "error": note["blocked"], **({"at": note["at"]} if note["blocked"] == "secret" else {})}
    if branch in SPEC.PR_NEVER or branch == base:
        return {"ok": False, "error": "closed branch"}
    try:
        _, why, at = card(f"{HOME}/store/{run}/{name}.git", note["base"], commit)
    except (Large, subprocess.TimeoutExpired):
        why, at = "too large", ""
    except (OSError, ValueError, subprocess.SubprocessError):
        why, at = "nothing to send", ""
    if why:
        return {"ok": False, "error": why, **({"at": at} if why == "secret" else {})}
    signed = base64.b64encode(f"x-access-token:{key}".encode()).decode()
    try:
        # The key goes to git through the environment of one program, never its arguments and never the box.
        git_of(f"{HOME}/store/{run}/{name}.git", "push", "--quiet", "origin", f"{commit}:refs/heads/{branch}",
               extra={"GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "http.extraheader", "GIT_CONFIG_VALUE_0": f"AUTHORIZATION: basic {signed}"})
        said = github(f"{SPEC.PR_API}{SPEC.REPO_SLUGS[i]}/pulls", key,
                      {"title": f"crew run {run}: {note['files']} files", "head": branch, "base": base, "draft": SPEC.PR_DRAFT,
                       "body": f"Run {run} of the crew of app.t27.ai, commit {commit}. A draft: nothing here was reviewed."})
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
    if not re.fullmatch(SPEC.TRACE, run):
        return {"ok": False, "error": "no trace"}  # INV-02: nothing starts that cannot be found again
    inside = name in BOXED
    if inside and name in SPEC.SHELL_AGENTS:
        if not CLEAN:
            return {"ok": False, "error": "box not clean", "trace": run}
        if not walled_now():
            wall()  # for the next run; this one does not start
            return {"ok": False, "error": "no wall", "trace": run}
    seeing = Seeing(emit)
    if not turn[name].acquire(timeout=5):
        return {"ok": False, "error": "busy"}
    try:
        text = rights(name, name in BOXED) + text[:TEXT_MAX].replace("\0", "")
        line = [text if x == "{text}" else x for x in (RUN[name] if name in BOXED else FREE)]
        unit = f"t27-box-{name}-{secrets.token_hex(4)}"
        if inside:
            LIVE.add(run)
            sweep()
            if not disk(run, name):
                return {"ok": False, "error": "no disk for the run", "trace": run}
        r = subprocess.Popen(boxed(name, unit, line, min(WAIT_MAX, wait), run) if inside else line, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                             start_new_session=True, cwd=f"{HOME}/work", env=None if inside else env_for(name, False, run))
        running[name] = (run, r, unit)
        err = converse(r, "" if text in line else text, max(1, min(WAIT_MAX, wait)), seeing.line)
        said = redact(clean(seeing.final if seeing.final is not None else "".join(seeing.plain)))
        if inside and name in SPEC.SHELL_AGENTS:
            for repo in open_repos():
                change = collect(run, repo)
                if change:
                    seeing.diff(change)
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
        LIVE.discard(run)
        turn[name].release()
    state[name] = {"awake": good or why == "too slow", "at": time.time(), "why": why}
    print(json.dumps({"agent": name, "ok": good, "why": why[:160]}), flush=True)
    if good:
        return {"ok": True, "text": said + seeing.evidence(), "trace": run}
    return {"ok": False, "error": redact(why), "trace": run}


def check_box():
    """Walks the box from inside, as its user. Anything readable outside the list, or no answer: no shell."""
    global CLEAN
    CLEAN = False
    run = "probe-the-box"
    folder = f"{HOME}/work/{run}/dsh"
    try:
        os.makedirs(folder, exist_ok=True)
        me = pwd.getpwnam(USER)
        os.chown(folder, me.pw_uid, me.pw_gid)
        read, own = shown(run)
        allowed = [*read, own, "/tmp", "/var/tmp"]
        r = system(boxed("dsh", f"t27-probe-{secrets.token_hex(4)}", ["/usr/bin/python3", "-I", "-c", PROBE, json.dumps(allowed)], 60, run), input="", timeout=180)
        bad = json.loads(r.stdout.strip().splitlines()[-1])
        CLEAN = r.returncode == 0 and bad == []
        # What the agent will be told is there: asked of the box's own shell, on the box's own path.
        r = system(boxed("dsh", f"t27-probe-{secrets.token_hex(4)}", ["/bin/sh", "-c", ASK, "sh", *SPEC.ASKED], 60, run), input="", timeout=180)
        FOUND[:] = [x for x in r.stdout.split() if x in SPEC.ASKED]
    except (OSError, KeyError, ValueError, IndexError, subprocess.SubprocessError) as e:
        bad = [type(e).__name__]
    shutil.rmtree(f"{HOME}/work/{run}", ignore_errors=True)  # the gate's own probe folder
    if not CLEAN:
        print(json.dumps({"box": "not clean", "readable": bad[:20]}), flush=True)
    return CLEAN


def keep_mirrors():
    while True:
        mirrors()
        sweep()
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
                out = open_pr(str(q.get("run") or ""), str(q.get("repo") or ""), str(q.get("commit") or ""))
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
        check_box()
        print(json.dumps(ask(**{"run": f"hand-{secrets.token_hex(6)}", **json.load(sys.stdin)}), ensure_ascii=False))
        sys.exit()
    furnish()
    wall()
    check_box()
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
