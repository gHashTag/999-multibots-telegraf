#!/usr/bin/env python3
"""The door of the t27.ai agent. Law: specs/chat/home-agent.t27 -> gate.json (scripts/home-from-spec.mjs).

A reader's page sends a job ({task, lang, topic, n, facts, deck, model}); the door builds the prompt itself, walks the rungs
of the T27 ladder in their order and answers {ok, text, model, rung}. It keeps no text: the log holds the rung, the model,
the status and the time. Loopback only; Caddy hands it /api/agent/*. Python's own library, nothing to install.
"""
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.environ.get("GATE_LAW", os.path.join(HERE, "gate.json")), encoding="utf-8") as f:
    LAW = json.load(f)
LIM = LAW["limits"]
lock = threading.Lock()
seats = threading.BoundedSemaphore(LIM["IN_FLIGHT"])
rest = {r["id"]: {"fails": 0, "until": 0.0} for r in LAW["rungs"]}
hits, day = {}, {"start": time.time(), "count": 0}


def key_of(rung):
    return os.environ.get(rung["key"], "").strip() if rung["key"] else ""


def awake(rung):
    return (not rung["key"] or bool(key_of(rung))) and rest[rung["id"]]["until"] <= time.time()


def allowed(ip):
    """PER_IP_HOUR for one reader, PER_DAY for all of them."""
    now = time.time()
    with lock:
        if now - day["start"] > 86400:
            day.update(start=now, count=0)
        if len(hits) > 5000:
            for k in [k for k, v in hits.items() if now - v[0] > 3600]:
                del hits[k]
        start, count = hits.get(ip, (now, 0))
        if now - start > 3600:
            start, count = now, 0
        if count >= LIM["PER_IP_HOUR"] or day["count"] >= LIM["PER_DAY"]:
            return False
        hits[ip] = (start, count + 1)
        day["count"] += 1
        return True


def tell_of(job):
    fill = {
        "topic": str(job.get("topic") or "")[: LIM["TOPIC_MAX"]],
        "n": str(max(1, min(12, int(job.get("n") or 1)))),
        "language": LAW["languages"].get(job.get("lang"), LAW["languages"]["en"]),
        "facts": str(job.get("facts") or "")[: LIM["FACTS_MAX"]] or LAW["noFacts"],
        "deck": str(job.get("deck") or "")[: LIM["DECK_MAX"]],
    }
    return re.sub(r"\{(topic|n|language|facts|deck)\}", lambda m: fill[m.group(1)], LAW["tell"][job["task"]])


def call(rung, model, prompt, seconds):
    body = {"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": LIM["TOKENS_MAX"], "temperature": 0.6, "stream": False}
    if rung["id"] in ("zai", "ladder"):  # both reach GLM, which would spend the answer on thinking
        body["thinking"] = {"type": "disabled"}
    head = {"Content-Type": "application/json", "User-Agent": "t27-agent-gate/1"}
    if rung["key"]:
        head["Authorization"] = "Bearer " + key_of(rung)
    began, status, text = time.time(), 0, ""
    try:
        with urllib.request.urlopen(urllib.request.Request(os.environ.get("GATE_URL_" + rung["id"].upper(), rung["url"]), json.dumps(body).encode(), head), timeout=seconds) as r:
            status = r.status
            said = json.loads(r.read(400000))["choices"][0]["message"].get("content")
            text = re.sub(r"^[\s\S]*</think>", "", said if isinstance(said, str) else "").strip()
    except urllib.error.HTTPError as e:
        status = e.code
    except Exception:  # a timeout, a broken answer: the next rung is asked
        status = status or 0
    with lock:
        s = rest[rung["id"]]
        s["fails"] = 0 if text else s["fails"] + 1
        if s["fails"] >= LIM["BREAKER_FAILS"]:
            s.update(fails=0, until=time.time() + LIM["BREAKER_MS"] / 1000)
    print(json.dumps({"rung": rung["id"], "model": model, "status": status, "ok": bool(text), "ms": int((time.time() - began) * 1000)}), flush=True)
    return text


