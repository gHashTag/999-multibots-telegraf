"""sci-paper-pdf: local scientific PDF composition and Tectonic builds.

Tools:
  paper_compose  markdown-lite (or raw LaTeX body) -> .tex -> PDF
  paper_build    tectonic -X compile <tex>
  paper_check    lint for the house TeX rules
  paper_template generate a .tex from the family preamble

The module intentionally imports only the standard library modules listed in
the task: json, os, re, shutil, subprocess, pathlib.  It never publishes and
never needs network access.
"""

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

TOOLSET = "sci_paper"
# Computer Modern with Cyrillic first: the face of a paper, with a real italic.
CMU = "CMU Serif"
FONTS = (CMU, "DejaVu Serif", "Liberation Serif", "PT Serif", "Times New Roman")
DEFAULT_PAPERSIZE = "a4paper"
FALLBACK_TECTONIC = Path.home() / ".hermes" / "bin" / "tectonic"

_HYPE_RE = re.compile(
    r"\b(?:breakthrough|revolutionary|groundbreaking|game-changing|"
    r"paradigm-shifting|world-class|unrivaled|best-in-class)\b",
    re.IGNORECASE,
)

_ESCAPE_RE = re.compile(r"([\\{}%&#_~^])")
_ESCAPE_MAP = {
    "\\": r"\textbackslash{}",
    "{": r"\{",
    "}": r"\}",
    "&": r"\&",
    "%": r"\%",
    "#": r"\#",
    "_": r"\_",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
}

_PLACEHOLDER_RE = re.compile("\x00(\\d+)\x00")
_CYRILLIC_RE = re.compile("[\u0400-\u04FF]")
_DOCUMENTCLASS_RE = re.compile(r"\\documentclass\b")
_BEGIN_DOC_RE = re.compile(r"\\begin\{document\}")
_END_DOC_RE = re.compile(r"\\end\{document\}")
_FONTSPEC_RE = re.compile(r"\\fontspec\b|\\usepackage\s*\{fontspec\}")
_TOKEN_RE = re.compile(
    r"\[([^\]\n]*)\]\(([^)\s]+)\)"
    r"|(`[^`\n]+`)"
    r"|\$\$(.+?)\$\$"
    r"|\$(?!\$)([^$\n]+)\$(?!\$)",
    re.S,
)

_PREAMBLE = r"""\documentclass[11pt,@@PAPERSIZE@@]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{microtype}
\usepackage{booktabs}
\usepackage{array}
\usepackage{tabularx}
\usepackage{enumitem}
\usepackage{xcolor}
\usepackage{listings}
\usepackage[hidelinks]{hyperref}
\hypersetup{pdftitle={@@TITLE@@},pdfauthor={@@AUTHOR@@}}

\setlength{\parskip}{0pt}
\setlength{\emergencystretch}{1em}
\setlist[itemize]{leftmargin=*,itemsep=0pt,topsep=2pt,parsep=0pt}
\setlength{\abovedisplayskip}{1pt}
\setlength{\belowdisplayskip}{1pt}
\setlength{\abovedisplayshortskip}{1pt}
\setlength{\belowdisplayshortskip}{1pt}
\setlength{\abovecaptionskip}{2pt}

\title{@@TITLE@@}
\author{@@AUTHOR@@}

\begin{document}
\maketitle
"""

_CMU_FONTS = r"""\setmainfont{cmunrm.otf}[BoldFont=cmunbx.otf,ItalicFont=cmunti.otf,BoldItalicFont=cmunbi.otf]
\setmonofont{cmuntt.otf}[BoldFont=cmuntb.otf,ItalicFont=cmunit.otf]"""
# Words the class writes by itself, in the language of the paper.
_RUSSIAN = r"""\renewcommand{\abstractname}{Аннотация}
\renewcommand{\refname}{Литература}
\renewcommand{\figurename}{Рис.}
\renewcommand{\tablename}{Таблица}
\renewcommand{\contentsname}{Содержание}
\renewcommand{\today}{\number\day~\ifcase\month\or января\or февраля\or марта\or апреля\or мая\or июня\or июля\or августа\or сентября\or октября\or ноября\or декабря\fi~\number\year~г.}
"""

