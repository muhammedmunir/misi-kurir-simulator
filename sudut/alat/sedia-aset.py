"""Tukar langit HDR kepada JPG yang boleh dinyahmampat semula dalam shader.

langit.jpg dan cahaya.hdr ialah langit petang R1. langit-<waktu>.jpg digunakan oleh permainan (R2):
matahari dan bulan dalam foto dibuang kerana permainan melukisnya sendiri pada kedudukan yang bergerak.
Jalankan: python sudut/alat/sedia-aset.py [waktu ...]
"""
import os
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

SASAR = "public/aset/langit/"
R1 = "assets-src/r1/polyhaven/hdri/evening_road_01_puresky_"
R2 = "assets-src/r2/langit/{0}/{0}_"
LANGIT = {
    "pagi": R2.format("kloppenheim_06_puresky"),
    "siang": R2.format("kloofendal_48d_partly_cloudy_puresky"),
    "petang": R1,
    "malam": R2.format("qwantani_night_puresky"),
    "mendung": R2.format("overcast_soil_puresky"),
}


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


def mampat(im):
    return (((im / (2 + im)) ** (1 / 2.2)) * 255 + 0.5).astype("u1")


def buang_matahari(im):
    """Hadkan kecerahan di sekitar titik paling cerah kepada nilai langit di sekelilingnya."""
    h, w = im.shape[:2]
    luma = im @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    kecil = luma[: h // 16 * 16, : w // 16 * 16].reshape(h // 16, 16, w // 16, 16).mean((1, 3))
    ky, kx = np.unravel_index(kecil.argmax(), kecil.shape)
    lat = (0.5 - (np.arange(h) + 0.5) / 2048) * np.pi
    lon = (np.arange(w) + 0.5) / w * 2 * np.pi
    la, lo = lat[ky * 16 + 8], lon[kx * 16 + 8]
    kos = np.sin(lat)[:, None] * np.sin(la) + np.cos(lat)[:, None] * np.cos(la) * np.cos(lon - lo)[None]
    sudut = np.degrees(np.arccos(np.clip(kos, -1, 1)))
    gelang = np.median(luma[(sudut > 14) & (sudut < 22)])
    had = gelang * (1.15 + 0.9 * np.exp(-((sudut / 9) ** 2)))
    skala = np.minimum(1, had / np.maximum(luma, 1e-5))
    campur = np.clip((26 - sudut) / 12, 0, 1)
    return im * (1 + (skala - 1) * campur)[..., None], np.degrees(la), lo / (2 * np.pi)


def sedia(waktu):
    im = rgbe(LANGIT[waktu] + "4k.hdr")[: 1024 + 60]  # bahagian bawah ufuk tidak pernah kelihatan
    im, tinggi, u = buang_matahari(im)
    atas = im[:1000]
    im = im / np.median(atas @ np.array([0.2126, 0.7152, 0.0722], np.float32))  # kecerahan ditetapkan dalam permainan
    j = Image.fromarray(mampat(im)).resize((3072, 813), Image.LANCZOS)
    # Selepas menjana semula: mampatkan dengan sharp `jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })`.
    j.save(f"{SASAR}langit-{waktu}.jpg", quality=88, subsampling=0)
    return waktu, round(float(tinggi), 1), round(float(u), 3), os.path.getsize(f"{SASAR}langit-{waktu}.jpg") // 1024



def ringan():
    """Rupa ringan: awan-ringan.webp (R = tutupan awan, G = kecerahan) dan jalan_ringan.webp (R = aspal, G = turapan)."""
    y, cb, cr = Image.open(f"{SASAR}langit-siang.jpg").convert("YCbCr").split()
    # Warna JPEG berpetak 8 piksel; kaburkan warna sahaja supaya tepi awan kekal tajam.
    licin = Image.merge("YCbCr", (y.filter(ImageFilter.GaussianBlur(1.2)), *(c.filter(ImageFilter.GaussianBlur(7)) for c in (cb, cr))))
    rgb = np.asarray(licin.convert("RGB")).astype(float) / 255
    t = np.clip((rgb[..., 0] / np.maximum(rgb[..., 2], 0.01) - 0.6) / 0.32, 0, 1)
    tutup = t * t * (3 - 2 * t)
    awan = np.dstack([tutup, rgb[..., 0], rgb[..., 0]]) * 255
    Image.fromarray(awan.astype("uint8")).resize((2048, 542), Image.LANCZOS).save(f"{SASAR}awan-ringan.webp", quality=80)

    def butir(nama):
        a = np.asarray(Image.open(f"public/aset/tex/{nama}_Diffuse.webp").convert("L").resize((512, 512), Image.LANCZOS)).astype(float)
        tiga = Image.fromarray(np.tile(a, (3, 3)).astype("uint8")).filter(ImageFilter.GaussianBlur(40))
        d = a - np.asarray(tiga).astype(float)[512:1024, 512:1024]
        return np.clip(128 + d * (34 / d.std()), 0, 255).astype("uint8")

    aspal, turapan = butir("asphalt_02"), butir("concrete_pavement")
    Image.fromarray(np.dstack([aspal, turapan, np.full_like(aspal, 128)])).save("public/aset/tex/jalan_ringan.webp", quality=70)


if __name__ == "__main__":
    pilih = sys.argv[1:] or [*LANGIT, "r1", "ringan"]
    if "ringan" in pilih:
        pilih.remove("ringan")
        ringan()
    if "r1" in pilih:
        pilih.remove("r1")
        im = rgbe(R1 + "4k.hdr")
        Image.fromarray(mampat(im[: im.shape[0] // 2 + 60])).save("sudut/aset/langit/langit.jpg", quality=93, subsampling=0)
        shutil.copy(R1 + "1k.hdr", "sudut/aset/langit/cahaya.hdr")
    with ProcessPoolExecutor(5) as p:
        for r in p.map(sedia, pilih):
            print(*r, "KB")
