"""Lays a voice over a film: every slide lasts as long as its words, quiet music of our own goes under the voice.

The music is made here from a few sines (a fifth and an octave over a low tone), so it belongs to nobody else.
"""
import json
import math
import os
import subprocess
import tempfile

GAP, TAIL = 0.35, 0.45  # silence before the words of a slide and after them
FPS, BREATH = 30, 24  # frames in a second; the longest way of the dust there or back while the words go on


def seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True, timeout=60, check=True)
    return float(json.loads(out.stdout)["format"]["duration"])


def plan(segments, voices, whole, ends=None):
    """(first frame, frames, frames to add, frames of the flight) of every slide. A film of another shape is cut into equal parts."""
    if abs(sum(segments) - whole) > 0.6:
        segments = [whole / len(segments)] * len(segments)
    out, at = [], 0.0
    for have, voice, end in zip(segments, voices, ends or [0.0] * len(segments)):
        first, last = round(at * FPS), round((at + have) * FPS)
        n = last - first
        more = max(0, math.ceil((GAP + voice + TAIL) * FPS) - n) if voice else 0
        out.append((first, n, more, min(round(end * FPS), max(0, n - 2))))
        at += have
    return out


def breath(more, still):
    """(frames of one way, times there and back): the added time ends on the very frame where it began."""
    times = math.ceil(more / (2 * BREATH))
    way = min(still, math.ceil(more / (2 * times)))
    return way, math.ceil(more / (2 * way))


def slide(video, first, n, more, flight, out):
    """One slide at its own speed. The time for the words is added while the dust stands, never in the flight:
    a stretched flight shows every frame twice or three times, and that is what looks like jerks."""
    cut = f"[0:v]fps={FPS},trim=start_frame={first}:end_frame={first + n},setpts=PTS-STARTPTS"
    if more:
        still = n - flight
        way, times = breath(more, still)
        part = "trim=start_frame={}:end_frame={},setpts=PTS-STARTPTS"
        graph = [f"{cut},split=4[a][b][c][d]", f"[a]{part.format(0, still)}[head]", f"[b]{part.format(still - way, still)},reverse[back]", f"[c]{part.format(still - way, still)}[forth]",
                 f"[back][forth]concat=n=2:v=1:a=0,loop=loop={times - 1}:size={2 * way}:start=0,setpts=N/{FPS}/TB[wait]"]
        if flight:
            graph += [f"[d]{part.format(still, n)}[fly]", "[head][wait][fly]concat=n=3:v=1:a=0[v]"]
        else:
            graph += ["[d]nullsink", "[head][wait]concat=n=2:v=1:a=0[v]"]
        n += 2 * way * times
    else:
        graph = [f"{cut}[v]"]
    run = ["nice", "-n", "10", "ffmpeg", "-y", "-loglevel", "error", "-i", video, "-filter_complex", ";".join(graph), "-map", "[v]", "-frames:v", str(n), "-r", str(FPS),
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-video_track_timescale", "15360", "-f", "mp4", out]
    subprocess.run(run, check=True, timeout=1800, capture_output=True)
    return n / FPS


def lay(video, lines, segments, out, ends=None):
    """lines: a wav for every slide or None. ends: seconds of the flight into the next slide, at the end of each."""
    voices = [seconds(x) if x else 0.0 for x in lines]
    with tempfile.TemporaryDirectory(dir=os.path.dirname(os.path.abspath(out))) as d:
        # One slide after another: the server never holds more than a few seconds of frames.
        long = [slide(video, *part, f"{d}/{i}.mp4") for i, part in enumerate(plan(segments, voices, seconds(video), ends))]
        with open(f"{d}/list", "w", encoding="ascii") as f:
            f.writelines(f"file '{i}.mp4'\n" for i in range(len(long)))
        return mix(f"{d}/list", lines, long, out)


def mix(slides, lines, long, out):
    total = sum(long)
    inputs, graph, says, at, k = ["-f", "concat", "-safe", "0", "-i", slides], [], [], 0.0, 1
    for new, line in zip(long, lines):
        if line:
            inputs += ["-i", line]
            graph.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=mono,adelay={int((at + GAP) * 1000)}[a{k}]")
            says.append(f"[a{k}]")
            k += 1
        at += new
    graph.append("".join(says) + f"amix=inputs={len(says)}:normalize=0,apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-2:LRA=9,aresample=48000,asplit[say][key]")
    tone = "0.30*sin(2*PI*110*t)*(0.75+0.25*sin(2*PI*0.05*t))+0.20*sin(2*PI*164.81*t)*(0.6+0.4*sin(2*PI*0.07*t))+0.14*sin(2*PI*220*t)*(0.5+0.5*sin(2*PI*0.11*t))+0.07*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.09*t))"
    graph.append(f"aevalsrc='{tone}':s=48000:d={total:.3f},lowpass=f=900,volume=0.22,afade=t=in:d=1.5,afade=t=out:st={max(0, total - 2):.3f}:d=2[tone]")
    graph.append("[tone][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=500[under]")
    graph.append("[say][under]amix=inputs=2:normalize=0,alimiter=limit=0.9,aformat=channel_layouts=stereo[a]")
    run = ["nice", "-n", "10", "ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(graph), "-map", "0:v", "-map", "[a]", "-t", f"{total:.3f}",
           "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-f", "mp4", out]
    subprocess.run(run, check=True, timeout=1800, capture_output=True)
    return total
