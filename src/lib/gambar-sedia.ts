import { assetUrl } from "./asset-url";

/**
 * Gambar yang dimuat di skrin pembuka dan dipaparkan kemudian. Ia dipegang sebagai blob kerana pelayar boleh
 * menyemak semula fail asal dengan pelayan apabila gambar itu pertama kali dilukis.
 */
const sedia = new Map<string, string>();
const kunci = (laluan: string) => laluan.replace(/^\/+/, "");

/** Tidak pernah gagal: gambar yang tidak dapat dimuat dipaparkan daripada alamat asalnya. */
export async function sediaGambar(laluan: string): Promise<void> {
  if (sedia.has(kunci(laluan))) return;
  try {
    const jawapan = await fetch(assetUrl(laluan));
    if (jawapan.ok) sedia.set(kunci(laluan), URL.createObjectURL(await jawapan.blob()));
  } catch {
    // Alamat asal digunakan.
  }
}

export const alamatGambar = (laluan: string) => sedia.get(kunci(laluan)) ?? assetUrl(laluan);
