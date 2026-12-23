"""Key a flat-magenta backdrop out of a portrait, crop a square and save 384x384 WebP with alpha.

    python scripts/key-magenta.py <in.jpg> <out.webp> [left top size]    (default crop 345 95 1400 of a 2000 px original)

Pillow only. Magentaness = min(r,b) - g: ~255 on the backdrop, < 60 on skin/cloth (the purple scarf stays ~25-40).
Edge pixels are despilled (r,b pulled down to g) so no pink fringe survives.
"""
import sys
from PIL import Image, ImageChops

LO, HI = 70, 170  # magentaness: <=LO opaque, >=HI clear, linear between


def key(src, out, left=345, top=95, size=1400):
    im = Image.open(src).convert('RGB').crop((left, top, left + size, top + size))
    r, g, b = im.split()
    m = ImageChops.subtract(ImageChops.darker(r, b), g)
    alpha = m.point(lambda v: 255 if v <= LO else 0 if v >= HI else int(255 * (HI - v) / (HI - LO)))
    # despill the soft edge only: the scarf is purple too, so interior pixels are left alone
    edge = alpha.point(lambda v: 255 if v < 255 else 0)
    from PIL import ImageFilter
    edge = edge.filter(ImageFilter.MaxFilter(5))
    spill = Image.merge('RGB', (ImageChops.darker(r, ImageChops.add(g, Image.new('L', im.size, 6))), g, ImageChops.darker(b, ImageChops.add(g, Image.new('L', im.size, 6)))))
    im = Image.composite(spill, im, edge)
    im = im.resize((384, 384), Image.LANCZOS)
    im.putalpha(alpha.resize((384, 384), Image.LANCZOS))
    im.save(out, 'WEBP', quality=88, alpha_quality=95, method=6)


if __name__ == '__main__':
    a = sys.argv
    key(a[1], a[2], *(int(x) for x in a[3:6]))
