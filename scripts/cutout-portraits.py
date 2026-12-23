"""Cut the dark-brown backdrop out of the painted portraits (JPEG -> WebP with alpha).

    python scripts/cutout-portraits.py <src_dir_with_jpgs> <out_dir> [--preview sheet.png]

Pillow only. A flood fill walks in from the image border over pixels that are both close to
the backdrop colour AND close to the pixel it came from, so it stops at the painted ink
outline instead of leaking into dark hair/cloth. The mask is then eroded 1 px and softened.
"""
import sys, glob, os
from collections import deque
from PIL import Image, ImageChops, ImageFilter

NEAR = 24   # max-channel distance from the backdrop colour
STEP = 8    # max-channel jump allowed between neighbouring pixels while filling
OPEN = 15   # px: backdrop channels narrower than this are plugs/leaks into the figure, not backdrop


def backdrop(px, w, h):
    edge = [px[x, y] for x in range(w) for y in (0, 1, h - 2, h - 1)] + [px[x, y] for y in range(h) for x in (0, 1, w - 2, w - 1)]
    return tuple(sorted(c[i] for c in edge)[len(edge) // 2] for i in range(3))


def cut(path, out):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    px = im.load()
    br, bg_, bb = backdrop(px, w, h)
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1): q.append((x, y)); seen[y * w + x] = 1
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y * w + x]: q.append((x, y)); seen[y * w + x] = 1
    while q:
        x, y = q.popleft()
        r, g, b = px[x, y]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                nr, ng, nb = px[nx, ny]
                if (max(abs(nr - br), abs(ng - bg_), abs(nb - bb)) <= NEAR and 3 <= nr - nb <= 28 and nr < 70
                        and max(abs(nr - r), abs(ng - g), abs(nb - b)) <= STEP):
                    seen[ny * w + nx] = 1; q.append((nx, ny))
    mask = Image.frombytes('L', (w, h), bytes(seen)).point(lambda v: 255 if v else 0)
    # opening: drops thin leaks into the figure; what is left must still touch the border
    mask = mask.filter(ImageFilter.MinFilter(OPEN)).filter(ImageFilter.MaxFilter(OPEN))
    keep = Image.new('L', (w, h), 0)
    pm = mask.load(); kp = keep.load()
    q = deque((x, y) for x in range(w) for y in range(h) if (x in (0, w - 1) or y in (0, h - 1)) and pm[x, y])
    for x, y in q: kp[x, y] = 255
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not kp[nx, ny] and pm[nx, ny]:
                kp[nx, ny] = 255; q.append((nx, ny))
    mask = keep
    alpha = ImageChops.invert(mask).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    im.putalpha(alpha)
    im.save(out, 'WEBP', quality=88, alpha_quality=95, method=6)
    return out


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    outs = [cut(f, os.path.join(dst, os.path.splitext(os.path.basename(f))[0] + '.webp')) for f in sorted(glob.glob(os.path.join(src, '*.jpg')))]
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        W = 384; sheet = Image.new('RGB', (W * 4, W * 3), (255, 0, 255))
        for i, o in enumerate(outs):
            t = Image.open(o).convert('RGBA'); sheet.paste(t, ((i % 4) * W, (i // 4) * W), t)
        sheet.save(pv)
    for o in outs: print(os.path.basename(o), os.path.getsize(o))