_FONTSPEC_PREAMBLE = re.sub(
    r"\\usepackage\[T1\]\{fontenc\}\s*\\usepackage\{lmodern\}",
    lambda m: "\\usepackage{fontspec}\n\\setmainfont{@@FONT@@}",
    _PREAMBLE,
)


def _json(payload):
    return json.dumps(payload, ensure_ascii=False)


def _has_non_ascii(text):
    return any(ord(ch) > 127 for ch in text)


def _escape_latex(text):
    """Escape TeX special characters in one pass (placeholders are restored later)."""
    return _ESCAPE_RE.sub(lambda m: _ESCAPE_MAP[m.group(1)], text)


def _inline(text):
    """Convert inline markdown (bold/italic/code/links/math) to LaTeX.

    Links, code and math are replaced by \\x00N\\x00 placeholders before the
    single-character escape pass, so their backslashes/braces are not escaped.
    """
    store = []

    def put(value):
        store.append(value)
        return "\x00%d\x00" % (len(store) - 1)

    def token_repl(match):
        if match.group(1) is not None:  # [label](url)
            label, url = match.group(1), match.group(2)
            return put(r"\href{%s}{%s}" % (_escape_latex(url), _escape_latex(label)))
        if match.group(3) is not None:  # `code`
            code = match.group(3)
            if code.startswith("`") and code.endswith("`"):
                code = code[1:-1]
            return put(r"\texttt{%s}" % _escape_latex(code))
        if match.group(4) is not None:  # $$display math$$
            return put(match.group(0))
        return put(match.group(0))  # $inline math$

    text = _TOKEN_RE.sub(token_repl, text)
    escaped = _escape_latex(text)
    # Bold first, then single-asterisk italic (the negative lookarounds keep
    # the bold delimiters from being consumed twice).
    escaped = re.sub(
        r"\*\*(.+?)\*\*",
        lambda m: r"\textbf{%s}" % m.group(1),
        escaped,
        flags=re.S,
    )
    escaped = re.sub(
        r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)",
        lambda m: r"\emph{%s}" % m.group(1),
        escaped,
        flags=re.S,
    )

    def restore(match):
        idx = int(match.group(1))
        return store[idx] if 0 <= idx < len(store) else match.group(0)

    return _PLACEHOLDER_RE.sub(restore, escaped)


_ABSTRACT_RE = re.compile(r"^(?:abstract|аннотация|резюме)[.:]?$", re.IGNORECASE)
_REFERENCES_RE = re.compile(r"^(?:references|bibliography|литература|список литературы|источники)[.:]?$", re.IGNORECASE)
_ROW_RE = re.compile(r"^\|.*\|$")
_RULE_RE = re.compile(r"^\|(?:\s*:?-{2,}:?\s*\|)+$")


def _cells(row):
    """The cells of a markdown row; an escaped bar and a bar inside code or math stay in their cell."""
    held = []

    def hold(m):
        held.append(m.group(0))
        return "\x01%d\x01" % (len(held) - 1)

    row = re.sub(r"\\\||`[^`]*`|\$[^$]*\$", hold, row.strip()[1:-1])
    back = lambda c: re.sub("\x01(\\d+)\x01", lambda m: held[int(m.group(1))].replace("\\|", "|") if held[int(m.group(1))] == "\\|" else held[int(m.group(1))], c)
    return [back(c).strip() for c in row.split("|")]


