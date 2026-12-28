"""The door of the crew: who gets a shell, and what the box lets it see. Run: python3 -m unittest -v test_crew_gate"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))


def gate():
    spec = importlib.util.spec_from_file_location("crew_gate", f"{HERE}/crew-gate.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Shell(unittest.TestCase):
    def test_a_listed_boxed_walled_program_gets_its_shell(self):
        g = gate()
        g.WALLED = True
        self.assertEqual(g.env_for("dsh", True, "a" * 18)["DSH_PERMISSION_MODE"], "danger-full-access")

    def test_unboxed_and_open_is_impossible(self):
        with mock.patch.dict(os.environ, {"DSH_PERMISSION_MODE": "danger-full-access"}):
            g = gate()
            for walled in (True, False):
                g.WALLED = walled
                for name in ("dsh", "hermes"):
                    self.assertNotIn("DSH_PERMISSION_MODE", g.env_for(name, False, "a" * 18))

    def test_no_wall_no_shell(self):
        g = gate()
        g.WALLED = False
        self.assertNotIn("DSH_PERMISSION_MODE", g.env_for("dsh", True, "a" * 18))

    def test_an_unlisted_program_gets_no_shell_even_boxed(self):
        g = gate()
        g.WALLED = True
        self.assertNotIn("DSH_PERMISSION_MODE", g.env_for("hermes", True, "a" * 18))


class Box(unittest.TestCase):
    def test_the_box_grows_no_writable_path(self):
        g = gate()
        box = [*g.BOX, *g.SEES["dsh"]]
        writable = [x.split("=", 1)[1] for x in box if x.startswith(("BindPaths=", "ReadWritePaths="))]
        self.assertEqual(writable, [f"{g.HOME}/work"])
        self.assertTrue(any(x.startswith("TemporaryFileSystem=") and "/var/lib:" in x for x in box))
        self.assertIn("NoNewPrivileges=yes", box)
        self.assertIn("CapabilityBoundingSet=", box)
        self.assertIn("-/etc/t27ai-bot.env", " ".join(box))

    def test_the_wall_leaves_only_names_and_the_ladder(self):
        g = gate()
        rules = g.wall_rules(997)
        self.assertIn("meta skuid != 997 accept", rules)
        self.assertIn("tcp dport { 53, 3131 }", rules)
        self.assertIn("fib daddr type local reject", rules)
        self.assertIn("192.168.0.0/16", rules)
        self.assertLess(rules.index("tcp dport { 53, 3131 }"), rules.index("fib daddr type local reject"))


def git(*args, cwd=None):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


ME = {"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}


class Workshop(unittest.TestCase):
    """A real mirror by partial clone of a local repository, and the script the box runs."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = os.path.realpath(tmp.name)
        src = f"{self.tmp}/hosts/o/r"
        os.makedirs(src)
        env = {**os.environ, **ME}
        for line in (["init", "-q", "-b", "main"], ["config", "uploadpack.allowFilter", "true"]):
            git(*line, cwd=src)
        with open(f"{src}/a.txt", "w") as f:
            f.write("one\ntwo\n")
        git("add", "-A", cwd=src)
        subprocess.run(["git", "commit", "-qm", "first"], cwd=src, env=env, check=True)
        self.g = gate()
        self.g.HOME = f"{self.tmp}/home"
        os.makedirs(f"{self.g.HOME}/work")
        self.g.SPEC.REPO_HOST = f"file://{self.tmp}/hosts/"
        self.g.SPEC.REPO_NAMES, self.g.SPEC.REPO_SLUGS, self.g.SPEC.REPO_BRANCHES = ["r"], ["o/r"], ["main"]
        self.g.SPEC.FREE_MIN_GB = 0

    def box(self, run, *args):
        d = f"{self.g.HOME}/work/{run}"
        os.makedirs(d, exist_ok=True)
        env = {**os.environ, **self.g.box_env(run), "CREW_RUN_DIR": d}
        return subprocess.run([sys.executable, "-I", f"{self.g.HOME}/bin/workshop", *args], env=env, capture_output=True, text=True)

    def test_a_run_gets_its_own_tree_and_brings_diff_and_commit(self):
        self.g.mirrors()
        self.assertEqual(self.g.open_repos(), ["r"])
        self.g.furnish_workshop()
        run = "a" * 18
        r = self.box(run, "r")
        self.assertEqual(r.returncode, 0, r.stderr)
        tree = r.stdout.strip()
        self.assertEqual(git("branch", "--show-current", cwd=tree), f"crew/{run}")
        with open(f"{tree}/a.txt", "a") as f:
            f.write("three\n")
        said = json.loads(self.box(run, "report").stdout)
        self.assertEqual(said["type"], "crew_workshop")
        self.assertEqual([(x["path"], x["plus"], x["minus"]) for x in said["files"]], [("a.txt", 1, 0)])
        self.assertIn("+three", said["files"][0]["patch"])
        self.assertEqual(said["commit"], git("rev-parse", "HEAD", cwd=tree))
        self.assertTrue(os.path.getsize(f"{self.g.HOME}/work/{run}/r.patch"))
        # the mirror was not written to
        self.assertNotIn("crew/", git("for-each-ref", cwd=f"{self.g.HOME}/mirrors/r.git"))

    def committed(self, path="a.txt", line="three\n"):
        self.g.mirrors()
        self.g.furnish_workshop()
        run = "e" * 18
        tree = self.box(run, "r").stdout.strip()
        os.makedirs(os.path.dirname(f"{tree}/{path}"), exist_ok=True)
        with open(f"{tree}/{path}", "a") as f:
            f.write(line)
        self.box(run, "report")
        self.asked = []
        self.g.github = lambda url, key, body: self.asked.append((url, body)) or {"html_url": "https://x/pull/1"}
        return run

    def key(self, mode=0o600):
        path = f"{self.tmp}/key"
        with open(path, "w") as f:
            f.write("not-a-real-key")
        os.chmod(path, mode)
        return mock.patch.dict(os.environ, {"CREW_PR_KEY_FILE": path, **ME})

    def test_without_the_owners_key_it_says_so(self):
        run = self.committed()
        with mock.patch.dict(os.environ, {"CREW_PR_KEY_FILE": ""}):
            self.assertEqual(self.g.open_pr(run, "r"), {"ok": False, "error": "not connected"})
        with self.key(0o644):
            self.assertEqual(self.g.open_pr(run, "r"), {"ok": False, "error": "not connected"})
        self.assertEqual(self.asked, [])

    def test_a_draft_from_a_branch_of_its_own_and_main_stays(self):
        run = self.committed()
        src = f"{self.tmp}/hosts/o/r"
        before = git("rev-parse", "main", cwd=src)
        with self.key():
            self.assertEqual(self.g.open_pr(run, "r"), {"ok": True, "url": "https://x/pull/1"})
        url, body = self.asked[0]
        self.assertEqual(url, "https://api.github.com/repos/o/r/pulls")
        self.assertEqual((body["draft"], body["head"], body["base"]), (True, f"crew/{run}", "main"))
        self.assertIn("+three", git("show", f"crew/{run}", cwd=src))
        self.assertEqual(git("rev-parse", "main", cwd=src), before)

    def test_workflows_and_secrets_do_not_go_up(self):
        for path, line in ((".github/workflows/x.yml", "on: push\n"), ("a.txt", "ghp_" + "A1b2" * 9 + "\n")):
            self.setUp()
            run = self.committed(path, line)
            with self.key():
                self.assertFalse(self.g.open_pr(run, "r")["ok"], path)
            self.assertEqual(self.asked, [])

    def test_a_mirror_is_made_with_no_stored_login(self):
        """A private repository must fail to mirror even when the server's root could read it."""
        seen = []
        real = subprocess.run
        with mock.patch.object(self.g.subprocess, "run", lambda *a, **k: seen.append(k.get("env")) or real(*a, **k)):
            self.g.mirrors()
        env = next(e for e in seen if e)
        self.assertEqual((env["GIT_CONFIG_GLOBAL"], env["GIT_CONFIG_NOSYSTEM"], env["GIT_TERMINAL_PROMPT"]), ("/dev/null", "1", "0"))

    def test_a_repository_that_is_not_listed_is_refused(self):
        self.g.mirrors()
        self.g.furnish_workshop()
        r = self.box("b" * 18, "999-multibots-telegraf")
        self.assertNotEqual(r.returncode, 0)

    def test_old_runs_go_away_by_the_rule(self):
        work = f"{self.g.HOME}/work"
        now = time.time()
        names = [f"run{i:08d}" for i in range(12)]
        for i, n in enumerate(names):
            os.makedirs(f"{work}/{n}")
            os.utime(f"{work}/{n}", (now - 60 * i, now - 60 * i))
        os.utime(f"{work}/{names[1]}", (now - 49 * 3600,) * 2)
        outside = f"{self.tmp}/precious"
        os.makedirs(outside)
        os.symlink(outside, f"{work}/link-to-outside")
        with open(f"{work}/AGENTS.md", "w") as f:
            f.write("law")
        self.g.sweep(busy={names[11]})
        left = set(os.listdir(work))
        self.assertIn(names[0], left)
        self.assertNotIn(names[1], left)  # too old
        self.assertNotIn(names[10], left)  # beyond the number
        self.assertIn(names[11], left)  # running now
        self.assertIn("AGENTS.md", left)
        self.assertTrue(os.path.isdir(outside))


