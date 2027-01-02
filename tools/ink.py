"""Lifts the real ink out of each tattoo photograph, leaving the skin behind.

    pip install pillow numpy opencv-python-headless
    python3 tools/ink.py              every tattoo in content/pieces.json
    python3 tools/ink.py hug moon     just these

The page draws with this, so the line has the width, the pressure and the gaps of the real one.
The trace (content/traces.json) only says where the needle went and in what order.
Writes public/img/ink-*.webp, and where each one sits on its photograph to content/ink.json.
"""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

cv2.setNumThreads(1)
root = Path(__file__).resolve().parent.parent
FINE = {'hands': .62}          # where the photograph is soft, and the line looks heavier than it is
WIDE = {'champagne': 2600, 'pook': 2481, 'loveyou': 2400}   # how many pixels across the whole photograph; the first screen shows its line enlarged


def points(d, n=14):
    """A traced stroke, as a run of points."""
    t = re.findall(r'[A-Za-z]|-?\d*\.?\d+', d)
    out, at, i, cmd = [], (0, 0), 0, 'M'
    while i < len(t):
        if t[i].isalpha():
            cmd = t[i]
            i += 1
        rel = (at if cmd.islower() else (0, 0))
        take = {'m': 2, 'l': 2, 'c': 6, 'q': 4}[cmd.lower()]
        v = [float(x) for x in t[i:i + take]]
        i += take
        p = [(v[k] + rel[0], v[k + 1] + rel[1]) for k in range(0, take, 2)]
        if take == 2:
            out.append(p[0])
        else:
            q = [at] + p
            for u in np.linspace(0, 1, n)[1:]:
                r = q
                while len(r) > 1:
                    r = [((1 - u) * a[0] + u * b[0], (1 - u) * a[1] + u * b[1]) for a, b in zip(r, r[1:])]
                out.append(r[0])
        at = p[-1]
        if cmd in 'Mm':
            cmd = 'l' if cmd == 'm' else 'L'
    return out


def lift(job):
    piece, trace = job
    im = Image.open(root / 'research/photos' / piece['photo']).convert('RGB')
    x, y, w, h = piece['crop']
    im = im.crop((round(x * im.width), round(y * im.height), round((x + w) * im.width), round((y + h) * im.height)))
    across = WIDE.get(piece['id'], 1800)
    size = (across, round(across * trace['h'] / 1000))
    a = np.asarray(im.resize(size, Image.LANCZOS)).astype(np.float32)
    k = across / 1000
    line = trace['line'] * k

    near = np.zeros(size[::-1], np.uint8)
    core = near.copy()
    for d in trace['strokes']:
        p = np.round(np.array(points(d)) * k * 16).astype(np.int32)
        cv2.polylines(near, [p], False, 255, max(3, round(line * 2.6)), cv2.LINE_AA, 4)
        cv2.polylines(core, [p], False, 255, max(1, round(line * .5)), cv2.LINE_AA, 4)
    near = cv2.GaussianBlur(near, (0, 0), line * .3).astype(np.float32) / 255

    # ink is whatever is darker than the skin on either side of it
    lum = a @ np.array([.25, .5, .25], np.float32)
    lum = cv2.GaussianBlur(lum, (0, 0), max(across / im.width * .5, line * .13))
    reach = int(line * 3.4) | 1
    skin = cv2.morphologyEx(lum, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (reach, reach)))
    skin = cv2.GaussianBlur(skin, (0, 0), line * 1.2)
    dark = np.clip(skin - lum, 0, None) / np.clip(skin, 30, None)
    # some lines are fainter than others: judge each against the ink around it
    on = (core > 90).astype(np.float32)
    wide = line * 5
    local = cv2.GaussianBlur(dark * on, (0, 0), wide) / np.clip(cv2.GaussianBlur(on, (0, 0), wide), 1e-4, None)
    whole = float(np.median(dark[core > 90]))
    ink = dark / np.clip(local * .55 + whole * .45, .02, None)
    alpha = np.clip((ink - .5) / .5, 0, 1)
    alpha = alpha * alpha * (3 - 2 * alpha) * near
    # a hairline keeps a faint stroke whole, but only where the photograph shows some ink as well
    hair = np.zeros(size[::-1], np.uint8)
    for d in trace['strokes']:
        cv2.polylines(hair, [np.round(np.array(points(d)) * k * 16).astype(np.int32)], False, 255, max(2, round(line * .5)), cv2.LINE_AA, 4)
    seen = cv2.GaussianBlur(np.clip(ink, 0, 1), (0, 0), line * .3)
    sure = cv2.GaussianBlur((np.clip((seen - .36) / .1, 0, 1) * (hair > 90)).astype(np.float32), (0, 0), line * .9) / np.clip(cv2.GaussianBlur((hair > 90).astype(np.float32), (0, 0), line * .9), 1e-4, None)
    alpha = np.maximum(alpha, hair.astype(np.float32) / 255 * .96 * np.clip((sure - .35) / .2, 0, 1))
    # skin makes the edge of a line look frayed: smooth it, and bring it back to the width the eye sees
    alpha = np.clip((cv2.GaussianBlur(alpha, (0, 0), line * .24) - FINE.get(piece['id'], .4)) / .3, 0, 1)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1)
    # pores and hairs are smaller than anything a needle draws
    n, label, stats, _ = cv2.connectedComponentsWithStats((alpha > .3).astype(np.uint8), connectivity=8)
    touched = np.bincount(label.ravel(), (core.ravel() > 90), n) / np.maximum(1, stats[:, cv2.CC_STAT_AREA])
    small = ((stats[:, cv2.CC_STAT_AREA] < line * line * .7) & (touched < .6)) | (touched < .16)
    small[0] = False
    lone = cv2.dilate((small[label]).astype(np.uint8), np.ones((5, 5)))
    alpha *= 1 - lone
    halo = cv2.dilate((alpha > .3).astype(np.uint8), np.ones((7, 7)))
    alpha *= halo

    ys, xs = np.nonzero(alpha > .2)
    pad = round(line * 2)
    x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(size[0], xs.max() + pad), min(size[1], ys.max() + pad)
    alpha = alpha[y0:y1, x0:x1]

    made = np.zeros((*alpha.shape, 4), np.uint8)
    made[..., :3] = (21, 17, 15)
    made[..., 3] = (alpha * 255).astype(np.uint8)
    out = root / 'public/img' / f"ink-{piece['id']}.webp"
    Image.fromarray(made).save(out, quality=30, alpha_quality=72, method=5)
    long = [round(float(np.hypot(*np.diff(np.array(points(d)), axis=0).T).sum()), 1) for d in trace['strokes']]
    return piece['id'], {'box': [round(float(v) / k, 2) for v in (x0, y0, x1 - x0, y1 - y0)], 'long': long}, f'{x1 - x0}x{y1 - y0} {out.stat().st_size // 1024}KB'


if __name__ == '__main__':
    traces = json.loads((root / 'content/traces.json').read_text())
    pieces = json.loads((root / 'content/pieces.json').read_text())
    want = sys.argv[1:] or list(traces)
    jobs = [(p, traces[p['id']]) for p in pieces if p['id'] in want and p['id'] in traces]
    place = root / 'content/ink.json'
    boxes = json.loads(place.read_text()) if place.exists() else {}
    with ProcessPoolExecutor(4) as pool:
        for name, box, note in pool.map(lift, jobs):
            boxes[name] = box
            print(name, note)
    place.write_text('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in boxes.items()) + '\n}\n')