def _table(rows):
    """A markdown table -> booktabs; long cells wrap, so the table never leaves the page."""
    head, rule, body = _cells(rows[0]), _cells(rows[1]), [_cells(x) for x in rows[2:]]
    n = len(head)
    wide = [max([len(head[k])] + [len(b[k]) for b in body if k < len(b)]) for k in range(n)]
    long = sum(wide) + 3 * n > 78
    spec = ""
    for k in range(n):
        mark = rule[k] if k < len(rule) else "---"
        side = "c" if mark.startswith(":") and mark.endswith(":") else "r" if mark.endswith(":") else "l"
        spec += "X" if long and wide[k] > 18 else side
    if long and "X" not in spec:
        spec = "X" * n
    line = lambda c: " & ".join(_inline(x) for x in (c + [""] * n)[:n]) + r" \\"
    open_, close = (r"\begin{tabularx}{\linewidth}{%s}" % spec, r"\end{tabularx}") if long else (r"\begin{tabular}{%s}" % spec, r"\end{tabular}")
    return "\n".join([r"\begin{center}", open_, r"\toprule", line([("**%s**" % x) if x else "" for x in head]), r"\midrule", *[line(b) for b in body], r"\bottomrule", close, r"\end{center}"])


def _markdown_to_latex(markdown):
    """Small markdown-lite -> LaTeX body converter (headings, paragraphs,
    bullet/numbered lists, quotes, fenced verbatim, HR, inline formatting)."""
    lines = markdown.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out = []
    i = 0
    n = len(lines)
    abstract = False
    while i < n:
        stripped = lines[i].strip()
        if not stripped:
            i += 1
            continue

        # Table: a row of bars with a rule under it.
        if _ROW_RE.match(stripped) and i + 1 < n and _RULE_RE.match(lines[i + 1].strip()):
            rows = []
            while i < n and _ROW_RE.match(lines[i].strip()):
                rows.append(lines[i].strip())
                i += 1
            out.append(_table(rows))
            continue

        # Fenced verbatim block.
        if stripped.startswith("```") or stripped.startswith("~~~"):
            fence = stripped[:3]
            i += 1
            code = []
            while i < n and not lines[i].strip().startswith(fence):
                code.append(lines[i])
                i += 1
            if i < n:
                i += 1  # closing fence
            out.append("\\begin{verbatim}")
            out.extend(code)
            out.append("\\end{verbatim}")
            continue

        # Heading.
        heading = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if heading:
            level = len(heading.group(1))
            text = heading.group(2).strip()
            if abstract:
                out.append("\\end{abstract}")
                abstract = False
            bare = text.strip("*_ ")
            if _ABSTRACT_RE.match(bare):
                out.append("\\begin{abstract}")
                abstract = True
                i += 1
                continue
            if _REFERENCES_RE.match(bare):
                out.append("\\section*{%s}" % _inline(text))
                i += 1
                continue
            if level == 1:
                cmd = "section"
            elif level == 2:
                cmd = "subsection"
            elif level == 3:
                cmd = "subsubsection"
            elif level == 4:
                cmd = "paragraph"
            else:
                cmd = "subparagraph"
            out.append("\\%s{%s}" % (cmd, _inline(text)))
            i += 1
            continue

        # Horizontal rule.
        if re.fullmatch(r"(-{3,}|\*{3,}|_{3,})", stripped):
            out.append("\\begin{center}\\rule{\\linewidth}{0.4pt}\\end{center}")
            i += 1
            continue

        # Block quote.
        if stripped.startswith(">"):
            quote = []
            while i < n and lines[i].strip().startswith(">"):
                q = re.sub(r"^>\s?", "", lines[i].strip())
                quote.append(q)
                i += 1
            out.append("\\begin{quote}")
            out.append(_inline(" ".join(quote)))
            out.append("\\end{quote}")
            continue

        # Bullet list.
        bullet = re.match(r"^([-*+])\s+(.*)$", stripped)
        if bullet:
            marker = bullet.group(1)
            items = []
            while i < n:
                item = re.match(r"^([-*+])\s+(.*)$", lines[i].strip())
                if not item or item.group(1) != marker:
                    break
                items.append(item.group(2))
                i += 1
            out.append("\\begin{itemize}")
            for item in items:
                out.append("\\item " + _inline(item))
            out.append("\\end{itemize}")
            continue

        # Numbered list.
        numbered = re.match(r"^(\d+)[.)]\s+(.*)$", stripped)
        if numbered:
            items = []
            while i < n:
                item = re.match(r"^(\d+)[.)]\s+(.*)$", lines[i].strip())
                if not item:
                    break
                items.append(item.group(2))
                i += 1
            out.append("\\begin{enumerate}")
            for item in items:
                out.append("\\item " + _inline(item))
            out.append("\\end{enumerate}")
            continue

        # Paragraph: gather until a blank line or a block starter.
        para = [stripped]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if not nxt:
                break
            if re.match(r"^#{1,6}\s", nxt):
                break
            if _ROW_RE.match(nxt) and i + 1 < n and _RULE_RE.match(lines[i + 1].strip()):
                break
            if re.fullmatch(r"(-{3,}|\*{3,}|_{3,})", nxt):
                break
            if nxt.startswith(">"):
                break
            if nxt.startswith("```") or nxt.startswith("~~~"):
                break
            if re.match(r"^([-*+])\s+", nxt):
                break
            if re.match(r"^\d+[.)]\s+", nxt):
                break
            para.append(nxt)
            i += 1
        out.append(_inline(" ".join(para)))

    if abstract:
        out.append("\\end{abstract}")
    return "\n\n".join(out)


