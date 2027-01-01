"""Cuts the typefaces down to the letters the page uses, and opens up their word spacing.

    pip install fonttools brotli
    python3 tools/type.py DIR      DIR holds the original .woff2 files, named as in the list below

The Fell types have no spacing pairs, so their long f leans over the space after it and
"a photo of someone" runs together. This gives the f, and a few other letters, room.
"""
import sys
from pathlib import Path
from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.ttLib import TTFont

out = Path(__file__).resolve().parent.parent / 'public/fonts'
LETTERS = 'U+0020-002F,U+003A-007E,U+00A0,U+00A3,U+00A9,U+00B7,U+00C0-00FF,U+0152,U+0153,U+2013,U+2018-201D,U+2026'
ROMAN = 'pos f space 120; pos f quoteright 90; pos T space -30; pos T e -60; pos T o -60; pos T a -50; pos T r -40; pos W r -30; pos V a -50; pos Y o -60; pos A v -30; pos F r -30;'
ITALIC = 'pos f space 130; pos f quoteright 90; pos d quoteright 30;'
JOBS = [
    ('im-fell-double-pica-latin-400-normal', 'Double-400', LETTERS, 500, ROMAN),      # cut for headings
    ('im-fell-double-pica-latin-400-italic', 'Double-400i', LETTERS, 490, ITALIC),
    ('im-fell-dw-pica-latin-400-normal', 'Pica-400', LETTERS, 500, ROMAN),            # cut for reading
    ('im-fell-dw-pica-latin-400-italic', 'Pica-400i', LETTERS, 490, ITALIC),
    ('averia-serif-libre-latin-400-normal', 'figures', 'U+0030-0039', None, ''),      # Fell's 1 looks like an I
]
for source, name, letters, space, pairs in JOBS:
    font = TTFont(Path(sys.argv[1]) / f'{source}.woff2')
    cut = subset.Subsetter(subset.Options(layout_features=['kern', 'liga']))
    cut.populate(unicodes=subset.parse_unicodes(letters))
    cut.subset(font)
    if space:
        for code in (0x20, 0xA0):
            if code in font.getBestCmap():
                font['hmtx'][font.getBestCmap()[code]] = (space, 0)
        addOpenTypeFeaturesFromString(font, f'feature kern {{ {pairs} }} kern;', tables=['GPOS'])
    font.flavor = 'woff2'
    font.save(out / f'{name}.woff2')
    print(name, (out / f'{name}.woff2').stat().st_size // 1024, 'KB')
