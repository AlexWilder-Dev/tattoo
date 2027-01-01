"""Traces a tattoo in a photograph back to the single line it was drawn with.

    pip install pillow numpy scipy opencv-python-headless scikit-image
    python3 tools/trace.py            every piece in content/pieces.json
    python3 tools/trace.py champagne  just one (add --proof DIR for an overlay to check by eye)

The dark lines are lifted off the skin, thinned to their centre and joined into strokes in
writing order. Coordinates are in the crop's own space, 1000 units wide, so the strokes lie
exactly over the photograph. Writes content/traces.json.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as nd
from skimage.morphology import skeletonize

root = Path(__file__).resolve().parent.parent
N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def load(p):
    im = ImageOps.exif_transpose(Image.open(root / 'research/photos' / p['photo'])).convert('RGB')
    x, y, w, h = p['crop']
    W, H = im.size
    return im.crop((round(x * W), round(y * H), round((x + w) * W), round((y + h) * H)))


LW = 12  # every tattoo is scaled until its line is this many pixels thick


def lines(im, t, crop):
    """The tattoo as a mask: thin, and darker than the skin right beside it.

    roi and not are outlines drawn round the tattoo by eye, as fractions of the whole photograph.
    line is how thick the line is in the original photograph, in pixels.
    """
    k = LW / t['line']
    on_crop = lambda poly: np.array([((x - crop[0]) / crop[2] * im.width, (y - crop[1]) / crop[3] * im.height) for x, y in poly])
    roi = on_crop(t['roi'])
    pad = LW * 4 / k
    x0, y0 = np.maximum(0, np.floor(roi.min(0) - pad)).astype(int)
    x1, y1 = np.minimum((im.width, im.height), np.ceil(roi.max(0) + pad)).astype(int)
    a = cv2.resize(np.asarray(im)[y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC).astype(np.float32)
    g = cv2.GaussianBlur(a[..., 1] * .55 + a[..., 0] * .45, (0, 0), LW * t.get('blur', .2))
    disc = lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(d) | 1,) * 2)
    hat = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, disc(LW * t.get('reach', 3))) / (cv2.GaussianBlur(g, (0, 0), LW * 6) + 1)
    # the edge of a line is where it is half as dark as its middle, however dark that is
    peak = cv2.GaussianBlur(cv2.dilate(hat, disc(LW * 1.5)), (0, 0), LW * .4)
    weak = hat > np.maximum(t.get('lo', .07), peak * t.get('half', .5))
    inside = np.zeros(weak.shape, np.uint8)
    place = lambda pts: [np.int32((pts - (x0, y0)) * k)]
    cv2.fillPoly(inside, place(roi), 1)
    for poly in t.get('not', []):
        cv2.fillPoly(inside, place(on_crop(poly)), 0)
    weak &= inside > 0
    lab, n = nd.label(weak, np.ones((3, 3)))
    keep = np.zeros(n + 1, bool)
    keep[np.unique(lab[(hat > t.get('hi', .16)) & weak])] = True
    keep &= np.bincount(lab.ravel(), minlength=n + 1) > LW * LW * t.get('min', .6)
    keep[0] = False
    m = keep[lab].astype(np.uint8)
    holes, _ = nd.label(m == 0)
    m[(np.bincount(holes.ravel()) < LW * LW * .12)[holes] & (m == 0)] = 1
    return m, (x0, y0), k


def strokes(m, lw, spur):
    sk = skeletonize(m > 0)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    pts = {(y, x) for y, x in zip(*np.where(sk))}
    nb = {}
    for (y, x) in pts:
        q = [(y + a, x + b) for a, b in N8 if (y + a, x + b) in pts]
        # a diagonal step is redundant when a straight one reaches the same place
        nb[(y, x)] = [r for r in q if not (abs(r[0] - y) + abs(r[1] - x) == 2 and ((y, r[1]) in pts or (r[0], x) in pts))]
    nodes = {p for p in pts if len(nb[p]) != 2}
    edges, seen = [], set()
    for s in nodes:
        for q in nb[s]:
            if (s, q) in seen: continue
            path, prev, cur = [s, q], s, q
            while cur not in nodes:
                nxt = [r for r in nb[cur] if r != prev]
                if not nxt: break
                prev, cur = cur, nxt[0]
                path.append(cur)
            seen.add((s, q)); seen.add((path[-1], path[-2]))
            edges.append(path)
    used = {p for e in edges for p in e}
    for s in pts - used:                                   # closed loops with no junction
        if s in used or len(nb[s]) != 2: continue
        path, prev, cur = [s], None, s
        while True:
            nxt = [r for r in nb[cur] if r != prev and (r not in used or r == s)]
            if not nxt: break
            prev, cur = cur, nxt[0]
            path.append(cur); used.add(cur)
            if cur == s: break
        edges.append(path)
    # short whiskers off a junction are noise from the skin
    deg = {}
    for e in edges:
        for p in (e[0], e[-1]): deg[p] = deg.get(p, 0) + 1
    edges = [e for e in edges if not (len(e) < spur and (deg[e[0]] == 1) != (deg[e[-1]] == 1))]
    # at each junction carry on in the straightest direction, as a hand would
    def heading(e, end):
        k = min(len(e) - 1, max(4, int(lw * 1.6)))
        a, b = (e[k], e[0]) if end == 0 else (e[-1 - k], e[-1])
        v = np.subtract(b, a).astype(float)
        return v / (np.hypot(*v) + 1e-9)
    at = {}
    for i, e in enumerate(edges):
        at.setdefault(e[0], []).append((i, 0)); at.setdefault(e[-1], []).append((i, 1))
    link = {}
    for p, ends in at.items():
        pairs = sorted((float(np.dot(heading(edges[a[0]], a[1]), heading(edges[b[0]], b[1]))), a, b)
                       for ai, a in enumerate(ends) for b in ends[ai + 1:] if a[0] != b[0])
        for c, a, b in pairs:
            if c < -.25 and a not in link and b not in link: link[a] = b; link[b] = a
    out, done = [], set()
    def walk(i, end):
        path = []
        while i not in done:
            done.add(i)
            e = edges[i] if end == 0 else edges[i][::-1]
            path += e if not path else e[1:]
            nxt = link.get((i, 1 - end))
            if not nxt: break
            i, end = nxt
        return path
    for i in range(len(edges)):
        for end in (0, 1):
            if (i, end) not in link and i not in done: out.append(walk(i, end))
    for i in range(len(edges)):
        if i not in done: out.append(walk(i, 0))
    # full stops and dots thin away to nothing, so put them back
    lab, n = nd.label(m, np.ones((3, 3)))
    have = {lab[p] for s in out for p in s}
    lost = [j for j in range(1, n + 1) if j not in have]
    out += [[(cy, cx), (cy, cx + 1)] for cy, cx in nd.center_of_mass(m, lab, lost)] if lost else []
    return out, float(np.median(dist[sk])) * 2 if sk.any() else lw


def tidy(path, lw):
    p = np.array(path, float)[:, ::-1]
    if len(p) < 4: return p
    closed = np.hypot(*(p[0] - p[-1])) < 2 and len(p) > lw * 2
    s = lw * .42
    q = nd.gaussian_filter1d(p, s, axis=0, mode='wrap' if closed else 'nearest')
    if not closed:
        w = np.exp(-np.minimum(np.arange(len(p)), np.arange(len(p))[::-1]) / s)[:, None]
        q = q * (1 - w) + p * w
    eps = lw * .055
    r = cv2.approxPolyDP(q.astype(np.float32).reshape(-1, 1, 2), eps, False).reshape(-1, 2)
    return r


def order(paths, how, turn, rows=1):
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    length = lambda p: np.hypot(*np.diff(p, axis=0).T).sum()
    if how == 'write':
        along = lambda p: p[:, 0] * c + p[:, 1] * s
        paths = [p if along(p)[0] <= along(p)[-1] else p[::-1] for p in paths]
        down = lambda p: (p[:, 1] * c - p[:, 0] * s).mean()
        ys = [down(p) for p in paths]
        edges = np.linspace(min(ys), max(ys), rows + 1)[1:-1] if rows > 1 else []
        return sorted(paths, key=lambda p: (np.searchsorted(edges, down(p)), along(p).min() + (along(p).max() - along(p).min()) * .15))
    left = sorted(paths, key=length, reverse=True)
    start = min(left[: max(1, len(left) // 3)], key=lambda p: p[:, 1].min())
    left = [p for p in left if p is not start]
    out = [start if start[0][1] < start[-1][1] else start[::-1]]
    while left:                                            # the pen goes to whatever is nearest
        e = out[-1][-1]
        best = min(((np.hypot(*(p[k] - e)) - min(length(p), 120) * .25, i, k) for i, p in enumerate(left) for k in (0, -1)))
        p = left.pop(best[1]); out.append(p if best[2] == 0 else p[::-1])
    return out


def svg(p, f):
    p = p * f
    n = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    if len(p) == 2: return f'M{n(p[0][0])} {n(p[0][1])}L{n(p[1][0])} {n(p[1][1])}'
    d = f'M{n(p[0][0])} {n(p[0][1])}'
    g = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    for i in range(1, len(g) - 2):                         # smooth curve through every point
        a, b = g[i], g[i + 1]
        seg = np.hypot(*(b - a))
        def ctl(o, q, r, sign):
            t = (r - o); L = np.hypot(*t) + 1e-9
            return q + sign * t / L * seg / 3
        c1, c2 = ctl(g[i - 1], a, b, 1), ctl(a, b, g[i + 2], -1)
        d += f'C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(b[0])} {n(b[1])}'
    return d


def trace(p, proof=None):
    t = p['trace']
    im = load(p)
    if 'hand' in t:                                        # followed by eye over an enlarged photograph, in photo pixels
        whole = im.width / p['crop'][2]
        f = 1000 / im.width
        off = np.array([p['crop'][0] * whole, p['crop'][1] * im.height / p['crop'][3]])
        out = {'w': 1000, 'h': round(1000 * im.height / im.width), 'line': round(t['line'] * f, 2), 'strokes': [svg(np.array(s, float) - off, f) for s in t['hand']]}
        return finish(p, im, out, proof)
    m, origin, k = lines(im, t, p['crop'])
    raw, width = strokes(m, LW, t.get('spur', LW * 1.2))
    L = lambda s: np.hypot(*np.diff(np.array(s, float), axis=0).T).sum() if len(s) > 1 else 0
    raw = [s for s in raw if len(s) == 2 or L(s) >= t.get('short', 0)]
    if len(raw) > 700:
        print(f"{p['id']:10} skipped: {len(raw)} strokes means it is tracing skin. Raise hi, blur or min.")
        return p['id'], None
    paths = order([tidy(s, LW) for s in raw], t.get('order', 'write'), t.get('turn', 0), t.get('rows', 1))
    f = 1000 / im.width
    paths = [(s / k + origin) * f for s in paths]
    out = {'w': 1000, 'h': round(1000 * im.height / im.width), 'line': round(width / k * f * t.get('weight', 1), 2), 'strokes': [svg(s, 1) for s in paths]}
    return finish(p, im, out, proof)


def finish(p, im, out, proof):
    if proof:
        h = out['h']; import base64, io
        b = io.BytesIO(); i2 = im.copy(); i2.thumbnail((1400, 2400)); i2.save(b, 'JPEG', quality=85)
        g = ''.join(f'<path d="{d}"/>' for d in out['strokes'])
        st = f'fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="{out["line"]}"'
        Path(proof, p['id'] + '.html').write_text(f'<body style="margin:0;display:flex;background:#fff"><svg width="700" viewBox="0 0 1000 {h}"><image width="1000" height="{h}" href="data:image/jpeg;base64,{base64.b64encode(b.getvalue()).decode()}"/><g {st} stroke="#00e0ff">{g}</g></svg><svg width="700" viewBox="0 0 1000 {h}"><g {st} stroke="#111">{g}</g></svg></body>')
    return p['id'], out


if __name__ == '__main__':
    args = [a for a in sys.argv[1:]]
    proof = args[args.index('--proof') + 1] if '--proof' in args else None
    names = [a for a in args if a != '--proof' and a != proof]
    pieces = [p for p in json.loads((root / 'content/pieces.json').read_text()) if 'trace' in p and (not names or p['id'] in names)]
    dest = root / 'content/traces.json'
    done = json.loads(dest.read_text()) if dest.exists() else {}
    with ProcessPoolExecutor() as ex:
        for k, v in ex.map(trace, pieces, [proof] * len(pieces)):
            if not v: continue
            done[k] = v
            print(f"{k:10} {len(v['strokes']):4} strokes  line {v['line']}  {sum(map(len, v['strokes'])) / 1024:.1f}KB")
    dest.write_text(json.dumps(done, indent=0))