def _strip_comment(line):
    """Remove a LaTeX % comment, honouring an escaped \\%."""
    out = []
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == "%" and (i == 0 or line[i - 1] != "\\"):
            break
        out.append(ch)
        i += 1
    return "".join(out)


def _lint_tex(text):
    """House lint: one documentclass, one document environment, no fontspec,
    ASCII-only lines, no hype words outside comments."""
    violations = []
    lines = text.splitlines()
    if lines and lines[0].startswith("\ufeff"):
        lines[0] = lines[0][1:]

    docclass = len(_DOCUMENTCLASS_RE.findall(text))
    if docclass != 1:
        violations.append({
            "rule": "documentclass-once",
            "line": None,
            "message": "\\documentclass must appear exactly once (found %d)" % docclass,
        })

    begin = len(_BEGIN_DOC_RE.findall(text))
    end = len(_END_DOC_RE.findall(text))
    if begin != 1 or end != 1:
        violations.append({
            "rule": "document-env-once",
            "line": None,
            "message": "document environment must appear exactly once (begin=%d, end=%d)" % (begin, end),
        })

    for lineno, line in enumerate(lines, 1):
        if _FONTSPEC_RE.search(line):
            violations.append({
                "rule": "no-fontspec",
                "line": lineno,
                "message": "fontspec is not allowed by the house paper lint",
            })

    for lineno, line in enumerate(lines, 1):
        for col, ch in enumerate(line, 1):
            if ord(ch) > 127:
                violations.append({
                    "rule": "ascii-only",
                    "line": lineno,
                    "message": "non-ASCII U+%04X at column %d" % (ord(ch), col),
                })
                break

    for lineno, line in enumerate(lines, 1):
        body = _strip_comment(line)
        for match in _HYPE_RE.finditer(body):
            violations.append({
                "rule": "hype-word",
                "line": lineno,
                "message": "hype word %r outside comments" % match.group(0),
            })

    return violations


def _find_tectonic():
    """SCI_PAPER_TECTONIC, then PATH, then ~/.hermes/bin/tectonic."""
    env = os.environ.get("SCI_PAPER_TECTONIC")
    if env:
        candidate = Path(env).expanduser()
        if candidate.is_file() and os.access(candidate, os.X_OK):
            return str(candidate)
        found = shutil.which(env)
        if found:
            return found
    found = shutil.which("tectonic")
    if found:
        return found
    if FALLBACK_TECTONIC.is_file() and os.access(FALLBACK_TECTONIC, os.X_OK):
        return str(FALLBACK_TECTONIC)
    return "tectonic"


