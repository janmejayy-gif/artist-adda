#!/usr/bin/env python3
"""
Render the Artist Adda intro video.

Storyboard (12s @ 30fps, 1920x1080, silent):

  1  0.0 –  1.6s   near-empty warm-white screen, faint ambient breathing
  2  1.6 –  4.0s   the ARTIST ADDA wordmark rises and settles
  3  4.0 –  6.6s   an abstract waveform emerges from a hairline rule
  4  6.6 –  9.2s   "YOUR MUSIC. / YOUR VOICE. / YOUR NEXT OPPORTUNITY."
  5  9.2 – 12.0s   "WHERE INDEPENDENT VOICES MEET THEIR NEXT STAGE." then fade

Everything is drawn from scratch with Pillow: no stock footage, no third-party
imagery, no audio track. Output is a real H.264 MP4 (yuv420p, faststart) so it
plays inline in every browser.

Usage:
    python3 client/scripts/render-intro.py            # renders video + poster
    python3 client/scripts/render-intro.py --frames   # keeps the PNG frames

Requires: Pillow, and ffmpeg on PATH (brew install ffmpeg).
"""

import argparse
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
FPS = 30
DURATION = 12.0

BG = (248, 248, 246)
INK = (23, 23, 23)
MUTED = (107, 107, 107)
HAIRLINE = (214, 214, 210)

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "videos"
VIDEO_PATH = OUT_DIR / "artist-adda-intro.mp4"
POSTER_PATH = OUT_DIR / "artist-adda-intro-poster.jpg"

FONT_CANDIDATES = [
    # (path, index) — first that loads wins.
    ("/System/Library/Fonts/HelveticaNeue.ttc", 1),  # Bold
    ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 0),
    ("/Library/Fonts/Arial Bold.ttf", 0),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 0),
]


def load_font(size):
    for path, index in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size, index=index)
            except Exception:  # noqa: BLE001 - try the next candidate
                continue
    raise SystemExit(
        "No usable TrueType font found. Add one to FONT_CANDIDATES in render-intro.py."
    )


# Cached faces
F_TITLE = None
F_LINE = None
F_SMALL = None


def init_fonts():
    global F_TITLE, F_LINE, F_SMALL
    F_TITLE = load_font(184)
    F_LINE = load_font(104)
    F_SMALL = load_font(26)


def ease_out(t):
    """Expo-ish ease out: fast start, long settle. Matches the CSS --ease-out."""
    t = max(0.0, min(1.0, t))
    return 1 - pow(1 - t, 3.2)


def ease_in_out(t):
    t = max(0.0, min(1.0, t))
    return 0.5 - 0.5 * math.cos(math.pi * t)


def progress(time_s, start, end):
    if time_s <= start:
        return 0.0
    if time_s >= end:
        return 1.0
    return (time_s - start) / (end - start)


def text_width(draw, text, font, tracking=0.0):
    if not text:
        return 0
    width = sum(draw.textlength(ch, font=font) for ch in text)
    return width + tracking * (len(text) - 1)


def draw_tracked(draw, xy, text, font, fill, tracking=0.0):
    """Draw text with letter-spacing, the way the site's uppercase labels do."""
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking


def new_frame():
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    # Editorial margins: a thin frame rule inset from the edges.
    m = 64
    draw.line([(m, m), (W - m, m)], fill=HAIRLINE, width=2)
    draw.line([(m, H - m), (W - m, H - m)], fill=HAIRLINE, width=2)
    return img, draw


def ambient_grain(img, frame_index):
    """A barely-there vertical wash so the empty screen still breathes."""
    sway = (math.sin(frame_index / FPS * 0.9) + 1) / 2
    wash = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(wash)
    for y in range(0, H, 4):
        t = y / H
        shade = int(2 + 3 * t * sway)
        d.rectangle([0, y, W, y + 4], fill=(BG[0] - shade, BG[1] - shade, BG[2] - shade))
    return Image.blend(img, wash, 0.5)


def scene_empty(img, draw, t):
    # Corner label, then nothing. Negative space is the point.
    label = "ARTIST ADDA"
    draw_tracked(draw, (64 + 28, 64 + 26), label, F_SMALL, MUTED, tracking=7)
    return img


def scene_wordmark(img, draw, t):
    scene_empty(img, draw, t)
    p = ease_out(progress(t, 1.6, 3.5))
    if p <= 0:
        return img

    text = "ARTIST ADDA"
    size = int(184 - 30 * p)  # settles from large to final
    font = load_font(size)
    tracking = 14 * (1 - p) + 4
    width = text_width(draw, text, font, tracking)
    x = (W - width) / 2
    rise = (1 - p) * 46
    y = H / 2 - size * 0.62 + rise

    # Fade in by drawing onto a layer and compositing.
    layer = Image.new("RGB", (W, H), BG)
    ld = ImageDraw.Draw(layer)
    draw_tracked(ld, (x, y), text, font, INK, tracking)
    return Image.blend(img, layer, min(1.0, p * 1.15))