def flow(rung, model, prompt, seconds):
    """The same call, piece by piece. Yields text; the thinking of a model is not text."""
    body = {"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": LIM["TOKENS_MAX"], "temperature": 0.6, "stream": True}
    if rung["id"] in ("zai", "ladder"):
        body["thinking"] = {"type": "disabled"}
    head = {"Content-Type": "application/json", "User-Agent": "t27-agent-gate/1", "Accept": "text/event-stream"}
    if rung["key"]:
        head["Authorization"] = "Bearer " + key_of(rung)
    end, held, open_ = time.time() + seconds, "", True
    with urllib.request.urlopen(urllib.request.Request(os.environ.get("GATE_URL_" + rung["id"].upper(), rung["url"]), json.dumps(body).encode(), head), timeout=min(seconds, 30)) as r:
        if "event-stream" not in r.headers.get("Content-Type", ""):  # a rung that does not stream gives its whole answer
            said = json.loads(r.read(400000))["choices"][0]["message"].get("content")
            yield re.sub(r"^[\s\S]*</think>", "", said if isinstance(said, str) else "").strip()
            return
        for raw in r:
            if time.time() > end:
                return
            line = raw.decode("utf-8", "replace").strip()
            if not line.startswith("data:") or line == "data: [DONE]":
                continue
            try:
                piece = json.loads(line[5:])["choices"][0].get("delta", {}).get("content")
            except (ValueError, KeyError, IndexError, AttributeError):
                continue
            if not isinstance(piece, str) or not piece:
                continue
            if not open_:
                yield piece
                continue
            # The first words decide whether a <think> block comes before the answer.
            held += piece
            if "</think>" in held:
                held = held.split("</think>", 1)[1].lstrip()
            elif held.lstrip().startswith("<think>") or "<think>".startswith(held.lstrip()):
                continue
            if held:
                open_ = False
                yield held
        if open_ and held and "<think>" not in held:
            yield held


def mark(rung, good):
    with lock:
        s = rest[rung["id"]]
        s["fails"] = 0 if good else s["fails"] + 1
        if s["fails"] >= LIM["BREAKER_FAILS"]:
            s.update(fails=0, until=time.time() + LIM["BREAKER_MS"] / 1000)


def route(asked):
    """The model that was chosen, then every model from the top of the ladder."""
    rungs = {r["id"]: r for r in LAW["rungs"]}
    real = [m for m in LAW["models"] if m["id"] != "auto"]
    first = [m for m in real if m["id"] == asked]
    return [(rungs[m["rung"]], m) for m in first + [m for m in real if m not in first]]


def run(job, prompt=None):
    prompt, end = prompt or tell_of(job), time.time() + LIM["TOTAL_MS"] / 1000
    for rung, model in route(job.get("model")):
        left = end - time.time()
        if left < 5:
            break
        if not awake(rung):
            continue
        text = call(rung, model["id"], prompt, min(left, LIM["RUNG_MS"] / 1000))
        if text:
            return {"ok": True, "text": text, "model": model["name"], "rung": rung["id"]}
    return None