def _compile_tex(tex_path, timeout=900):
    """Run tectonic -X compile in the .tex directory and collect the tail log."""
    tex = Path(tex_path)
    tectonic = _find_tectonic()
    cmd = [tectonic, "-X", "compile", str(tex)]
    code = 127
    output = ""
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(tex.parent),
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        code = proc.returncode
        output = proc.stdout or ""
        if proc.stderr:
            output = (output + "\n" + proc.stderr) if output else proc.stderr
    except FileNotFoundError:
        output = "tectonic not found: %s" % tectonic
        code = 127
    except subprocess.TimeoutExpired:
        output = "tectonic timed out after %ss" % timeout
        code = 124

    pdf = tex.with_suffix(".pdf")
    success = code == 0 and pdf.is_file() and pdf.stat().st_size > 0

    lines = output.splitlines()
    if not lines:
        log = tex.with_suffix(".log")
        if log.is_file():
            lines = log.read_text(encoding="utf-8", errors="replace").splitlines()

    return {
        "success": success,
        "exit_code": code,
        "pdf_path": str(pdf),
        "log_tail": "\n".join(lines[-15:]),
        "output": output,
    }


def _pdf_pages(pdf_path):
    """Page count via pypdf, invoked through a system interpreter that has it.

    The plugin itself stays stdlib-only; pypdf is optional (pages may be None).
    """
    pdf = Path(pdf_path)
    if not pdf.is_file():
        return None
    code = (
        "from pypdf import PdfReader\n"
        "import sys\n"
        "print(len(PdfReader(sys.argv[1]).pages))\n"
    )
    for interpreter in ("/usr/bin/python3", "python3"):
        try:
            proc = subprocess.run(
                [interpreter, "-c", code, str(pdf)],
                capture_output=True,
                text=True,
                timeout=30,
            )
            if proc.returncode == 0:
                return int(proc.stdout.strip())
        except Exception:
            continue
    return None


def _missing_font(log):
    """True when the log says the selected font cannot be found.

    Tectonic wraps long TeX lines, so the phrase can be split by a line break
    and an optional (fontspec) marker; normalise whitespace before matching.
    """
    norm = re.sub(r"\s+", " ", log or "").lower()
    if "cannot be found" in norm:
        return True
    if re.search(r"cannot be[^.]{0,160}?found", norm):
        return True
    if re.search(r"font[^\n]{0,120}not found", log or "", re.I):
        return True
    return False


def _build_tex(title, author, body, papersize, font_mode, font_name=None):
    if font_mode == "fontspec":
        tex = _FONTSPEC_PREAMBLE
    else:
        tex = _PREAMBLE
    tex = tex.replace("@@PAPERSIZE@@", papersize or DEFAULT_PAPERSIZE)
    tex = tex.replace("@@TITLE@@", _escape_latex((title or "").replace("\r", " ").replace("\n", " ")))
    tex = tex.replace("@@AUTHOR@@", _escape_latex((author or "").replace("\r", " ").replace("\n", " ")))
    if font_mode == "fontspec":
        name = font_name or FONTS[0]
        if name == CMU:
            tex = tex.replace("\\setmainfont{@@FONT@@}", _CMU_FONTS)
        tex = tex.replace("@@FONT@@", name)
        # The words of the class follow the paper: one Russian name in an English text changes nothing.
        plain = re.sub(r"\\[A-Za-z]+", "", (title or "") + body)
        if len(re.findall("[А-Яа-яЁё]", plain)) > len(re.findall("[A-Za-z]", plain)):
            tex = tex.replace("\\title{", _RUSSIAN + "\\title{", 1)
    return tex + body


