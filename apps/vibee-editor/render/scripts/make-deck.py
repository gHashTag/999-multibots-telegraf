#!/usr/bin/env python3
"""Build a star-dust deck link: base64url(deflate-raw(JSON [lang, tag, rows])).

Deck shell (player/public/kit/deck/deck.html) reads location.hash, splits on '~',
decodes part 0 with atob after translating '-'->'+' and '_'->'/', inflates
deflate-raw, parses JSON [lang, tag, rows], and each row is [heading, text, plate]
where plate is a key in plates.json (a dust-baked line drawing).
"""
import base64, json, sys, zlib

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
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    code = deck_code(spec["lang"], spec.get("tag", "t27"), spec["rows"])
    back = deck_decode(code)
    assert back[0] == spec["lang"] and back[2] == spec["rows"], "round-trip mismatch"
    base = "https://app.t27.ai/kit/deck/deck.html"
    print(f"{base}#{code}~{spec['lang']}~1")
    print(f"bytes={len(code)} rows={len(spec['rows'])}", file=sys.stderr)
