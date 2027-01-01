"""Makes the paper, and the ways colour sits on it. Nothing here is a photograph.

public/img/paper.webp     the page, a tile that repeats
public/img/grain.webp     the tooth of cotton paper as light and shade only, laid over sheets and prints
public/img/sheet.webp     the edge of a handmade sheet, with its shadow. Cut in nine and repeated, so it fits any size
public/img/print-N.webp   the edge of a picture printed on that paper by hand, used as a mask
public/img/edge.webp      the edge of a wash of black ink, used as a mask along the dark section
public/img/wash.webp      a blot of water, which the photographs soak through

    pip install pillow numpy
    python3 tools/paper.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(__file__).resolve().parent.parent / 'public/img'


def noise(rng, h, w, *sizes):
    """Soft noise that joins up with itself at the edges. Sizes are (how big, how much) in pixels."""
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]
    total = 0
    for size, much in sizes:
        n = np.fft.ifft2(np.fft.fft2(rng.normal(size=(h, w))) * np.exp(-2 * np.pi ** 2 * size ** 2 * (fx ** 2 + fy ** 2))).real
        total = total + (n - n.mean()) / n.std() * much
    return total


def blur(a, size):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None]
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi ** 2 * size ** 2 * (fx ** 2 + fy ** 2))).real


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def lit(height):
    """Light from the top left: above 0 faces it, below 0 is in shade."""
    gy, gx = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2, (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    return gx * .6 + gy * .8


def save(name, pixels, **how):
    f = out / name
    Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8)).save(f, method=6, **how)
    print(name, f.stat().st_size // 1024, 'KB')


def mask(name, alpha, **how):
    save(name, np.dstack([np.zeros((*alpha.shape, 3)), alpha * 255]), **how)


def paper(n=640):
    r = np.random.default_rng(1911)
    tone = noise(r, n, n, (.6, .8), (1.6, .7), (5, .45))
    save('paper.webp', np.array([249.5, 246.5, 241.5]) + tone[..., None] * np.array([1, 1.03, 1.1]), quality=88)


def grain(n=340):
    r = np.random.default_rng(9)
    light = lit(noise(r, n, n, (1.3, .5), (3, .7), (7, .5)))
    shade = np.clip(.030 - light / light.std() * .0235, 0, .14)
    save('grain.webp', np.dstack([np.full((n, n, 3), (62, 46, 34)), shade * 255]), quality=5, alpha_quality=20)


def sheet(corner=90, run=900, margin=40):
    """corner, run, corner. The noise repeats every `run` pixels, so the middle of each side can be laid end to end."""
    r = np.random.default_rng(3)
    n = run + corner * 2
    tile = noise(r, run, run, (52, 2.3), (19, 1.9), (7, 1.15), (2.2, .8))
    tooth = noise(r, run, run, (1.3, .5), (3, .7))
    wrap = lambda a: a[np.ix_(np.arange(n) % run, np.arange(n) % run)]
    y, x = np.mgrid[0:n, 0:n].astype(float)
    d = np.minimum(np.minimum(x, n - 1 - x), np.minimum(y, n - 1 - y)) - margin - 5 + wrap(tile)
    thick = 1 - np.exp(-np.clip(d, 0, None) / 6)
    light = np.clip(lit((thick * 6 + wrap(tooth) * .22 * thick)), -1, 1)
    near = np.exp(-np.clip(d, 0, None) / 24)                                    # the middle is flat: the grain goes on top of it
    rgb = np.array([254, 252, 248]) * (1 - np.clip(-light, 0, 1) * .3 * near)[..., None] - (np.exp(-np.clip(d, 0, None) / 3) * 9)[..., None] * np.array([.8, 1, 1.3])
    a = step(d, -.6, 1.6)
    under = .17 * blur(np.roll(a, (4, 2), (0, 1)), 3.5) + .13 * blur(np.roll(a, (11, 4), (0, 1)), 11)
    alpha = a + (1 - a) * under
    rgb = (rgb * a[..., None] + np.array([54, 38, 26]) * ((1 - a) * under)[..., None]) / np.maximum(alpha, 1e-3)[..., None]
    save('sheet.webp', np.dstack([rgb, alpha * 255]), quality=82, alpha_quality=90)


def prints(seed, w, h):
    r = np.random.default_rng(seed)
    m = min(w, h)
    i = m * .013
    y, x = np.mgrid[0:h, 0:w].astype(float)
    d = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) - i
    d = d + noise(r, h, w, (m * .1, i * .3), (m * .03, i * .13), (m * .008, i * .10))
    tooth = noise(r, h, w, (1.4, .6), (2.8, .6))
    return step(d + tooth * i * .15 * np.exp(-np.clip(d, 0, None) / (i * .5)), -.8, 1.8)


def edge(w=1800, h=120):
    r = np.random.default_rng(7)
    y = np.mgrid[0:h, 0:w][0].astype(float)
    d = y - h * .5 + noise(r, h * 4, w, (110, 9), (34, 4.5), (11, 2.2))[:h] + noise(r, h * 4, w, (1.5, .9), (3.2, 1.4))[:h]
    return step(d, -1, 2)


def wash(n=640):
    r = np.random.default_rng(1911)
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n
    f[0, 0] = 1

    def cloud(power):
        c = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * f ** -power).real
        return (c - c.mean()) / c.std()
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    far = np.hypot(x, y) + cloud(1.5) * .085 + cloud(1.05) * .035
    a = step(-far, -.66, -.46) * np.clip((.97 - np.hypot(x, y)) / .1, 0, 1)
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((420, 420), Image.LANCZOS)) / 255


if __name__ == '__main__':
    paper()
    grain()
    sheet()
    for i, (seed, w, h) in enumerate([(5, 1100, 1000), (12, 1000, 1100), (31, 1000, 1000)], 1):
        mask(f'print-{i}.webp', prints(seed, w, h), quality=10, alpha_quality=75)
    mask('edge.webp', edge(), quality=10, alpha_quality=75)
    mask('wash.webp', wash(), quality=40, alpha_quality=70)
