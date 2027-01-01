"""Makes the two things on the page that are neither type nor photograph.

public/img/paper.webp   the sheet the page is printed on, a tile that repeats
public/img/wash.webp    a blot of water, which the photographs soak through

    pip install pillow numpy
    python3 tools/paper.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N = 640
rng = np.random.default_rng(1911)


def cloud(power):
    """Noise that joins up with itself at the edges."""
    f = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None]) * N
    f[0, 0] = 1
    n = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * f ** -power).real
    return (n - n.mean()) / n.std()


fibres = Image.new('L', (N, N), 128)
d = ImageDraw.Draw(fibres)
for _ in range(210):
    x, y, a, bend = *rng.uniform(0, N, 2), rng.uniform(0, 6.28), rng.normal(0, .05)
    points = [(x, y)]
    for _ in range(int(rng.uniform(8, 26))):
        a += bend
        x, y = x + np.cos(a) * 2.2, y + np.sin(a) * 2.2
        points.append((x, y))
    tone = int(rng.choice([86, 104, 158]))
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            d.line([(px + ox, py + oy) for px, py in points], fill=tone)
fibres = (np.asarray(fibres.filter(ImageFilter.GaussianBlur(.6)), float) - 128) / 16

tooth = cloud(.75) * 2.3 + cloud(1.6) * 1.3 + fibres * 1.5
rgb = np.array([250.5, 248.6, 245]) + tooth[..., None] * np.array([1, 1.02, 1.08])
out = Path(__file__).resolve().parent.parent / 'public/img/paper.webp'
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(out, quality=88, method=6)
print(out.name, out.stat().st_size // 1024, 'KB')

y, x = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]
edge = np.hypot(x, y) + cloud(1.5) * .085 + cloud(1.05) * .035
wash = np.clip((.66 - edge) / .2, 0, 1)
wash = wash * wash * (3 - 2 * wash) * np.clip((.97 - np.hypot(x, y)) / .1, 0, 1)
blot = Image.fromarray((wash * 255).astype(np.uint8)).resize((420, 420), Image.LANCZOS)
black = Image.new('L', blot.size, 0)
out = out.with_name('wash.webp')
Image.merge('RGBA', (black, black, black, blot)).save(out, quality=40, alpha_quality=70, method=6)
print(out.name, out.stat().st_size // 1024, 'KB')
