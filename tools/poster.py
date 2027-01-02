"""Prints Terrie as a gig poster, and makes everything else that is printed.

    pip install pillow numpy opencv-python-headless
    python3 tools/poster.py

public/img/print-skin-N.webp   the first ink: skin, in Terrie's own skin tone, with the teeth left paper white
public/img/print-black-N.webp  the second ink: black, from the same photograph
                               The red tattoos and the lips are holes in both, so the red paper shows through
public/img/wear.webp           where a big letter did not quite take the ink, used as a mask
public/img/press.webp          the slight unevenness of a flat printed colour, laid over it
public/img/edge.webp           the edge of a printed sheet, used as a mask
public/img/wash.webp           a blot of water, which the photographs soak through
public/img/hit-NAME.webp       each piece of handwriting, turned level, for the track list
"""
import json
from pathlib import Path

import cv2
import numpy as np

root = Path(__file__).resolve().parent.parent
out = root / 'public/img'
SKIN, PAPER, BLACK = (226, 176, 140), (247, 241, 232), (21, 17, 15)
WIDE = 1600
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
soft = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
round_ = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def save(name, rgb, alpha, quality=80):
    a = np.dstack([np.broadcast_to(np.float32(rgb), (*alpha.shape, 3))[..., ::-1], np.clip(alpha, 0, 1) * 255])
    cv2.imwrite(str(out / name), a.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])