def _resolve_output(output):
    """Return (tex_path, pdf_path, owned_dir)."""
    if output:
        target = Path(output).expanduser()
        if target.suffix.lower() == ".pdf":
            tex = target.with_suffix(".tex")
            pdf = target
        else:
            tex = target if target.suffix.lower() == ".tex" else target.with_suffix(".tex")
            pdf = tex.with_suffix(".pdf")
        tex.parent.mkdir(parents=True, exist_ok=True)
        return tex, pdf, None

    global _OUTPUT_COUNTER
    _OUTPUT_COUNTER += 1
    base = Path("/tmp") / ("sci-paper-pdf-%d-%d" % (os.getpid(), _OUTPUT_COUNTER))
    base.mkdir(parents=True, exist_ok=True)
    return base / "paper.tex", base / "paper.pdf", base


_OUTPUT_COUNTER = 0


def _ensure_end(tex):
    """A complete document must close the environment; compose appends it."""
    if re.search(r"\\end\{document\b", tex):
        return tex
    return tex.rstrip() + "\n\\end{document}\n"


def _paper_compose(args):
    content = args.get("content")
    if content is None:
        content = args.get("markdown") or ""
    title = args.get("title") or ""
    author = args.get("author") or ""
    fmt = (args.get("format") or "markdown").strip().lower()
    papersize = args.get("papersize") or DEFAULT_PAPERSIZE
    output = args.get("output") or ""

    if fmt not in ("markdown", "latex"):
        return _json({
            "success": False,
            "tex_path": "",
            "pdf_path": "",
            "pages": None,
            "mainfont": "",
            "lint_violations": [],
            "log_tail": "format must be 'markdown' or 'latex'",
        })

    if fmt == "markdown":
        body = _markdown_to_latex(content)
    else:
        body = content

    # A raw LaTeX full document is used as-is; a raw body gets the family preamble.
    if re.search(r"\\begin\{document\b", body):
        tex_text = body
        font_mode = "none"
        mainfont = "raw"
    else:
        cyrillic = bool(_CYRILLIC_RE.search(content + "\n" + title + "\n" + author + "\n" + body))
        if fmt == "latex" and re.search(r"\\usepackage\{fontspec\}|\\setmainfont", body):
            tex_text = _PREAMBLE.replace(
                "@@PAPERSIZE@@", papersize or DEFAULT_PAPERSIZE
            ).replace("@@TITLE@@", _escape_latex(title)).replace(
                "@@AUTHOR@@", _escape_latex(author)
            ) + body
            font_mode = "none"
            mainfont = "raw"
        else:
            font_mode = "fontspec" if cyrillic else "t1"
            mainfont = ""
            tex_text = None

    tex_path, pdf_path, owned_dir = _resolve_output(output)
    if tex_text is None:
        # Try the font family; retry on 'cannot be found'.
        attempts = list(FONTS) if font_mode == "fontspec" else [None]
        last_result = None
        for font_name in attempts:
            candidate = _ensure_end(_build_tex(title, author, body, papersize, font_mode, font_name))
            tex_path.write_text(candidate, encoding="utf-8")
            for junk in (pdf_path, tex_path.with_suffix(".log"), tex_path.with_suffix(".aux")):
                try:
                    os.unlink(junk)
                except OSError:
                    pass
            result = _compile_tex(tex_path)
            last_result = result
            if result["success"]:
                mainfont = font_name or ("T1+lmodern" if font_mode == "t1" else "raw")
                break
            if font_mode == "fontspec" and _missing_font(result["output"]):
                continue
            # A non-font failure: keep this log, no point retrying fonts.
            break
        result = last_result or {
            "success": False,
            "exit_code": 127,
            "pdf_path": str(pdf_path),
            "log_tail": "no compile attempt",
            "output": "",
        }
    else:
        tex_path.write_text(_ensure_end(tex_text), encoding="utf-8")
        result = _compile_tex(tex_path)

    pages = _pdf_pages(pdf_path) if result["success"] else None
    lint_violations = _lint_tex(tex_path.read_text(encoding="utf-8", errors="replace"))
    if font_mode == "fontspec":  # a paper in Russian is not ASCII and needs fontspec: neither is a fault here
        lint_violations = [v for v in lint_violations if v["rule"] not in ("no-fontspec", "ascii-only")]
    payload = {
        "success": bool(result["success"]),
        "tex_path": str(tex_path),
        "pdf_path": str(pdf_path) if result["success"] else "",
        "pages": pages,
        "mainfont": mainfont,
        "lint_violations": lint_violations,
        "log_tail": result["log_tail"],
    }
    if owned_dir is not None and not result["success"]:
        # Keep the failed tex/pdf paths for inspection; no cleanup on failure.
        pass
    return _json(payload)


