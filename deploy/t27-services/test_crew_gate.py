"""The door of the crew: who gets a shell, and what the box lets it see. Run: python3 -m unittest -v test_crew_gate"""
import importlib.util
import os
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


if __name__ == "__main__":
    unittest.main()
