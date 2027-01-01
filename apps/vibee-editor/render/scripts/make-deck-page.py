#!/usr/bin/env python3
"""Generate a short-link page for a star-dust deck.

Emits kit/deck/p/<id>.html: a static redirect into deck.html#<deck-code>~<lang>~1.
The deck code is base64url(deflate-raw(JSON [lang, tag, rows])) — the exact payload
the deck shell (player/public/kit/deck/deck.html) reads from location.hash: it
translates '-'->'+' '_'->'/', atobs, inflates deflate-raw, parses [lang, tag, rows],
where each row is [heading, text, plate] and plate is a key in plates.json.
Output is fully derived from the spec file; never edit the page by hand.
"""
import base64, json, re, sys, zlib

SAFE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")

def deck_code(lang: str, tag: str, rows: list) -> str:
    for r in rows:
        assert len(r) == 3, f"row needs [heading, text, plate]: {r}"
    assert 1 <= len(rows) <= 40, "deck shell accepts 1..40 rows"
    raw = json.dumps([lang, tag, rows], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    comp = zlib.compressobj(9, zlib.DEFLATED, -15)
    blob = comp.compress(raw) + comp.flush()
    return base64.urlsafe_b64encode(blob).decode("ascii")

def deck_decode(code: str):
    raw = base64.urlsafe_b64decode(code + "=" * (-len(code) % 4))
    return json.loads(zlib.decompressobj(-15).decompress(raw))

if __name__ == "__main__":
    spec_path, out_path = sys.argv[1], sys.argv[2]
    spec = json.load(open(spec_path, encoding="utf-8"))
    ident = spec.get("tag", "t27")
    if not SAFE.match(ident):
        sys.exit(f"tag must be [a-z0-9-]: {ident!r}")
    code = deck_code(spec["lang"], ident, spec["rows"])
    assert deck_decode(code)[2] == spec["rows"], "round-trip mismatch"
    title = spec["rows"][0][0]
    lang = spec["lang"]
    page = (
        "<!doctype html>\n"
        '<meta charset="utf-8">\n'
        f'<title>{title}</title>\n'
        f'<meta http-equiv="refresh" content="0;url=../deck.html#{code}~{lang}~1">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        f'<a href="../deck.html#{code}~{lang}~1">{title}</a>\n'
    )
    open(out_path, "w", encoding="utf-8").write(page)
    print(out_path, f"code_bytes={len(code)} rows={len(spec['rows'])}")
