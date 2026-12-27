"""python3 deploy/t27-services/sci-paper-pdf/test_paper.py: what markdown becomes; no TeX is needed."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("paper", pathlib.Path(__file__).with_name("__init__.py"))
paper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(paper)
tex = paper._markdown_to_latex


class Paper(unittest.TestCase):
    def test_a_table_is_a_table(self):
        out = tex("| a | b |\n|---|--:|\n| 1 | $x|y$ |")
        self.assertIn(r"\toprule", out)
        self.assertIn("{lr}", out)
        self.assertNotIn("|---", out)
        self.assertIn("$x|y$", out)

    def test_a_wide_table_stays_on_the_page(self):
        self.assertIn(r"\begin{tabularx}{\linewidth}", tex("| a | b |\n|---|---|\n| 1 | " + "word " * 30 + "|"))

    def test_the_abstract_is_a_block_and_closes(self):
        for head in ("Abstract", "Аннотация"):
            out = tex(f"# {head}\nShort.\n\n# One\nText")
            self.assertLess(out.index(r"\end{abstract}"), out.index(r"\section"))

    def test_the_words_of_the_class_follow_the_paper(self):
        ru = paper._build_tex("Проверка", "T27", "Это русский текст", "a4paper", "fontspec")
        en = paper._build_tex("A check", "T27", "An English text with one имя", "a4paper", "fontspec")
        self.assertIn("Аннотация", ru)
        self.assertNotIn("Аннотация", en)


unittest.main()
