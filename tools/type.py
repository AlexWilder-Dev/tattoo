"""Cuts the typefaces down to the letters the page uses, and turns the capitals into drawings.

    pip install fonttools brotli pillow numpy scipy opencv-python-headless scikit-image
    python3 tools/type.py DIR      DIR holds the original .woff2 files, named as in the lists below

The headlines are Londrina Solid Thin, which is close to a single fine line. content/letters.json has
every capital twice: its shape, and the line down the middle of it, so that the page can draw it.
"""
import json
import sys
from pathlib import Path
import cv2
import numpy as np
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from trace import strokes, svg, tidy

root = Path(__file__).resolve().parent.parent
out = root / 'public/fonts'
LETTERS = 'U+0020-007E,U+00A0,U+00A3,U+00A9,U+00B7,U+00C0-00FF,U+0152,U+0153,U+2013,U+2018-201D,U+2026'
LINE = 'londrina-solid-latin-100-normal'                           # the headlines, as drawings
JOBS = [
    ('londrina-solid-latin-300-normal', 'Londrina-300'),           # the same hand, a little firmer: buttons, labels, small headings
    ('averia-serif-libre-latin-400-normal', 'Averia-400'),         # soft as worn metal type: everything you read
    ('averia-serif-libre-latin-700-normal', 'Averia-700'),
]


def flat(glyphs, name, place, steps=12):
    """A letter's outlines as runs of points."""
    pen = DecomposingRecordingPen(glyphs); glyphs[name].draw(TransformPen(pen, place))
    runs, at = [], None
    for what, p in pen.value:
        if what == 'moveTo': runs.append([p[0]]); at = p[0]
        elif what == 'lineTo': runs[-1].append(p[0]); at = p[0]
        elif what == 'curveTo':
            a, b, c, d = map(np.array, (at, *p))
            runs[-1] += [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d) for t in np.linspace(0, 1, steps + 1)[1:]]
            at = p[-1]
        elif what == 'qCurveTo':
            ons = list(p)
            pts = []
            for i, q in enumerate(ons[:-1]):
                nxt = ons[i + 1] if i == len(ons) - 2 else tuple((np.array(q) + np.array(ons[i + 1])) / 2)
                pts.append((q, nxt))
            for q, e in pts:
                a, b, c = map(np.array, (at, q, e))
                runs[-1] += [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c) for t in np.linspace(0, 1, steps + 1)[1:]]
                at = e
    return runs


def drawn(font):
    glyphs, cmap, em = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
    box = BoundsPen(glyphs); glyphs[cmap[ord('H')]].draw(box)
    k, cap = 1000 / em, round(box.bounds[3] / em * 1000)
    wide, shape, line = {}, {}, {}
    for c in [*range(0x41, 0x5B), 0x20, 0x2C, 0x2E, 0x2019]:
        ch, g = chr(c), cmap[c]
        wide[ch] = round(font['hmtx'][g][0] * k)
        if ch == ' ': continue
        pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
        glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, 0, cap)))
        shape[ch] = pen.getCommands()
        pad = 60
        m = np.zeros((cap + 320, wide[ch] + 2 * pad), np.uint8)
        runs = flat(glyphs, g, (k, 0, 0, -k, pad, cap + pad))
        cv2.fillPoly(m, [np.int32(np.round(r)) for r in runs], 1)
        raw, lw = strokes(m, 28, 34)
        paths = [tidy(s, lw) - pad for s in raw]
        paths = [p if (p[0][1], p[0][0]) <= (p[-1][1] + 40, p[-1][0]) else p[::-1] for p in paths]        # from the top, like a hand
        paths.sort(key=lambda p: (p[:, 0].min(), p[:, 1].min()))
        line[ch] = [[svg(p, 1), max(20, round(float(np.hypot(*np.diff(p, axis=0).T).sum())))] for p in paths]
    (root / 'content/letters.json').write_text(json.dumps({'cap': cap, 'wide': wide, 'shape': shape, 'line': line}, ensure_ascii=False, indent=0) + '\n')
    print('letters', len(shape), 'with', sum(map(len, line.values())), 'strokes')


if __name__ == '__main__':
    drawn(TTFont(Path(sys.argv[1]) / f'{LINE}.woff2'))
    for source, name in JOBS:
        font = TTFont(Path(sys.argv[1]) / f'{source}.woff2')
        cut = subset.Subsetter(subset.Options(layout_features=['kern', 'liga']))
        cut.populate(unicodes=subset.parse_unicodes(LETTERS))
        cut.subset(font)
        font.flavor = 'woff2'
        font.save(out / f'{name}.woff2')
        print(name, round((out / f'{name}.woff2').stat().st_size / 1024), 'KB')