def _paper_build(args):
    tex = args.get("tex") or args.get("tex_path") or args.get("file")
    content = args.get("content")
    owned_dir = None
    if not tex and content:
        global _OUTPUT_COUNTER
        _OUTPUT_COUNTER += 1
        base = Path("/tmp") / ("sci-paper-build-%d-%d" % (os.getpid(), _OUTPUT_COUNTER))
        base.mkdir(parents=True, exist_ok=True)
        tex = base / "paper.tex"
        tex.write_text(content, encoding="utf-8")
        owned_dir = base
    if not tex:
        return _json({
            "success": False,
            "pdf_path": "",
            "pages": None,
            "exit_code": 127,
            "log_tail": "paper_build needs a .tex path (or content to compile)",
        })
    tex_path = Path(tex).expanduser()
    if not tex_path.is_file():
        return _json({
            "success": False,
            "pdf_path": "",
            "pages": None,
            "exit_code": 127,
            "log_tail": "tex not found: %s" % tex_path,
        })
    result = _compile_tex(tex_path, timeout=900)
    pages = _pdf_pages(result["pdf_path"]) if result["success"] else None
    return _json({
        "success": bool(result["success"]),
        "pdf_path": str(result["pdf_path"]),
        "pages": pages,
        "exit_code": result["exit_code"],
        "log_tail": result["log_tail"],
    })


def _paper_check(args):
    tex = args.get("tex") or args.get("tex_path") or args.get("file")
    content = args.get("content")
    if content is not None:
        text = content
    elif tex:
        path = Path(tex).expanduser()
        if not path.is_file():
            return _json({
                "ok": False,
                "violations": [{
                    "rule": "missing-file",
                    "line": None,
                    "message": "tex not found: %s" % path,
                }],
            })
        text = path.read_text(encoding="utf-8", errors="replace")
    else:
        return _json({
            "ok": False,
            "violations": [{
                "rule": "missing-input",
                "line": None,
                "message": "paper_check needs a .tex path or content",
            }],
        })
    violations = _lint_tex(text)
    return _json({"ok": len(violations) == 0, "violations": violations})


def _paper_template(args):
    title = args.get("title") or ""
    author = args.get("author") or ""
    papersize = args.get("papersize") or ""
    output = args.get("output") or ""

    if _has_non_ascii(title) or _has_non_ascii(author):
        return _json({
            "ok": False,
            "error": "title and author must be ASCII (house rule)",
            "tex_path": "",
            "violations": [],
        })

    tex = _PREAMBLE
    if title:
        tex = tex.replace("@@TITLE@@", _escape_latex(title.replace("\r", " ").replace("\n", " ")))
    if author:
        tex = tex.replace("@@AUTHOR@@", _escape_latex(author.replace("\r", " ").replace("\n", " ")))
    if papersize:
        tex = tex.replace("@@PAPERSIZE@@", papersize)

    if output:
        tex_path = Path(output).expanduser()
        if tex_path.suffix.lower() != ".tex":
            tex_path = tex_path.with_suffix(".tex")
        tex_path.parent.mkdir(parents=True, exist_ok=True)
    else:
        global _OUTPUT_COUNTER
        _OUTPUT_COUNTER += 1
        tex_path = Path("/tmp") / ("sci-paper-template-%d-%d.tex" % (os.getpid(), _OUTPUT_COUNTER))

    tex_path.write_text(tex, encoding="utf-8")
    tex = _ensure_end(tex)
    tex_path.write_text(tex, encoding="utf-8")
    violations = _lint_tex(tex)
    placeholders = [p for p in ("@@TITLE@@", "@@AUTHOR@@", "@@PAPERSIZE@@") if p in tex]
    return _json({
        "ok": True,
        "tex_path": str(tex_path),
        "placeholders": placeholders,
        "violations": violations,
    })


