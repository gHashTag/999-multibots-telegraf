"""Lays a voice over a film: every slide lasts as long as its words, quiet music of our own goes under the voice.

The music is made here from a few sines (a fifth and an octave over a low tone), so it belongs to nobody else.
"""
import json
import subprocess

GAP, TAIL = 0.35, 0.45  # silence before the words of a slide and after them


def seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True, timeout=60, check=True)
    return float(json.loads(out.stdout)["format"]["duration"])


def plan(segments, voices, whole):
    """(start, length, new length) of every slide. A film of another shape is cut into equal parts."""
    if abs(sum(segments) - whole) > 0.6:
        segments = [whole / len(segments)] * len(segments)
    out, at = [], 0.0
    for have, voice in zip(segments, voices):
        out.append((at, have, max(have, GAP + voice + TAIL) if voice else have))
        at += have
    return out


def lay(video, lines, segments, out):
    """lines: a wav for every slide or None."""
    voices = [seconds(x) if x else 0.0 for x in lines]
    parts = plan(segments, voices, seconds(video))
    total = sum(p[2] for p in parts)
    inputs, graph, says, at = ["-i", video], [], [], 0.0
    n = len(parts)
    graph.append(f"[0:v]split={n}" + "".join(f"[s{i}]" for i in range(n)))
    k = 1
    for i, (start, have, new) in enumerate(parts):
        # The dust slows down with the words; the cut stays where the slide begins.
        graph.append(f"[s{i}]trim=start={start:.4f}:duration={have:.4f},setpts=(PTS-STARTPTS)*{new / have:.6f},fps=30[v{i}]")
        if lines[i]:
            inputs += ["-i", lines[i]]
            graph.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=mono,adelay={int((at + GAP) * 1000)}[a{k}]")
            says.append(f"[a{k}]")
            k += 1
        at += new
    graph.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[v]")
    graph.append("".join(says) + f"amix=inputs={len(says)}:normalize=0,apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-2:LRA=9,aresample=48000,asplit[say][key]")
    tone = "0.30*sin(2*PI*110*t)*(0.75+0.25*sin(2*PI*0.05*t))+0.20*sin(2*PI*164.81*t)*(0.6+0.4*sin(2*PI*0.07*t))+0.14*sin(2*PI*220*t)*(0.5+0.5*sin(2*PI*0.11*t))+0.07*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.09*t))"
    graph.append(f"aevalsrc='{tone}':s=48000:d={total:.3f},lowpass=f=900,volume=0.22,afade=t=in:d=1.5,afade=t=out:st={max(0, total - 2):.3f}:d=2[tone]")
    graph.append("[tone][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=500[under]")
    graph.append("[say][under]amix=inputs=2:normalize=0,alimiter=limit=0.9,aformat=channel_layouts=stereo[a]")
    run = ["nice", "-n", "10", "ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(graph), "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-f", "mp4", out]
    subprocess.run(run, check=True, timeout=1800, capture_output=True)
    return total