TOKEN = "ghp_" + "A1b2" * 9
HARNESS = [
    {"type": "session", "sessionId": "s"},
    {"type": "tool_call", "callId": "1", "tool": "bash", "input": {"command": f"echo {TOKEN}"}},
    {"type": "tool_result", "callId": "1", "status": "completed", "result": "\n".join(f"line {i}" for i in range(40)) + f"\nAPI_KEY={'z' * 20}\n[exit code: 3]"},
    {"type": "tool_call", "callId": "2", "tool": "read", "input": {"file_path": "t27/README.md"}},
    {"type": "tool_result", "callId": "2", "status": "completed", "result": "x" * 9000, "truncated": True},
    {"type": "crew_workshop", "repo": "t27", "base": "0" * 40, "commit": "1" * 40, "branch": "crew/r", "more": 0,
     "files": [{"path": "a.t27", "plus": 2, "minus": 1, "patch": f"+token {TOKEN}\n" + "+y\n" * 5000}]},
    {"type": "final", "text": f"done, the key is {TOKEN}", "reason": {"type": "completed"}},
]


class Seen(unittest.TestCase):
    def ask(self, run="c" * 18):
        g = gate()
        out = "".join(json.dumps(x) + "\n" for x in HARNESS)
        g.boxed = lambda *a: [sys.executable, "-c", f"import sys; sys.stdin.read(); sys.stdout.write({out!r})"]
        g.sweep = lambda **k: None
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        g.HOME = folder.name
        os.makedirs(f"{folder.name}/work")
        seen = []
        return g.ask("dsh", "do it", 30, run, seen.append), seen

    def test_every_step_is_told_as_it_happens_without_secrets(self):
        answer, seen = self.ask()
        self.assertEqual([e["ev"] for e in seen], ["tool", "done", "tool", "done", "diff"])
        self.assertNotIn(TOKEN, json.dumps([answer, seen]))
        self.assertNotIn("z" * 20, json.dumps([answer, seen]))
        command, result, read, long, diff = seen
        self.assertEqual((command["kind"], command["what"]), ("command", "echo [secret cut]"))
        self.assertEqual((result["ok"], result["exit"], len(result["tail"].split("\n")), result["cut"]), (False, 3, 12, 29))
        self.assertEqual((read["kind"], read["what"]), ("read", "t27/README.md"))
        self.assertIsNone(long["exit"])
        self.assertTrue(diff["files"][0]["cut"])
        self.assertLessEqual(len(diff["files"][0]["patch"]), 6000)
        self.assertEqual(answer["trace"], "c" * 18)
        self.assertIn("$ echo [secret cut] -> exit 3", answer["text"])
        self.assertIn("commit " + "1" * 12, answer["text"])

    def test_without_a_trace_id_nothing_starts(self):
        for run in ("", "x", "../../etc/passwd"):
            answer, seen = self.ask(run)
            self.assertEqual((answer["ok"], answer["error"], seen), (False, "no trace", []))


