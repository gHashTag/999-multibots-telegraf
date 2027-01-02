#!/usr/bin/env python3
"""Build StarDustReel props from a deck spec — the deck IS the video source.

Reads: deck spec (loop/decks/*.json: {lang, tag, rows}), plates.json (deck
line drawings), deck.html (the 27-petal mark inside window.T27_LESSONS).
Emits props JSON for `remotion render src/index.blog.ts StarDustReel`.
Fully derived from these three files; never edit the output by hand.
"""
import json, re, sys

if __name__ == "__main__":
    spec_path, plates_path, deck_path, out_path = sys.argv[1:5]
    spec = json.load(open(spec_path, encoding="utf-8"))
    plates = json.load(open(plates_path, encoding="utf-8"))
    html = open(deck_path, encoding="utf-8").read()
    m = re.search(r"window\.T27_LESSONS=(\{.*?\})</script>", html, re.S)
    if not m:
        sys.exit("no T27_LESSONS block in deck.html")
    lessons = json.loads(m.group(1))
    mark = lessons.get("mark", "")

    rows = spec["rows"][1:]  # row 0 is the cover; the video cover is title/mark
    slides = []
    for h, t, key in rows:
        entry = plates.get(key)
        if not entry:
            sys.exit(f"plate key not in plates.json: {key}")
        svg, caption, bbox, labels = entry
        slides.append({
            "h": h,
            "t": t,
            "plateSvg": svg,
            "bbox": bbox,
            "labels": [{"text": l["text"], "x": l["x"], "y": l["y"], "size": l["size"]}
                       for l in (labels or [])],
        })
    cover = spec["rows"][0]
    props = {
        "lang": spec["lang"],
        "title": cover[0],
        "subtitle": cover[1],
        "dateline": f"{spec.get('dateline', 't27.ai')} · 1 min",
        "url": "t27.ai",
        "year": str(spec.get("year", 2027)),
        "markSvg": mark,
        "slides": slides,
    }
    json.dump(props, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
    print(out_path, f"slides={len(slides)} mark_bytes={len(mark)}")