class Door(BaseHTTPRequestHandler):
    server_version, sys_version, protocol_version = "t27-agent-gate", "", "HTTP/1.1"
    timeout = 30

    def log_message(self, *_):
        pass  # no addresses in the log

    def origin(self):
        o = self.headers.get("Origin", "")
        return o if o in LAW["origins"] else ""

    def say(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "Origin")
        if self.origin():
            self.send_header("Access-Control-Allow-Origin", self.origin())
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "content-type")
            self.send_header("Access-Control-Max-Age", "86400")
        if status >= 400:
            self.send_header("Connection", "close")
            self.close_connection = True
        self.end_headers()
        self.wfile.write(data)

    def pour(self, job):
        """The answer as it is written: one JSON a line, {"t": piece} and at the end {"ok", "model", "rung"}. Another rung is
        asked only while nothing has been said; a reader who hangs up ends the call to the model too."""
        self.send_response(200)
        for k, v in (("Content-Type", "application/x-ndjson; charset=utf-8"), ("Cache-Control", "no-store"), ("X-Accel-Buffering", "no"), ("Transfer-Encoding", "chunked"), ("Vary", "Origin"), ("Access-Control-Allow-Origin", self.origin())):
            self.send_header(k, v)
        self.end_headers()

        def line(body):
            data = json.dumps(body, ensure_ascii=False).encode() + b"\n"
            self.wfile.write(b"%x\r\n%s\r\n" % (len(data), data))
            self.wfile.flush()

        prompt, end, last = tell_of(job), time.time() + LIM["TOTAL_MS"] / 1000, {"ok": False, "reason": "no_model"}
        for rung, model in route(job.get("model")):
            left = end - time.time()
            if left < 5:
                break
            if not awake(rung):
                continue
            began, said, why = time.time(), 0, ""
            try:
                for piece in flow(rung, model["id"], prompt, left):
                    if piece:
                        said += len(piece)
                        line({"t": piece})
            except (BrokenPipeError, ConnectionResetError):
                print(json.dumps({"rung": rung["id"], "model": model["id"], "stopped": True, "ms": int((time.time() - began) * 1000)}), flush=True)
                self.close_connection = True
                return
            except Exception as e:  # the next rung, or a cut answer
                why = type(e).__name__
            mark(rung, bool(said))
            print(json.dumps({"rung": rung["id"], "model": model["id"], "stream": True, "ok": bool(said), "why": why, "ms": int((time.time() - began) * 1000)}), flush=True)
            if said:
                last = {"ok": not why, "model": model["name"], "rung": rung["id"], **({"reason": "cut"} if why else {})}
                break
        line(last)
        self.wfile.write(b"0\r\n\r\n")

    def do_OPTIONS(self):
        self.say(200 if self.origin() else 403, {"ok": bool(self.origin())})

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/health", LAW["path"] + "/health"):
            return self.say(200, {"ok": True})
        if path == LAW["path"] + "/models":
            by = {r["id"]: r for r in LAW["rungs"]}
            return self.say(200, {"ok": True, "models": [{**m, "up": any(awake(r) for r in LAW["rungs"]) if m["id"] == "auto" else awake(by[m["rung"]])} for m in LAW["models"]]})
        return self.say(404, {"ok": False, "reason": "not_found"})

    def think(self):
        """For the services of this server (crew-gate.py): a prompt as it is. Caddy hands out /models and /run only."""
        try:
            job = json.loads(self.rfile.read(min(200000, int(self.headers.get("Content-Length", "0")))))
            prompt = str(job["prompt"]).strip()
        except Exception:
            prompt = ""
        if not prompt or self.headers.get("X-Forwarded-For"):
            return self.say(400, {"ok": False, "reason": "bad_request"})
        done = run({"model": str(job.get("model") or "auto")}, prompt)
        return self.say(200, done) if done else self.say(503, {"ok": False, "reason": "no_model"})

    def do_POST(self):
        if self.path == "/think":
            return self.think()
        if self.path.split("?")[0] != LAW["path"] + "/run":
            return self.say(404, {"ok": False, "reason": "not_found"})
        if not self.origin():
            return self.say(403, {"ok": False, "reason": "origin"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= LIM["BODY_MAX"]:
                return self.say(413, {"ok": False, "reason": "too_long"})
            job = json.loads(self.rfile.read(size))
            if job["task"] not in LAW["tell"] or not str(job.get("topic") or "").strip():
                raise ValueError
            tell_of(job)
        except Exception:
            return self.say(400, {"ok": False, "reason": "bad_request"})
        # Caddy writes the address of the reader last; what the reader wrote before it is not believed
        if not allowed(self.headers.get("X-Forwarded-For", self.client_address[0]).split(",")[-1].strip()):
            return self.say(429, {"ok": False, "reason": "limit"})
        if not seats.acquire(timeout=8):
            return self.say(503, {"ok": False, "reason": "busy"})
        try:
            if job.get("stream") is True:
                return self.pour(job)
            done = run(job)
        finally:
            seats.release()
        return self.say(200, done) if done else self.say(503, {"ok": False, "reason": "no_model"})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", LAW["port"]))
    ThreadingHTTPServer.daemon_threads = True
    print(f"t27-agent-gate on 127.0.0.1:{port}", file=sys.stderr, flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Door).serve_forever()
