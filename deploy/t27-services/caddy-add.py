"""Adds handles for /api/agent/models, /api/agent/run, /api/agent/keys, /api/passport, /api/onboarding, /api/crew, /api/rooms, /api/chats, /api/promo, /api/files, /api/invite, /api/replies, /i, /api/voiceover, /live, /watch and /mcp to the site blocks of app.t27.ai and of the sslip name.

They go right under the opening brace: handle blocks are mutually exclusive and the first match wins, so
nothing below them changes for any other address. Blocks of other projects are left alone. Run twice, it
changes nothing the second time. Exit 1 when neither block is there.
"""
import os
import re
import sys

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
SITES = ("app.t27.ai", "t27ai-130-17-9-230.sslip.io")
DOORS = [(name, prefix, port) for name, prefix, port, on in (
    ("t27agent", "/api/agent/models /api/agent/run", 8093, os.environ.get("AGENT") == "yes"),
    ("t27passport", "/api/passport /api/passport/*", int(os.environ.get("PORT") or 8094), os.environ.get("PASS") == "yes"),
    # The person's own agent keys: the same process, which also takes a session of the web app.
    ("t27keys", "/api/agent/keys /api/agent/keys/*", int(os.environ.get("PORT") or 8094), os.environ.get("KEYS") == "yes"),
    # Hermes and DSH, admins only.
    ("t27crew", "/api/crew", int(os.environ.get("PORT") or 8094), os.environ.get("CREW") == "yes"),
    # Chats of several people; the gate of each is inside.
    ("t27rooms", "/api/rooms /api/rooms/*", int(os.environ.get("PORT") or 8094), os.environ.get("ROOMS") == "yes"),
    # What was made in a chat, kept for its owner.
    ("t27chats", "/api/chats", int(os.environ.get("PORT") or 8094), os.environ.get("CHATS") == "yes"),
    # The factory of promotion: the plan of a person, the counted links, the pictures.
    ("t27promo", "/api/promo /api/promo/*", int(os.environ.get("PORT") or 8094), os.environ.get("PROMO") == "yes"),
    # The shelf of files; what may be put there and by whom is inside.
    ("t27files", "/api/files /api/files/*", int(os.environ.get("PORT") or 8094), os.environ.get("FILES") == "yes"),
    # Who brought whom, and the short link of a person.
    ("t27invite", "/api/invite /api/invite/* /i/*", int(os.environ.get("PORT") or 8094), os.environ.get("INVITE") == "yes"),
    # Answers to clients that wait for a press.
    ("t27replies", "/api/replies /api/replies/*", int(os.environ.get("PORT") or 8094), os.environ.get("REPLIES") == "yes"),
    # Pictures of people from Telegram.
    ("t27face", "/api/face/*", int(os.environ.get("PORT") or 8094), os.environ.get("PASS") == "yes"),
    # My voice over my film.
    ("t27voice", "/api/voiceover /api/voiceover/*", int(os.environ.get("PORT") or 8094), os.environ.get("VOICE") == "yes"),
    ("t27road", "/api/onboarding/*", int(os.environ.get("PORT") or 8094), os.environ.get("ROAD") == "yes"),
    # The picture of a person's browser. Without it the app answers /live/ with itself and frames itself forever.
    ("t27live", "/live/* /watch/*", 8090, os.environ.get("LIVE") == "yes"),
    # The gate of /mcp and of its groups /mcp/<group>. When it does not answer, Caddy goes to the render server itself.
    ("t27mcp", "/mcp /mcp/*", int(os.environ.get("PORT") or 8094), os.environ.get("MCP") == "yes"),
) if on]

out, depth, found, i = [], 0, 0, 0
# The first version (2026-12-26 13:53) took the whole of /api/agent/*, where the render server keeps the
# chat and the keys of the app. Two addresses are ours, the rest goes back.
if "@t27agent path /api/agent /api/agent/*" in text:
    text = text.replace("@t27agent path /api/agent /api/agent/*", "@t27agent path /api/agent/models /api/agent/run")
    print("/api/agent/* is back with the render server; only /models and /run are ours")
# The gate's first block took /mcp alone; its groups are addresses under it.
if os.environ.get("MCP") == "yes" and re.search(r"@t27mcp path /mcp\n", text):
    text = re.sub(r"@t27mcp path /mcp\n", "@t27mcp path /mcp /mcp/*\n", text)
    print("/mcp/* goes to the gate too")
lines = text.split("\n")
while i < len(lines):
    line = lines[i]
    bare = re.sub(r"(^|\s)#.*$", "", line)
    names = [re.sub(r"^https?://", "", n) for n in re.split(r"[,\s]+", bare.replace("{", " ")) if n]
    opens = depth == 0 and bare.rstrip().endswith("{") and any(n in SITES for n in names)
    out.append(line)
    if opens:
        found += 1
        end, d = i, 0
        while end < len(lines):
            b = re.sub(r"(^|\s)#.*$", "", lines[end])
            d += len(re.findall(r"\{(?=\s*$)", b)) - (1 if b.strip() == "}" else 0)
            if d == 0:
                break
            end += 1
        block = "\n".join(lines[i:end])
        for name, prefix, port in DOORS:
            if f"@{name} " not in block:
                proxy = [f"\t\treverse_proxy 127.0.0.1:{port}"]
                if name == "t27mcp":
                    proxy = [f"\t\treverse_proxy 127.0.0.1:{port} 127.0.0.1:8090 {{", "\t\t\tlb_policy first", "\t\t\tlb_try_duration 3s", "\t\t\tfail_duration 10s", "\t\t}"]
                if name == "t27live":
                    # Every frame at once, and only we and Telegram may frame it.
                    proxy = [
                        "\t\theader ?Content-Security-Policy \"frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t27.ai\"",
                        f"\t\treverse_proxy 127.0.0.1:{port} {{", "\t\t\tflush_interval -1", "\t\t}",
                    ]
                out += [f"\t@{name} path {prefix}", f"\thandle @{name} {{", *proxy, "\t}"]
                print(f"{names[0]}: {prefix} -> {port}")
    depth += len(re.findall(r"\{(?=\s*$)", bare)) - (1 if bare.strip() == "}" else 0)
    i += 1
if not found:
    sys.exit("neither app.t27.ai nor the sslip name has a block")
text = "\n".join(out)
if os.environ.get("AUTH") == "yes" and not re.search(r"(?m)^[^#\n]*\bauth\.t27\.ai\b", text):
    text = text.rstrip("\n") + "\n\n# The sign-in of t27.ai: only the doors of the session leave the host.\nauth.t27.ai {\n\t@auth path /api/auth/*\n\thandle @auth {\n\t\treverse_proxy 127.0.0.1:8090\n\t}\n\thandle {\n\t\trespond \"not found\" 404\n\t}\n}\n"
    print("auth.t27.ai: /api/auth/* -> 8090")
open(path, "w", encoding="utf-8").write(text)
