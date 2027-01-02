"""Cuts the typefaces down to the letters the page uses, and measures the poster letters.

    pip install fonttools brotli
    python3 tools/type.py DIR      DIR holds the original .woff2 files, named as in the list below

content/letters.json has the width of every capital, so the page can set a headline to fill its line exactly.
"""
import json
import sys
from pathlib import Path
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
out = root / 'public/fonts'
LETTERS = 'U+0020-007E,U+00A0,U+00A3,U+00A9,U+00B7,U+00C0-00FF,U+0152,U+0153,U+2013,U+2018-201D,U+2026'
JOBS = [
    ('londrina-solid-latin-900-normal', 'Londrina-900'),           # cut out of paper by hand: the posters
    ('averia-serif-libre-latin-400-normal', 'Averia-400'),         # soft as worn metal type: everything you read
    ('averia-serif-libre-latin-700-normal', 'Averia-700'),
]
for source, name in JOBS:
    font = TTFont(Path(sys.argv[1]) / f'{source}.woff2')
    if name.startswith('Londrina'):
        glyphs, cmap, em = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
        box = BoundsPen(glyphs); glyphs[cmap[ord('H')]].draw(box)
        wide = {chr(c): round(font['hmtx'][g][0] / em * 1000) for c, g in cmap.items() if c in range(0x20, 0x7F) or c in (0x2019, 0xC9)}
        (root / 'content/letters.json').write_text(json.dumps({'cap': round(box.bounds[3] / em * 1000), 'wide': wide}, ensure_ascii=False) + '\n')
    cut = subset.Subsetter(subset.Options(layout_features=['kern', 'liga']))
    cut.populate(unicodes=subset.parse_unicodes(LETTERS))
    cut.subset(font)
    font.flavor = 'woff2'
    font.save(out / f'{name}.woff2')
    print(name, round((out / f'{name}.woff2').stat().st_size / 1024), 'KB')
