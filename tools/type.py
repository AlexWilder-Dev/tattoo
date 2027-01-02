"""Cuts the typefaces down to the letters the page uses.

    pip install fonttools brotli
    python3 tools/type.py DIR      DIR holds the original .woff2 files, named as in the list below
"""
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
out = root / 'public/fonts'
LETTERS = 'U+0020-007E,U+00A0,U+00A3,U+00A9,U+00B7,U+00C0-00FF,U+0152,U+0153,U+2013,U+2018-201D,U+2026'
JOBS = [
    ('londrina-solid-latin-900-normal', 'Londrina-900'),           # cut out of paper by hand: the name, the buttons and the small headings
    ('averia-serif-libre-latin-400-normal', 'Averia-400'),         # soft as worn metal type: the headings and everything you read
    ('averia-serif-libre-latin-700-normal', 'Averia-700'),
]
for source, name in JOBS:
    font = TTFont(Path(sys.argv[1]) / f'{source}.woff2')
    cut = subset.Subsetter(subset.Options(layout_features=['kern', 'liga']))
    cut.populate(unicodes=subset.parse_unicodes(LETTERS))
    cut.subset(font)
    font.flavor = 'woff2'
    font.save(out / f'{name}.woff2')
    print(name, round((out / f'{name}.woff2').stat().st_size / 1024), 'KB')
