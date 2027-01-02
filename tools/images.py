"""Makes every web image from the originals in research/photos.

    pip install pillow numpy scipy opencv-python-headless
    python3 tools/images.py              everything
    python3 tools/images.py horse cat    just these

Photographs are cropped, resized and given one light: colour casts from different phones are
eased towards each other. How light or dark anyone is stays as it was. Small originals are
enlarged with a little grain, so they sit beside the sharp ones. The sketch sheets are cut into single
portraits, and the lips mark is traced from the poster to public/img/lips.svg.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

root = Path(__file__).resolve().parent.parent
src, out = root / 'research/photos', root / 'public/img'
WIDTHS = (480, 960, 1600)
FILL = {'horse', 'pook', 'loveyou', 'champagne'}                # also made larger, for the close-up

# name: (photograph, crop as x, y, width, height in fractions)
PHOTOS = {
    'champagne': ('champagne', (0, 0, 1, 1)),
    'fondest': ('fondest', (0, 0, 1, 0.9474)),
    'seeyou': ('seeyou', (0, 0.02, 0.76, 0.72)),
    'loveyou': ('loveyou', (0.1, 0.2, 0.75, 0.5)),
    'thankyou': ('thankyou', (0, 0.2, 1, 0.75)),
    'pook': ('pook', (0, 0.2, 1, 0.62)),
    'fun': ('fun', (0.25, 0.3, 0.75, 0.5)),
    'moon': ('moon', (0.15, 0.28, 0.75, 0.56)),
    'hug': ('hug', (0.12, 0.08, 0.88, 0.9)),
    'hands': ('hands', (0, 0.25, 0.9, 0.45)),
    'horse': ('horse', (0, 0.19, 0.88, 0.44)),
    'lily': ('lily', (0.2, 0.12, 0.7, 0.72)),
    'dog': ('dog', (0.15, 0.38, 0.7, 0.52)),
    'mum': ('mum', (0.2, 0.2, 0.75, 0.62)),
    'cat': ('cat', (.1, .12, .8, .72)),
    'teddy': ('teddy', (.1, .25, .8, .62)),
    'matilda': ('matilda', (0, .14, 1, .64)),
    'riding': ('riding', (.16, .16, .8, .66)),
    'amour': ('amour', (0, .25, 1, .6)),
    'alexandra-burke': ('alexandra-burke', (0, 0, 1, 1)),
    'connor-ball': ('connor-ball', (0, 0, 1, .92)),
    'the-vamps': ('the-vamps', (0, 0, 1, 1)),
    'podcast': ('podcast', (0, 0, 1, .86)),
    'bags': ('bags', (0, 0, 1, 1)),
}
TATTOOS = {t['id'] for t in json.loads((root / 'content/work.json').read_text())['tattoos']}
# who is on each sheet, left to right and top to bottom; None is left out
SHEETS = {
    'sketches-1': [None, 'kurt-cobain', 'stevie-wonder', 'ray-charles'],
    'sketches-2': ['madonna', 'amy-winehouse', 'frida-kahlo', 'marilyn-monroe'],
    'sketches-3': ['jean-michel-basquiat', 'biggie', 'bob-marley', 'tupac'],
    'sketches-4': ['jimi-hendrix', 'freddie-mercury', None, 'elvis'],
    'sketches-5': ['david-bowie', 'elton-john', 'prince', 'john-lennon'],
}


def light(im, skin):
    """Eases a phone's colour cast. Lightness is left alone, apart from a softer black."""
    a = cv2.cvtColor(np.asarray(im).astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    if skin:
        for c, aim in ((1, 7.5), (2, 9)):
            a[..., c] += (aim - float(np.median(a[..., c]))) * .3
    a[..., 1:] *= .9
    a[..., 0] = np.where(a[..., 0] < 22, 5 + a[..., 0] * 17 / 22, a[..., 0])
    return Image.fromarray((np.clip(cv2.cvtColor(a, cv2.COLOR_LAB2RGB), 0, 1) * 255).round().astype(np.uint8))


def enlarge(im):
    """Twice the size, sharpened, with grain in place of detail the camera never caught."""
    big = im.resize((im.width * 2, im.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))
    grain = np.random.default_rng(7).normal(0, 3.4, (big.height, big.width)).astype(np.float32)
    grain = cv2.GaussianBlur(grain, (0, 0), .7) * 1.7
    return Image.fromarray(np.clip(np.asarray(big).astype(np.float32) + grain[..., None], 0, 255).astype(np.uint8))


def photo(job):
    name, file, (x, y, w, h) = job
    im = Image.open(src / f'{file}.jpg').convert('RGB')
    W, H = im.size
    im = im.crop((round(x * W), round(y * H), round((x + w) * W), round((y + h) * H)))
    im = light(im, skin=name in TATTOOS)
    if im.width < 1000 and name in TATTOOS | {'bags'}: im = enlarge(im)
    made = []
    for width in WIDTHS + ((2200,) if name in FILL else ()):
        last = width >= im.width
        q = im if last else im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        q.save(out / f'{name}-{q.width}.avif', quality=52, speed=7)
        q.save(out / f'{name}-{q.width}.webp', quality=76, method=5)
        made.append(q.width)
        if last: break
    return name, {'w': im.width, 'h': im.height, 'widths': made}


def sheet(job):
    file, names = job
    g = cv2.imread(str(src / f'{file}.jpg'))
    ink = (g.min(2) < 200).astype(np.uint8)
    ink[:, :4] = 0
    H, W = ink.shape
    if file == 'sketches-1': ink[int(H * .53):, int(W * .535) - 5:int(W * .535) + 5] = 0   # two shoulders touch
    lab, n = nd.label(cv2.dilate(ink, np.ones((7, 7))))
    # every mark belongs to the portrait whose quarter holds most of it
    who = np.zeros(n + 1, int)
    for i, (cy, cx) in enumerate(nd.center_of_mass(ink, lab, range(1, n + 1)), 1):
        who[i] = 1 + (cy > H * .53) * 2 + (cx > W * .48) if cy == cy else 0
    made = []
    for q, name in enumerate(names, 1):
        if not name: continue
        mine = who[lab] == q
        white = np.where(mine[..., None], g, 255).astype(np.uint8)
        ys, xs = np.where(mine & (ink > 0))
        box = (max(0, ys.min() - 6), ys.max() + 6, max(0, xs.min() - 6), xs.max() + 6)
        c = white[box[0]:box[1], box[2]:box[3]].astype(np.float32)
        c = np.clip((c - 20) * 255 / 215, 0, 255).astype(np.uint8)
        im = Image.fromarray(cv2.cvtColor(c, cv2.COLOR_BGR2RGB))
        im.save(out / f'{name}.webp', quality=78, method=6)
        made.append((name, {'w': im.width, 'h': im.height}))
    return made


def lips():
    a = cv2.imread(str(src / 'poster-lips.jpg'))[270:570, 985:1490]
    a = cv2.GaussianBlur(cv2.resize(a, None, fx=6, fy=6, interpolation=cv2.INTER_CUBIC), (0, 0), 2.2).astype(int)
    b, g, r = a[..., 0], a[..., 1], a[..., 2]
    bolt = (r < 95) & (g < 90)
    red = (g < 130) & (r > 95)
    def path(m, least, loose=1.6):
        m = m.astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        d = ''
        for c in cs:
            if cv2.contourArea(c) < least: continue
            p = cv2.approxPolyDP(c, loose, True).reshape(-1, 2) / 6
            d += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'Z'
        return d
    edge = nd.label(bolt)[0]
    big = np.bincount(edge.ravel()); big[0] = 0
    for i in np.unique(np.concatenate([edge[:, 0], edge[:, -1], edge[0], edge[-1]])): big[i] = 0
    bolt = edge == big.argmax()
    halo = cv2.dilate(bolt.astype(np.uint8), np.ones((13, 13))) > 0
    red &= ~halo
    ys, xs = np.where(red | bolt)
    x0, y0, x1, y1 = xs.min() / 6 - 2, ys.min() / 6 - 2, xs.max() / 6 + 2, ys.max() / 6 + 2
    vb = f'{x0:.0f} {y0:.0f} {x1 - x0:.0f} {y1 - y0:.0f}'
    solid = cv2.morphologyEx(np.pad((red | bolt).astype(np.uint8), 80), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (121, 121)))
    solid = nd.binary_opening(nd.binary_fill_holes(solid), np.ones((60, 60)))[80:-80, 80:-80]   # the outline alone, for the small icons
    (root / 'content/lips.json').write_text(json.dumps({'viewBox': vb, 'lips': path(red, 120), 'bolt': path(bolt, 500, 9), 'shape': path(solid, 5000, 6)}))
    return vb


if __name__ == '__main__':
    only = set(sys.argv[1:])
    made = root / 'content/images.json'
    jobs = [(n, f, c) for n, (f, c) in PHOTOS.items()]
    sizes = json.loads(made.read_text()) if only else {}
    with ProcessPoolExecutor() as ex:
        sketches = [] if only else ex.map(sheet, SHEETS.items())
        sizes.update(ex.map(photo, [j for j in jobs if not only or j[0] in only]))
        for some in sketches: sizes.update(some)
    made.write_text(json.dumps(sizes, indent=0))
    if not only: lips()
    print(len(sizes), 'images')