def scene_waveform(img, draw, t):
    scene_empty(img, draw, t)
    p = ease_in_out(progress(t, 4.0, 5.4))
    if p <= 0:
        return img

    # Wordmark stays, smaller and higher, as the visual anchor.
    font = load_font(64)
    text = "ARTIST ADDA"
    tracking = 10
    width = text_width(draw, text, font, tracking)
    draw_tracked(draw, ((W - width) / 2, 250), text, font, INK, tracking)

    # Hairline rule that the waveform grows out of.
    rule_y = H / 2 + 40
    rule_w = (W - 260) * p
    draw.line([((W - rule_w) / 2, rule_y), ((W + rule_w) / 2, rule_y)], fill=HAIRLINE, width=2)

    # Waveform: layered sines, amplitude animating in from the centre outwards.
    layers = [
        (1.00, 92, INK, 3),
        (0.72, 60, (70, 70, 70), 2),
        (0.46, 34, MUTED, 2),
    ]
    span = (W - 300) * p
    for idx, (alpha, amp, colour, width_px) in enumerate(layers):
        points = []
        steps = 220
        for i in range(steps + 1):
            fx = i / steps
            x = (W - span) / 2 + span * fx
            envelope = math.sin(math.pi * fx) ** 0.7
            phase = t * (2.1 + idx * 0.7) + idx * 1.4
            y = rule_y - math.sin(fx * math.pi * 7 + phase) * amp * envelope * alpha
            y += math.sin(fx * math.pi * 17 + phase * 1.7) * amp * 0.22 * envelope * alpha
            points.append((x, y))
        if len(points) > 1:
            draw.line(points, fill=colour, width=width_px, joint="curve")
    return img


def scene_statement(img, draw, t):
    scene_empty(img, draw, t)
    lines = ["YOUR MUSIC.", "YOUR VOICE.", "YOUR NEXT OPPORTUNITY."]
    base_y = H / 2 - 150
    for i, line in enumerate(lines):
        start = 6.6 + i * 0.34
        p = ease_out(progress(t, start, start + 0.85))
        if p <= 0:
            continue
        tracking = 2
        width = text_width(draw, line, F_LINE, tracking)
        x = (W - width) / 2
        y = base_y + i * 132 + (1 - p) * 26
        layer = Image.new("RGB", (W, H), BG)
        ld = ImageDraw.Draw(layer)
        draw_tracked(ld, (x, y), line, F_LINE, INK, tracking)
        img = Image.blend(img, layer, p)
        draw = ImageDraw.Draw(img)
    return img


def scene_closing(img, draw, t):
    scene_empty(img, draw, t)
    p = ease_out(progress(t, 9.3, 10.5))
    if p <= 0:
        return img

    font = load_font(58)
    lines = ["WHERE INDEPENDENT VOICES", "MEET THEIR NEXT STAGE."]
    start_y = H / 2 - 90
    for i, line in enumerate(lines):
        lp = ease_out(progress(t, 9.3 + i * 0.22, 10.3 + i * 0.22))
        if lp <= 0:
            continue
        tracking = 3
        width = text_width(draw, line, font, tracking)
        x = (W - width) / 2
        y = start_y + i * 84 + (1 - lp) * 20
        layer = Image.new("RGB", (W, H), BG)
        ld = ImageDraw.Draw(layer)
        draw_tracked(ld, (x, y), line, font, INK, tracking)
        img = Image.blend(img, layer, lp)
        draw = ImageDraw.Draw(img)

    # Wordmark signature under the statement.
    sp = ease_out(progress(t, 10.2, 11.0))
    if sp > 0:
        small = load_font(30)
        text = "ARTIST ADDA"
        tracking = 9
        width = text_width(draw, text, small, tracking)
        layer = Image.new("RGB", (W, H), BG)
        ld = ImageDraw.Draw(layer)
        draw_tracked(ld, ((W - width) / 2, H / 2 + 130), text, small, MUTED, tracking)
        img = Image.blend(img, layer, sp)
        draw = ImageDraw.Draw(img)

    # Fade to paper at the very end so it cuts into the landing page cleanly.
    fade = progress(t, 11.4, 12.0)
    if fade > 0:
        img = Image.blend(img, Image.new("RGB", (W, H), BG), fade)
    return img


def render_frame(t, frame_index):
    img, draw = new_frame()
    img = ambient_grain(img, frame_index)
    draw = ImageDraw.Draw(img)

    if t < 1.6:
        img = scene_empty(img, draw, t)
    elif t < 4.0:
        img = scene_wordmark(img, draw, t)
    elif t < 6.6:
        img = scene_waveform(img, draw, t)
    elif t < 9.2:
        img = scene_statement(img, draw, t)
    else:
        img = scene_closing(img, draw, t)
    return img


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--frames", action="store_true", help="keep the PNG frames")
    args = parser.parse_args()

    ffmpeg = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
    if not os.path.exists(ffmpeg):
        raise SystemExit("ffmpeg not found. Install it with: brew install ffmpeg")

    init_fonts()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    frames_dir = Path(tempfile.mkdtemp(prefix="adda-intro-"))
    total = int(FPS * DURATION)
    print(f"[intro] rendering {total} frames at {W}x{H} …")

    poster_taken = False
    for i in range(total):
        t = i / FPS
        frame = render_frame(t, i)
        frame.save(frames_dir / f"f{i:04d}.png")
        if not poster_taken and t >= 5.2:
            frame.save(POSTER_PATH, quality=88, optimize=True)
            poster_taken = True
        if i % 60 == 0:
            print(f"[intro]   {i}/{total}")

    print("[intro] encoding H.264 MP4 …")
    subprocess.run(
        [
            ffmpeg, "-y", "-loglevel", "error",
            "-framerate", str(FPS),
            "-i", str(frames_dir / "f%04d.png"),
            "-c:v", "libx264",
            "-profile:v", "high",
            "-crf", "20",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "-an",
            str(VIDEO_PATH),
        ],
        check=True,
    )

    if not args.frames:
        shutil.rmtree(frames_dir, ignore_errors=True)
    else:
        print(f"[intro] frames kept in {frames_dir}")

    size_kb = VIDEO_PATH.stat().st_size / 1024
    print(f"[intro] wrote {VIDEO_PATH} ({size_kb:.0f} kB)")
    print(f"[intro] wrote {POSTER_PATH}")


if __name__ == "__main__":
    sys.exit(main())
