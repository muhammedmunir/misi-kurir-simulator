/**
 * Siaran langsung stesen radio Malaysia. Peranti pemain bersambung terus ke pelayan stesen; permainan tidak menyimpan
 * atau menyiarkan semula audionya. Nama sahaja dipaparkan, tanpa logo. Stesen yang meminta dikeluarkan dibuang di sini.
 */
export interface Stesen {
  id: string;
  nama: string;
  jenis: string;
  url: string;
}

const REVMA = "https://stream.rcs.revma.com/";
const TRITON = "https://playerservices.streamtheworld.com/api/livestream-redirect/";

export const STESEN: readonly Stesen[] = [
  { id: "era", nama: "ERA", jenis: "Lagu Melayu terkini", url: `${REVMA}gs7xxfmbv4uvv` },
  { id: "sinar", nama: "SINAR", jenis: "Lagu Melayu campuran", url: `${REVMA}azatk0tbv4uvv` },
  { id: "hot", nama: "Hot FM", jenis: "Lagu Melayu terkini", url: `${REVMA}drakdf8mtd3vv` },
  { id: "kool", nama: "Kool FM", jenis: "Lagu Melayu lama", url: `${REVMA}3930238mtd3vv` },
  { id: "suria", nama: "Suria", jenis: "Lagu Melayu", url: `${TRITON}SURIA_FM.mp3` },
  { id: "gegar", nama: "GEGAR", jenis: "Pantai Timur", url: `${REVMA}5k0z5ssbv4uvv` },
  { id: "manis", nama: "Manis FM", jenis: "Pantai Timur", url: `${REVMA}nzgauqq1v7zuv` },
  { id: "nasional", nama: "Nasional FM", jenis: "RTM", url: `${TRITON}NASIONAL_FMAAC_SC` },
  { id: "klasik", nama: "Radio Klasik", jenis: "RTM, lagu klasik", url: `${TRITON}RADIO_KLASIKAAC_SC` },
  { id: "ikim", nama: "IKIMfm", jenis: "Islam", url: `${REVMA}kz3pdu9wz2nwv` },
  { id: "hitz", nama: "HITZ", jenis: "Lagu Inggeris terkini", url: `${REVMA}488kt4sbv4uvv` },
  { id: "fly", nama: "Fly FM", jenis: "Lagu Inggeris terkini", url: `${REVMA}q17aka9mtd3vv` },
  { id: "mix", nama: "MIX", jenis: "Lagu Inggeris", url: `${REVMA}v5pq3htbv4uvv` },
  { id: "lite", nama: "LITE", jenis: "Lagu Inggeris santai", url: `${REVMA}bn4ex8sbv4uvv` },
  { id: "bfm", nama: "BFM 89.9", jenis: "Berita dan bual bicara", url: `${TRITON}BFM.mp3` },
  { id: "my", nama: "MY", jenis: "Lagu Cina", url: `${REVMA}hc3unrtbv4uvv` },
  { id: "melody", nama: "MELODY", jenis: "Lagu Cina", url: `${REVMA}2u1n6dtbv4uvv` },
  { id: "raaga", nama: "RAAGA", jenis: "Lagu Tamil", url: `${REVMA}1ut6qwtbv4uvv` },
  { id: "minnal", nama: "Minnal FM", jenis: "RTM, lagu Tamil", url: `${TRITON}MINNAL_FMAAC_SC` },
];

export const cariStesen = (id: string | null): Stesen | undefined => STESEN.find((s) => s.id === id);
