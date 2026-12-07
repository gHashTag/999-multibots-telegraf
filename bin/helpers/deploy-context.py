#!/usr/bin/env python3
"""Slim docker build context from `git archive`.

Reads a `git archive <ref>` tar from stdin, drops what .dockerignore would
drop (docs, tests, media, other apps' trees, scripts/ minus install-hooks),
and writes a gzipped tar to the output path. Keeps the VPS upload small:
whole repo archive is ~240 MB, the bot image's real context is ~3 MB.

    git archive HEAD | deploy-context.py /tmp/ctx/deploy.tar.gz

The filter is a translation of /.dockerignore; when .dockerignore changes,
change it here too. Kept files that MUST always exist are asserted before
the archive is written, so a broken filter fails loud, not at docker build.
"""
import io
import os
import re
import sys
import tarfile

MUST_EXIST = (
    "Dockerfile",
    "package.json",
    "package-lock.json",
    "scripts/install-hooks.cjs",
    "src/index.ts",
    "src/navigation/config/miniApp.config.ts",
    "tsconfig.json",
)

KEEP = re.compile(r"^scripts/install-hooks\.cjs$")

# Translated from /.dockerignore (order does not matter; first match wins).
EXCLUDE = (
    r"(^|/)\.git(/|$)", r"(^|/)\.github(/|$)", r"(^|/)\.vscode(/|$)",
    r"(^|/)\.claude(/|$)", r"(^|/)\.crush(/|$)", r"(^|/)\.cursor(/|$)",
    r"(^|/)\.clinerules", r"(^|/)\.huskyrc", r"(^|/)\.nvmrc$",
    r"(^|/)\.tool-versions$", r"(^|/)\.env", r"(^|/)\.DS_Store$", r"\._",
    r"\.swp$", r"~$", r"(^|/)node_modules(/|$)", r"(^|/)dist(/|$)",
    r"(^|/)coverage(/|$)", r"(^|/)logs(/|$)", r"(^|/)worktrees(/|$)",
    r"(^|/)avatar_brain(/|$)", r"(^|/)data(/|$)", r"(^|/)mobile(/|$)",
    r"(^|/)docs(/|$)", r"(^|/)sql(/|$)", r"(^|/)packages(/|$)",
    r"(^|/)agents(/|$)", r"(^|/)tests(/|$)", r"(^|/)apps(/|$)",
    r"(^|/)src/uploads(/|$)", r"(^|/)uploads(/|$)", r"(^|/)scripts/",
    r"(^|/)src/__tests__(/|$)", r"(^|/)jest\.config\.js$",
    r"\.log$", r"\.tmp$", r"\.temp$", r"\.md$", r"\.txt$",
    r"\.test\.ts$", r"\.spec\.ts$", r"\.eslintrc", r"\.eslintignore",
    r"\.editorconfig", r"\.lintstagedrc\.json$", r"\.prettierrc",
    r"\.(mp4|mov|avi|webm|mkv|flv|png|jpg|jpeg|gif|webp|svg|ico|bmp|tiff)$",
)


def excluded(name: str) -> bool:
    if KEEP.match(name):
        return False
    return any(re.search(rx, name) for rx in EXCLUDE)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("usage: git archive <ref> | deploy-context.py OUT.tar.gz")
    out_path = sys.argv[1]
    # The source stream cannot be rewound (stdin), so keep file contents in
    # memory while streaming (~3 MB) and assert the MUST_EXIST list before
    # anything is written: a broken filter fails loud, not at docker build.
    files = []
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|*") as src:
        for member in src:
            if member.isdir() or excluded(member.name):
                continue
            files.append((member, src.extractfile(member).read()))
    names = {m.name for m, _ in files}
    missing = [m for m in MUST_EXIST if m not in names]
    if missing:
        sys.exit(f"deploy-context: filter would drop required files: {missing}")
    with tarfile.open(out_path, "w:gz") as dst:
        for member, data in files:
            member.size = len(data)
            dst.addfile(member, fileobj=io.BytesIO(data))
    size = os.path.getsize(out_path) / 1e6
    print(f"deploy-context: {len(files)} files, {size:.1f} MB -> {out_path}")


if __name__ == "__main__":
    main()