def portrait():
    photo = cv2.imread(str(root / 'research/photos/terrie.jpg'))
    f = WIDE / 1568                                           # the outlines below were read off a view 1568 wide
    im = cv2.resize(photo, (WIDE, round(photo.shape[0] * WIDE / photo.shape[1])), interpolation=cv2.INTER_AREA)
    h, w = im.shape[:2]

    def area(points, blur):
        z = np.zeros((h, w), np.uint8)
        cv2.fillPoly(z, [np.int32(np.array(points) * f)], 255)
        return soft(z, blur) / 255

    # cut her away from the window
    s = cv2.resize(im, (400, round(h / 4)), interpolation=cv2.INTER_AREA)
    k, m = 400 / 1568, np.full(s.shape[:2], cv2.GC_PR_BGD, np.uint8)
    mark = lambda points, v: cv2.fillPoly(m, [np.int32(np.array(points) * k)], v)
    mark([(90, 760), (200, 420), (400, 160), (640, 110), (800, 160), (1010, 300), (1180, 560), (1290, 900), (1290, 970), (1370, 1110), (1430, 1900), (1340, 2010), (1400, 2354), (410, 2354), (420, 2130), (330, 2010), (290, 1830), (260, 1560), (260, 1120), (230, 1060), (80, 760)], cv2.GC_PR_FGD)
    pale = cv2.cvtColor(s, cv2.COLOR_BGR2GRAY)
    m[(pale < 70) & (m == cv2.GC_PR_FGD)] = cv2.GC_FGD
    m[pale > 238] = cv2.GC_BGD
    mark([(560, 420), (880, 420), (900, 800), (700, 860), (560, 620)], cv2.GC_FGD)
    mark([(600, 1000), (690, 1180), (690, 1800), (560, 1880), (450, 1780), (560, 1300)], cv2.GC_FGD)
    mark([(330, 1790), (400, 1770), (480, 1870), (560, 1910), (680, 1900), (690, 1960), (420, 1965), (390, 1900)], cv2.GC_FGD)
    m[:, :int(70 * k)] = cv2.GC_BGD
    mark([(0, 0), (365, 0), (365, 200), (150, 420), (95, 700), (95, 800), (200, 1150), (265, 1500), (300, 1800), (0, 1900)], cv2.GC_BGD)
    cv2.setRNGSeed(1)
    cv2.grabCut(s, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    her = np.isin(m, (1, 3)).astype(np.uint8)
    _, lab, st, _ = cv2.connectedComponentsWithStats(her)
    her = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - her)
    for i in range(1, n):
        if st[i, 4] < 400: her[lab == i] = 1
    her = soft(cv2.resize(her * 255, (w, h), interpolation=cv2.INTER_CUBIC), 2.5) / 255

    L = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32)
    solid8 = (her * 255).astype(np.uint8)

    # among the curls at the edge, whatever is pale is the window showing through
    hair = area([(40, 700), (190, 300), (420, 40), (830, 40), (1080, 240), (1260, 560), (1370, 960), (1230, 1000), (1180, 1180), (1000, 1120), (700, 700), (590, 1000), (570, 1290), (300, 1240), (200, 1100)], 8)
    cord = area([(0, 0), (372, 0), (372, 215), (300, 250), (150, 400), (60, 500), (110, 760), (112, 830), (150, 1200), (0, 1500)], 3)
    reach = soft(cv2.dilate(solid8, round_(61)), 8) / 255
    deep = soft(cv2.erode(solid8, round_(111)), 12) / 255
    low = ease(1050, 1150, np.arange(h)[:, None] / f) * her
    shape = np.maximum.reduce([her * (1 - hair), deep, low, hair * (1 - ease(95, 196, L)) * reach])
    shape *= 1 - cord * (1 - ease(.5, .9, her))

    # the red that is really there: tattoos on both arms, and lips
    red = ((hsv[..., 0] < 6) | (hsv[..., 0] > 168)) & (hsv[..., 1] > 104) & (hsv[..., 2] > 90)
    arms = area([(540, 1180), (700, 1180), (715, 1860), (430, 1860), (430, 1700)], 3) + area([(1090, 1740), (1260, 1790), (1230, 1880), (1080, 1880)], 3)
    mouth = area([(676, 750), (720, 722), (770, 700), (815, 700), (866, 674), (872, 700), (846, 752), (806, 792), (764, 806), (722, 792), (690, 768)], 4)
    lips = ease(146.5, 149.5, soft(lab[..., 1], 2)) * mouth * ease(70, 95, L)
    red = soft(np.clip((soft(red, 1.2) > .45) * np.clip(arms, 0, 1) + (lips > .5), 0, 1), .7)
    bite = area([(690, 745), (780, 715), (850, 695), (850, 720), (810, 760), (750, 775)], 2)
    teeth = soft(bite * np.clip((lab[..., 0] - 150) / 20, 0, 1) * np.clip((145 - lab[..., 1]) / 3, 0, 1), 1)

    # black, broken into grain where the tone is in between
    rng = np.random.default_rng(4)
    def grain(size):
        g = soft(rng.normal(size=(h, w)), size)
        return (g - g.mean()) / g.std()
    face = area([(545, 520), (560, 420), (700, 350), (880, 380), (925, 560), (930, 760), (870, 850), (760, 875), (640, 850), (575, 740)], 10)
    calm = cv2.bilateralFilter(L, 9, 28, 7)
    crisp = np.clip(calm + (calm - soft(calm, 16)) * (.9 - .35 * face), 0, 255)
    speck = (grain(1.05) * .6 + grain(2.2) * .5) * (1 - .45 * face)
    tone = 1 - np.clip((crisp - 38) / 168, 0, 1) ** .82
    black = ease(-.05, .05, tone - .52 - .055 * face + speck * .17) * (1 - red) * ease(.3, .6, shape)

    near = area([(430, 420), (520, 340), (700, 310), (900, 330), (970, 560), (970, 800), (920, 900), (920, 1230), (760, 1330), (480, 1330), (480, 900), (440, 700)], 10)
    warm = ease(129, 133, soft(lab[..., 1], 4)) * ease(62, 84, soft(L, 3))
    flat = cv2.erode(solid8, np.ones((5, 5))) / 255
    skin = np.maximum(flat * (1 - hair), flat * warm * near)
    skin = cv2.morphologyEx((skin * 255).astype(np.uint8), cv2.MORPH_CLOSE, round_(41)) / 255 * np.maximum(near, 1 - hair)
    skin = ease(.35, .65, skin) * (1 - red)

    top, low = round(100 * f), round(2200 * f)
    colour = np.float32(SKIN) * (1 - teeth[..., None]) + np.float32(PAPER) * teeth[..., None]
    for width in (900, 1600):
        size = (width, round((low - top) * width / w))
        fit = lambda a: cv2.resize(a[top:low].astype(np.float32), size, interpolation=cv2.INTER_AREA)
        save(f'print-skin-{width}.webp', fit(colour), fit(skin), 70)
        save(f'print-black-{width}.webp', BLACK, fit(black), 60)
    return size


