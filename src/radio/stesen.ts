/**
 * Siaran langsung stesen radio Malaysia. Peranti pemain bersambung terus ke pelayan stesen; permainan tidak menyimpan
 * atau menyiarkan semula audionya. Kadnya dilukis
 * sendiri (`kad-stesen.ts`), bukan logo sebenar. Stesen yang meminta dikeluarkan dibuang di sini.
 */
export type Motif = "irama" | "piring" | "ombak" | "suara" | "gerbang" | "jalur" | "kekisi" | "kolam";
export interface Stesen {
  id: string;
  nama: string;
  jenis: string;
  url: string;
  /** Nama pada kad. */
  pendek: string;
  motif: Motif;
  /** Latar, corak dan tulisan kad. */
  warna: readonly [string, string, string];
}

const REVMA = "https://stream.rcs.revma.com/";
const TRITON = "https://playerservices.streamtheworld.com/api/livestream-redirect/";

export const STESEN: readonly Stesen[] = [
  {
    id: "era",
    nama: "ERA",
    jenis: "Lagu Melayu terkini",
    url: `${REVMA}gs7xxfmbv4uvv`,
    pendek: "ERA",
    motif: "irama",
    warna: ["#1f2a63", "#ff8a4c", "#ffffff"],
  },
  {
    id: "sinar",
    nama: "SINAR",
    jenis: "Lagu Melayu campuran",
    url: `${REVMA}azatk0tbv4uvv`,
    pendek: "SINAR",
    motif: "irama",
    warna: ["#0f4a4f", "#ffd166", "#ffffff"],
  },
  {
    id: "hot",
    nama: "Hot FM",
    jenis: "Lagu Melayu terkini",
    url: `${REVMA}drakdf8mtd3vv`,
    pendek: "HOT",
    motif: "irama",
    warna: ["#5a1230", "#ff9f7a", "#ffffff"],
  },
  {
    id: "kool",
    nama: "Kool FM",
    jenis: "Lagu Melayu lama",
    url: `${REVMA}3930238mtd3vv`,
    pendek: "KOOL",
    motif: "piring",
    warna: ["#14364d", "#7fd1e8", "#ffffff"],
  },
  {
    id: "suria",
    nama: "Suria",
    jenis: "Lagu Melayu",
    url: `${TRITON}SURIA_FM.mp3`,
    pendek: "SURIA",
    motif: "irama",
    warna: ["#f2e3c2", "#b0502a", "#3a1a0c"],
  },
  {
    id: "gegar",
    nama: "GEGAR",
    jenis: "Pantai Timur",
    url: `${REVMA}5k0z5ssbv4uvv`,
    pendek: "GEGAR",
    motif: "ombak",
    warna: ["#0d3b66", "#8fd3c8", "#ffffff"],
  },
  {
    id: "manis",
    nama: "Manis FM",
    jenis: "Pantai Timur",
    url: `${REVMA}nzgauqq1v7zuv`,
    pendek: "MANIS",
    motif: "ombak",
    warna: ["#f4d9d0", "#a5405b", "#4a1326"],
  },
  {
    id: "nasional",
    nama: "Nasional FM",
    jenis: "RTM",
    url: `${TRITON}NASIONAL_FMAAC_SC`,
    pendek: "NAS",
    motif: "suara",
    warna: ["#22303a", "#e6b655", "#ffffff"],
  },
  {
    id: "klasik",
    nama: "Radio Klasik",
    jenis: "RTM, lagu klasik",
    url: `${TRITON}RADIO_KLASIKAAC_SC`,
    pendek: "KLASIK",
    motif: "piring",
    warna: ["#3b2a1e", "#d9a766", "#fff3df"],
  },
  {
    id: "ikim",
    nama: "IKIMfm",
    jenis: "Islam",
    url: `${REVMA}kz3pdu9wz2nwv`,
    pendek: "IKIM",
    motif: "gerbang",
    warna: ["#0f4030", "#a9d8b0", "#ffffff"],
  },
  {
    id: "hitz",
    nama: "HITZ",
    jenis: "Lagu Inggeris terkini",
    url: `${REVMA}488kt4sbv4uvv`,
    pendek: "HITZ",
    motif: "jalur",
    warna: ["#17181c", "#e7ea52", "#ffffff"],
  },
  {
    id: "fly",
    nama: "Fly FM",
    jenis: "Lagu Inggeris terkini",
    url: `${REVMA}q17aka9mtd3vv`,
    pendek: "FLY",
    motif: "jalur",
    warna: ["#d8ecf4", "#1d6f98", "#0c2c3e"],
  },
  {
    id: "mix",
    nama: "MIX",
    jenis: "Lagu Inggeris",
    url: `${REVMA}v5pq3htbv4uvv`,
    pendek: "MIX",
    motif: "jalur",
    warna: ["#3a2352", "#c9a4ee", "#ffffff"],
  },
  {
    id: "lite",
    nama: "LITE",
    jenis: "Lagu Inggeris santai",
    url: `${REVMA}bn4ex8sbv4uvv`,
    pendek: "LITE",
    motif: "ombak",
    warna: ["#eef0dc", "#6b8c55", "#26381b"],
  },
  {
    id: "bfm",
    nama: "BFM 89.9",
    jenis: "Berita dan bual bicara",
    url: `${TRITON}BFM.mp3`,
    pendek: "BFM",
    motif: "suara",
    warna: ["#e9e6df", "#8a2f23", "#241613"],
  },
  {
    id: "my",
    nama: "MY",
    jenis: "Lagu Cina",
    url: `${REVMA}hc3unrtbv4uvv`,
    pendek: "MY",
    motif: "kekisi",
    warna: ["#6b1a1d", "#f0b95a", "#ffffff"],
  },
  {
    id: "melody",
    nama: "MELODY",
    jenis: "Lagu Cina",
    url: `${REVMA}2u1n6dtbv4uvv`,
    pendek: "MELODY",
    motif: "kekisi",
    warna: ["#f1e2df", "#8c3a5e", "#3d1027"],
  },
  {
    id: "raaga",
    nama: "RAAGA",
    jenis: "Lagu Tamil",
    url: `${REVMA}1ut6qwtbv4uvv`,
    pendek: "RAAGA",
    motif: "kolam",
    warna: ["#4a1a4f", "#f2a65a", "#ffffff"],
  },
  {
    id: "minnal",
    nama: "Minnal FM",
    jenis: "RTM, lagu Tamil",
    url: `${TRITON}MINNAL_FMAAC_SC`,
    pendek: "MINNAL",
    motif: "kolam",
    warna: ["#103f47", "#f3cf6b", "#ffffff"],
  },
];

export const cariStesen = (id: string | null): Stesen | undefined => STESEN.find((s) => s.id === id);