class Truth(unittest.TestCase):
    """The words the agent is given about itself name only what is really on."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.g = gate()
        self.g.HOME = tmp.name
        self.g.SPEC.FREE_MIN_GB = 0

    def test_nothing_on_nothing_named(self):
        self.g.WALLED = False
        said = self.g.rights("dsh", True)
        for word in ("`workshop", "git", "node", "zig", *self.g.SPEC.REPO_NAMES):
            self.assertNotIn(word, said.replace("GitHub", ""), word)
        self.assertIn("no commands", said)

    def test_commands_without_a_mirror_name_no_repository(self):
        self.g.WALLED = True
        said = self.g.rights("dsh", True)
        self.assertIn("git, node, python3, zig", said)
        self.assertNotIn("`workshop", said)
        self.assertIn("No repository", said)

    def test_only_the_mirrors_that_are_there_are_named(self):
        self.g.WALLED = True
        os.makedirs(f"{self.g.HOME}/mirrors/t27.git")
        said = self.g.rights("dsh", True)
        self.assertIn("`workshop <name>`", said)
        self.assertTrue("t27" in said and "trinity" not in said)

    def test_the_unboxed_one_is_told_nothing(self):
        self.g.WALLED = True
        self.assertEqual(self.g.rights("hermes", False), "")

    def test_the_words_go_in_front_of_the_line(self):
        self.g.WALLED = False
        got = f"{self.g.HOME}/got"
        self.g.sweep = lambda **k: None
        os.makedirs(f"{self.g.HOME}/work")
        self.g.boxed = lambda *a: [sys.executable, "-c", f"import sys; open({got!r}, 'w').write(sys.stdin.read()); print('ok')"]
        self.g.ask("dsh", "do it", 30, "d" * 18)
        with open(got) as f:
            line = f.read()
        self.assertTrue(line.startswith(self.g.rights("dsh", True)) and line.endswith("do it"))


if __name__ == "__main__":
    unittest.main()
