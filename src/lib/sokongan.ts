/** Alamat halaman sokongan pemilik (contohnya Ko-fi). Pautan tersorok selagi alamat HTTPS yang sah belum ditetapkan. */
export function alamatSokongan(nilai: string | undefined = import.meta.env.VITE_SOKONGAN_URL): string | null {
  try {
    const url = new URL(nilai ?? "");
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
