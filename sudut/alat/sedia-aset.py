"""Tukar langit 4k HDR kepada JPG yang boleh dinyahmampat semula dalam shader; salin versi 1k untuk pencahayaan."""
import shutil
import numpy as np
from PIL import Image

SUMBER = "assets-src/r1/polyhaven/hdri/evening_road_01_puresky_"
SASAR = "sudut/public/aset/langit/"


def rgbe(laluan):
    f = open(laluan, "rb")
    while f.readline().strip():
        pass
    r = f.readline().split()
    h, w = int(r[1]), int(r[3])
    b = f.read()
    o = np.zeros((h, w, 4), np.uint8)
    i = 0
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[i]
                i += 1
                if n > 128:
                    o[y, x : x + n - 128, c] = b[i]
                    i += 1
                    x += n - 128
                else:
                    o[y, x : x + n, c] = np.frombuffer(b, np.uint8, n, i)
                    i += n
                    x += n
    return o[..., :3].astype(np.float32) * np.exp2(o[..., 3].astype(np.float32) - 136)[..., None]


im = rgbe(SUMBER + "4k.hdr")
im = im[: im.shape[0] // 2 + 60]  # langit sahaja; bahagian bawah tidak pernah kelihatan
Image.fromarray(((im / (2 + im)) ** (1 / 2.2) * 255 + 0.5).astype("u1")).save(
    SASAR + "langit.jpg", quality=93, subsampling=0
)
shutil.copy(SUMBER + "1k.hdr", SASAR + "cahaya.hdr")
print(im.shape)