def noise(rng, h, w, size):
    """Soft noise that joins up with itself at the edges."""
    g = np.exp(-2 * np.pi ** 2 * size ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.fftfreq(w)[None] ** 2))
    z = np.fft.ifft2(np.fft.fft2(rng.normal(size=(h, w))) * g).real
    return (z - z.mean()) / z.std()


def surfaces():
    rng = np.random.default_rng(12)
    v = noise(rng, 1000, 1000, 1) * .75 + noise(rng, 1000, 1000, 4) * .5 + noise(rng, 1000, 1000, 70) * .75
    save('wear.webp', (0, 0, 0), np.clip((v + 2.75) / .3, 0, 1), 60)
    v = noise(rng, 320, 320, 1.3) * .8 + noise(rng, 320, 320, 4) * .4
    a = (np.clip(np.abs(v) * .016, 0, .05) * 100).round() / 100
    rgb = np.where(v[..., None] > 0, 255., 0.)
    save('press.webp', rgb, a, 20)
    w, h = 1800, 60
    line = h * .5 + noise(rng, 64, w, 42)[0] * 6 + noise(rng, 64, w, 9)[0] * 2.4 + noise(rng, 64, w, 2)[0] * 1.3
    save('edge.webp', (0, 0, 0), ease(-.8, .8, np.arange(h)[:, None] - line[None]), 80)


def wash(n=640):
    r = np.random.default_rng(1911)
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n
    f[0, 0] = 1

    def cloud(power):
        c = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * f ** -power).real
        return (c - c.mean()) / c.std()
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    far = np.hypot(x, y) + cloud(1.5) * .085 + cloud(1.05) * .035
    a = ease(-.66, -.46, -far) * np.clip((.97 - np.hypot(x, y)) / .1, 0, 1)
    save('wash.webp', (0, 0, 0), cv2.resize(a.astype(np.float32), (420, 420), interpolation=cv2.INTER_AREA), 80)


def hits():
    """The ink lifted from each tattoo, turned so the writing runs level."""
    ink = json.loads((root / 'content/ink.json').read_text())
    made = {}
    for name in ('champagne', 'fondest', 'thankyou', 'loveyou', 'pook', 'moon', 'fun', 'seeyou'):
        a = cv2.imread(str(out / f'ink-{name}.webp'), cv2.IMREAD_UNCHANGED)[..., 3]
        y, x = np.nonzero(a > 120)
        c = np.cov(np.stack([x, y]))
        vx, vy = np.linalg.eigh(c)[1][:, 1]
        turn = np.degrees(np.arctan2(vy, vx))
        if turn > 90: turn -= 180
        if turn < -90: turn += 180
        turn = {'loveyou': lambda t: t if t > 0 else t + 180, 'moon': lambda t: t if t > 0 else t + 180}.get(name, lambda t: t)(turn)
        h, w = a.shape
        d = int(np.hypot(h, w)) + 4
        M = cv2.getRotationMatrix2D((w / 2, h / 2), turn, 1)
        M[:, 2] += (d / 2 - w / 2, d / 2 - h / 2)
        r = cv2.warpAffine(a, M, (d, d), flags=cv2.INTER_CUBIC)
        y, x = np.nonzero(r > 60)
        # where the level writing sits on the photograph: its middle, its size (photograph = 1000 wide) and how far it was turned
        bx, by, bw, _ = ink[name]['box']
        k = bw / w
        mx, my = cv2.invertAffineTransform(M) @ ((x.min() + x.max()) / 2, (y.min() + y.max()) / 2, 1)
        level = [round(float(v), 1) for v in (bx + mx * k, by + my * k, np.ptp(x) * k, np.ptp(y) * k, -turn)]
        r = r[max(0, y.min() - 4):y.max() + 5, max(0, x.min() - 4):x.max() + 5]
        r = cv2.resize(r, (900, round(r.shape[0] * 900 / r.shape[1])), interpolation=cv2.INTER_AREA)
        save(f'hit-{name}.webp', BLACK, r / 255, 70)
        made[name] = {'w': 900, 'h': r.shape[0], 'level': level}
        print(name, 'turned', round(turn), made[name])
    return made


if __name__ == '__main__':
    w, h = portrait()
    surfaces()
    wash()
    sizes = {'print': {'w': w, 'h': h}, **{f'hit-{k}': v for k, v in hits().items()}}
    (root / 'content/prints.json').write_text(json.dumps(sizes, indent=1) + '\n')