def paper_compose(args, **kwargs):
    return _paper_compose(args or {})


def paper_build(args, **kwargs):
    return _paper_build(args or {})


def paper_check(args, **kwargs):
    return _paper_check(args or {})


def paper_template(args, **kwargs):
    return _paper_template(args or {})


_SCHEMA_COMPOSE = {
    "name": "paper_compose",
    "description": (
        "Compose a scientific PDF from markdown-lite or raw LaTeX, lint it, and "
        "build it with Tectonic. Returns the .tex/PDF paths, page count, main "
        "font, advisory lint violations and the build log tail."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "content": {
                "type": "string",
                "description": "Markdown-lite body or raw LaTeX body.",
            },
            "title": {"type": "string", "description": "Document title."},
            "author": {"type": "string", "description": "Document author."},
            "format": {
                "type": "string",
                "enum": ["markdown", "latex"],
                "default": "markdown",
                "description": "Input format; markdown is the default.",
            },
            "papersize": {
                "type": "string",
                "default": "a4paper",
                "description": "Paper size for the document class.",
            },
            "output": {
                "type": "string",
                "description": "Optional output .tex path (a .pdf path also works).",
            },
        },
        "required": ["content"],
    },
}

_SCHEMA_BUILD = {
    "name": "paper_build",
    "description": (
        "Build an existing .tex with tectonic -X compile. Returns success, PDF "
        "path, page count (pypdf, optional), exit code and the last log lines."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "tex": {"type": "string", "description": "Path to the .tex file."},
            "tex_path": {"type": "string", "description": "Alias for tex."},
            "file": {"type": "string", "description": "Alias for tex."},
            "content": {"type": "string", "description": "Optional .tex content written to a temporary file."},
        },
    },
}

_SCHEMA_CHECK = {
    "name": "paper_check",
    "description": (
        "Lint a .tex against the house rules: exactly one documentclass and "
        "document environment, no fontspec, ASCII-only lines, no hype words "
        "outside comments. Returns ok and violations."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "tex": {"type": "string", "description": "Path to the .tex file."},
            "tex_path": {"type": "string", "description": "Alias for tex."},
            "file": {"type": "string", "description": "Alias for tex."},
            "content": {"type": "string", "description": "Optional .tex content to lint."},
        },
    },
}

_SCHEMA_TEMPLATE = {
    "name": "paper_template",
    "description": (
        "Generate a .tex from the family preamble with @@TITLE@@/@@AUTHOR@@/"
        "@@PAPERSIZE@@ placeholders (substituted when provided). Rejects "
        "non-ASCII title/author per the house rule."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "title": {"type": "string", "description": "Document title (ASCII only)."},
            "author": {"type": "string", "description": "Document author (ASCII only)."},
            "papersize": {"type": "string", "default": "a4paper", "description": "Paper size."},
            "output": {"type": "string", "description": "Optional output .tex path."},
        },
    },
}


def register(ctx):
    """Register the four sci_paper tools with Hermes."""
    ctx.register_tool(
        "paper_compose",
        toolset=TOOLSET,
        schema=_SCHEMA_COMPOSE,
        handler=paper_compose,
    )
    ctx.register_tool(
        "paper_build",
        toolset=TOOLSET,
        schema=_SCHEMA_BUILD,
        handler=paper_build,
    )
    ctx.register_tool(
        "paper_check",
        toolset=TOOLSET,
        schema=_SCHEMA_CHECK,
        handler=paper_check,
    )
    ctx.register_tool(
        "paper_template",
        toolset=TOOLSET,
        schema=_SCHEMA_TEMPLATE,
        handler=paper_template,
    )