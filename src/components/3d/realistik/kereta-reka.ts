/** Reka bentuk kereta yang dilukis dengan kod. Semua ukuran dalam meter; +z ke hadapan, +x ke kiri. */
import type { P2, Profil } from "./kereta-bentuk";

export interface RekaKereta {
  badan: Profil;
  /** Ruang penumpang: cermin, tiang dan bumbung. */
  rumah: Profil;
  /** Ruang di antara tayar dan bibir lengkung roda, dan bahan bibirnya. */
  celahRoda: number;
  bibir: "cat" | "plastik";
  /** Plastik hitam di bawah ketinggian ini. */
  kaki: number;
  /** Lantai kabin dibuka di antara dua z ini; selebihnya ialah papan di bawah cermin depan dan belakang. */
  ruang: P2;
  /** [x, y]. */
  cerminDepan: readonly P2[];
  cerminBelakang: readonly P2[];
  /** [z, y]. Bingkai hitam yang mengelilingi semua tingkap sebelah sisi. */
  bingkai?: readonly P2[];
  tingkap: readonly (readonly P2[])[];
  /** [z, y]. Pintu pertama berpusing apabila pemandu masuk. */
  pintu: readonly (readonly P2[])[];
  pemegang: readonly P2[];
  /** [x, z]. */
  bonet: readonly P2[];
  /** [x, y] penutup belakang pada muka belakang; `butAtas` ialah bahagiannya di atas badan [x, z]. */
  but: readonly P2[];
  butAtas?: readonly P2[];
  lampu: {
    muka: readonly P2[];
    /** Hujung lampu di sisi: [y, z]. */
    hujung: readonly P2[];
    /** [x, y, jejari]. */
    mentol: readonly (readonly [number, number, number])[];
    isyarat?: readonly P2[];
    /** Jalur terang di sepanjang bawah lampu: garis atasnya [x, y], dari tengah ke luar. */
    jalur?: readonly P2[];
  };
  ekor: {
    muka: readonly P2[];
    hujung: readonly P2[];
    putih: readonly P2[];
    jingga?: readonly P2[];
  };
  /** Gril: garis luar [x, y], aras bilah, dan bahan bilahnya. */
  gril: { muka: readonly P2[]; bilah: readonly number[]; bahan: string; tinggi: number }[];
  kabus?: readonly [number, number, number];
  belakang: {
    /** Lekuk plat nombor: [separuh lebar, bawah, atas]. */
    plat: readonly [number, number, number];
    /** Tengah plat, apabila ia berada pada satu daun pintu sahaja. */
    platX?: number;
    krom?: boolean;
    /** Plastik bawah bampar: [separuh lebar, atas]. */
    diffuser: P2;
    /** Pusat pemantul: [x, y]. */
    pemantul: P2;
  };
  /** Pusat penutup minyak di sebelah kiri: [z, y]; sepadan dengan `tangki` dalam `player/aksi-stesen.ts`. */
  minyak: P2;
  /** Garis bampar di sisi: [z, y] dari lengkung roda ke lampu. */
  bampar: readonly (readonly P2[])[];
  /** Jalur pelindung sisi: [z, y]. */
  pelindung?: readonly (readonly P2[])[];
  cermin: "cat" | "plastik";
  /** Rel bumbung: [z mula, z akhir]. */
  rel?: P2;
  /** Lencana di hadapan: aras y. */
  lencana: number;
  rim: {
    bilang: number;
    cabang: boolean;
    bahan: string;
    keluli?: boolean;
    lebar?: number /** Dua tayar sebelah-menyebelah di belakang. */;
    ganda?: boolean;
  };
  /** Jalur krom di bawah tingkap. */
  krom?: boolean;
  /** Lori: casis dan katil terbuka menggantikan bahagian belakang badan. */
  katil?: boolean;
}

const sedan: RekaKereta = {
  badan: {
    pusat: 0.1,
    bawah: 0.19,
    depan: [
      [0.18, 2.1],
      [0.25, 2.2],
      [0.36, 2.245],
      [0.47, 2.25],
      [0.58, 2.23],
      [0.68, 2.18],
      [0.78, 2.1],
    ],
    belakang: [
      [0.18, -2.12],
      [0.28, -2.21],
      [0.45, -2.25],
      [0.58, -2.245],
      [0.68, -2.21],
      [0.86, -2.175],
      [1, -2.13],
    ],
    lebar: [
      [0.18, 0.8],
      [0.26, 0.845],
      [0.45, 0.872],
      [0.62, 0.879],
      [0.75, 0.876],
      [0.97, 0.85],
    ],
    kuasa: [4.4, 5],
    atas: [
      [2.2, 0.7],
      [1.95, 0.752],
      [1.4, 0.855],
      [0.95, 0.91],
      [0, 0.935],
      [-1, 0.958],
      [-1.8, 0.972],
      [-2.15, 0.965],
    ],
    bulat: 0.055,
    lipat: {
      garis: [
        [2.2, 0.6],
        [1.4, 0.72],
        [0, 0.745],
        [-1.3, 0.79],
        [-2.2, 0.83],
      ],
      dalam: 0.014,
    },
    bonjol: [
      [2.2, 0],
      [1.75, 0.045],
      [1.2, 0.055],
      [0.9, 0.03],
      [0.6, 0],
      [-1.2, 0],
      [-1.6, 0.028],
      [-1.95, 0.03],
      [-2.16, 0.004],
    ],
    rabung: {
      garis: [
        [2.1, 0.34],
        [1, 0.56],
      ],
      tinggi: [
        [2.15, 0],
        [1.7, 0.009],
        [1.1, 0.009],
        [0.9, 0],
      ],
      lebar: 0.07,
    },
  },
  rumah: {
    pusat: -0.25,
    bawah: 0.9,
    depan: [
      [0.9, 1.3],
      [0.96, 1.2],
      [1.15, 0.86],
      [1.3, 0.585],
      [1.36, 0.46],
    ],
    belakang: [
      [0.9, -1.84],
      [0.98, -1.74],
      [1.15, -1.45],
      [1.28, -1.2],
      [1.36, -1],
    ],
    lebar: [
      [0.9, 0.812],
      [0.96, 0.8],
      [1.15, 0.737],
      [1.3, 0.668],
      [1.38, 0.62],
    ],
    kuasa: [3, 3.1],
    atas: [
      [0.5, 1.335],
      [0, 1.36],
      [-0.5, 1.36],
      [-1.1, 1.325],
    ],
    bulat: 0.05,
    bonjol: [
      [0.52, 0],
      [0.25, 0.035],
      [-0.3, 0.05],
      [-0.85, 0.035],
      [-1.12, 0],
    ],
  },
  celahRoda: 0.05,
  bibir: "cat",
  kaki: 0.245,
  ruang: [1.1, -1.12],
  cerminDepan: [
    [-0.9, 0.98],
    [0.665, 0.98],
    [0.612, 1.15],
    [0.543, 1.318],
    [-0.9, 1.318],
  ],
  cerminBelakang: [
    [-0.9, 1],
    [0.6, 1],
    [0.52, 1.295],
    [-0.9, 1.295],
  ],
  bingkai: [
    [0.815, 0.952],
    [0.595, 1.12],
    [0.345, 1.285],
    [0.175, 1.318],
    [-0.15, 1.33],
    [-0.5, 1.322],
    [-0.8, 1.275],
    [-1.02, 1.17],
    [-1.2, 1.02],
    [-1.17, 0.978],
    [-0.3, 0.962],
  ],
  tingkap: [
    [
      [0.722, 0.975],
      [0.55, 1.118],
      [0.332, 1.268],
      [0.17, 1.3],
      [-0.145, 1.311],
      [-0.145, 0.98],
    ],
    [
      [-0.225, 0.982],
      [-0.225, 1.31],
      [-0.5, 1.303],
      [-0.77, 1.26],
      [-0.83, 1.228],
      [-0.83, 0.992],
    ],
    [
      [-0.865, 0.994],
      [-0.865, 1.208],
      [-1, 1.148],
      [-1.145, 1.022],
      [-1.13, 0.998],
    ],
  ],
  pintu: [
    [
      [0.94, 0.27],
      [0.945, 0.6],
      [0.925, 0.86],
      [0.86, 0.95],
      [0.62, 1.13],
      [0.355, 1.305],
      [0.16, 1.336],
      [-0.185, 1.348],
      [-0.185, 0.27],
    ],
    [
      [-0.185, 0.27],
      [-0.185, 1.348],
      [-0.5, 1.34],
      [-0.8, 1.292],
      [-0.9, 1.25],
      [-1.02, 0.95],
      [-1, 0.8],
      [-0.9, 0.64],
      [-0.82, 0.45],
      [-0.8, 0.27],
    ],
  ],
  pemegang: [
    [-0.055, 0.845],
    [-0.86, 0.872],
  ],
  bonet: [
    [-1, 1.05],
    [0.7, 1],
    [0.725, 1.4],
    [0.66, 1.78],
    [0.5, 2.02],
    [0.3, 2.105],
    [-1, 2.14],
  ],
  but: [
    [-1, 0.63],
    [0.5, 0.63],
    [0.56, 0.72],
    [0.6, 0.9],
    [0.62, 1.1],
    [-1, 1.1],
  ],
  butAtas: [
    [-1, -1.64],
    [0.6, -1.52],
    [0.625, -2.3],
    [-1, -2.3],
  ],
  lampu: {
    muka: [
      [0.385, 0.578],
      [0.4, 0.655],
      [0.62, 0.7],
      [1, 0.762],
      [1, 0.66],
      [0.72, 0.598],
      [0.55, 0.57],
    ],
    hujung: [
      [0.58, 1.93],
      [0.68, 1.84],
      [0.76, 1.72],
    ],
    mentol: [
      [0.492, 0.617, 0.034],
      [0.612, 0.64, 0.034],
    ],
    jalur: [
      [0.3, 0.598],
      [0.55, 0.586],
      [0.72, 0.614],
      [1, 0.682],
    ],
    isyarat: [
      [0.7, 0.65],
      [0.7, 0.71],
      [1, 0.76],
      [1, 0.68],
    ],
  },
  ekor: {
    muka: [
      [0.375, 0.765],
      [0.4, 0.868],
      [0.66, 0.9],
      [1, 0.922],
      [1, 0.775],
      [0.68, 0.742],
    ],
    hujung: [
      [0.72, -2],
      [0.82, -1.88],
      [0.95, -1.8],
    ],
    putih: [
      [0.43, 0.79],
      [0.43, 0.822],
      [0.57, 0.827],
      [0.57, 0.778],
    ],
    jingga: [
      [0.6, 0.776],
      [0.6, 0.828],
      [0.9, 0.845],
      [0.9, 0.79],
    ],
  },
  gril: [
    {
      muka: [
        [-1, 0.545],
        [0.25, 0.545],
        [0.325, 0.6],
        [0.345, 0.664],
        [-1, 0.672],
      ],
      bilah: [0.572, 0.604, 0.636],
      bahan: "kromGelap",
      tinggi: 0.008,
    },
    {
      muka: [
        [-1, 0.27],
        [0.56, 0.27],
        [0.48, 0.375],
        [-1, 0.375],
      ],
      bilah: [0.3, 0.335],
      bahan: "plastik",
      tinggi: 0.009,
    },
  ],
  kabus: [0.645, 0.345, 0.033],
  bampar: [
    [
      [1.5, 0.566],
      [1.88, 0.566],
      [2.4, 0.56],
    ],
    [
      [-1.4, 0.655],
      [-1.75, 0.672],
      [-2, 0.69],
      [-2.4, 0.69],
    ],
  ],
  belakang: { plat: [0.33, 0.655, 0.8], krom: true, diffuser: [0.64, 0.325], pemantul: [0.66, 0.4] },
  minyak: [-1.26, 0.84],
  cermin: "cat",
  lencana: 0.612,
  rim: { bilang: 5, cabang: true, bahan: "rim" },
  krom: true,
};

const hatchback: RekaKereta = {
  badan: {
    pusat: 0.05,
    bawah: 0.19,
    depan: [
      [0.18, 1.85],
      [0.25, 1.94],
      [0.38, 1.985],
      [0.5, 1.995],
      [0.62, 1.975],
      [0.72, 1.925],
      [0.84, 1.84],
    ],
    belakang: [
      [0.18, -1.86],
      [0.28, -1.95],
      [0.45, -1.99],
      [0.58, -1.985],
      [0.68, -1.95],
      [0.95, -1.915],
      [1.05, -1.9],
    ],
    lebar: [
      [0.18, 0.79],
      [0.27, 0.835],
      [0.45, 0.86],
      [0.62, 0.867],
      [0.78, 0.862],
      [1, 0.838],
    ],
    kuasa: [4.2, 5.5],
    atas: [
      [1.95, 0.75],
      [1.7, 0.81],
      [1.2, 0.905],
      [0.75, 0.95],
      [0, 0.97],
      [-1, 0.992],
      [-1.9, 1.005],
    ],
    bulat: 0.055,
    lipat: {
      garis: [
        [2, 0.64],
        [1.2, 0.75],
        [0, 0.775],
        [-1.2, 0.83],
        [-2, 0.87],
      ],
      dalam: 0.015,
    },
    bonjol: [
      [1.95, 0],
      [1.55, 0.05],
      [1.05, 0.06],
      [0.75, 0.03],
      [0.5, 0],
      [-1.9, 0],
    ],
    rabung: {
      garis: [
        [1.9, 0.36],
        [0.9, 0.55],
      ],
      tinggi: [
        [1.92, 0],
        [1.5, 0.009],
        [1, 0.009],
        [0.8, 0],
      ],
      lebar: 0.07,
    },
  },
  rumah: {
    pusat: -0.35,
    bawah: 0.93,
    depan: [
      [0.93, 1.14],
      [1, 1.02],
      [1.2, 0.64],
      [1.33, 0.385],
      [1.39, 0.25],
    ],
    belakang: [
      [0.93, -1.9],
      [1, -1.88],
      [1.2, -1.79],
      [1.33, -1.7],
      [1.4, -1.63],
    ],
    lebar: [
      [0.93, 0.802],
      [1, 0.79],
      [1.2, 0.724],
      [1.33, 0.665],
      [1.4, 0.625],
    ],
    kuasa: [3, 4.6],
    atas: [
      [0.35, 1.355],
      [-0.2, 1.382],
      [-0.9, 1.382],
      [-1.65, 1.36],
    ],
    bulat: 0.05,
    bonjol: [
      [0.34, 0],
      [0.05, 0.034],
      [-0.5, 0.045],
      [-1.3, 0.034],
      [-1.66, 0.01],
    ],
  },
  celahRoda: 0.05,
  bibir: "cat",
  kaki: 0.25,
  ruang: [0.93, -1.35],
  cerminDepan: [
    [-0.9, 1.02],
    [0.64, 1.02],
    [0.585, 1.18],
    [0.52, 1.338],
    [-0.9, 1.338],
  ],
  cerminBelakang: [
    [-0.9, 1.06],
    [0.62, 1.06],
    [0.545, 1.3],
    [-0.9, 1.305],
  ],
  bingkai: [
    [0.7, 0.985],
    [0.47, 1.15],
    [0.2, 1.305],
    [0.05, 1.34],
    [-0.3, 1.352],
    [-0.75, 1.342],
    [-1.05, 1.31],
    [-1.3, 1.225],
    [-1.46, 1.1],
    [-1.42, 1.045],
    [-1, 1.008],
    [-0.3, 0.994],
  ],
  tingkap: [
    [
      [0.6, 1.006],
      [0.415, 1.148],
      [0.18, 1.288],
      [0.04, 1.321],
      [-0.25, 1.333],
      [-0.25, 1.012],
    ],
    [
      [-0.33, 1.014],
      [-0.33, 1.333],
      [-0.75, 1.323],
      [-0.96, 1.302],
      [-0.96, 1.028],
    ],
    [
      [-0.995, 1.03],
      [-0.995, 1.296],
      [-1.06, 1.288],
      [-1.28, 1.208],
      [-1.415, 1.1],
      [-1.395, 1.064],
    ],
  ],
  pintu: [
    [
      [0.745, 0.27],
      [0.75, 0.6],
      [0.745, 0.88],
      [0.7, 0.985],
      [0.5, 1.155],
      [0.22, 1.325],
      [0.05, 1.358],
      [-0.29, 1.37],
      [-0.29, 0.27],
    ],
    [
      [-0.29, 0.27],
      [-0.29, 1.37],
      [-0.75, 1.36],
      [-0.975, 1.335],
      [-1.06, 1],
      [-1.04, 0.84],
      [-0.94, 0.68],
      [-0.875, 0.48],
      [-0.86, 0.27],
    ],
  ],
  pemegang: [
    [-0.16, 0.872],
    [-0.9, 0.902],
  ],
  bonet: [
    [-1, 0.86],
    [0.69, 0.82],
    [0.705, 1.2],
    [0.64, 1.55],
    [0.5, 1.765],
    [0.3, 1.86],
    [-1, 1.9],
  ],
  but: [
    [-1, 0.6],
    [0.56, 0.6],
    [0.6, 0.72],
    [0.615, 0.95],
    [0.6, 1.5],
    [-1, 1.5],
  ],
  lampu: {
    muka: [
      [0.375, 0.632],
      [0.4, 0.7],
      [0.62, 0.752],
      [1, 0.84],
      [1, 0.73],
      [0.7, 0.645],
      [0.54, 0.62],
    ],
    hujung: [
      [0.62, 1.68],
      [0.72, 1.57],
      [0.82, 1.43],
    ],
    mentol: [
      [0.487, 0.666, 0.035],
      [0.605, 0.69, 0.035],
    ],
    jalur: [
      [0.3, 0.65],
      [0.54, 0.636],
      [0.7, 0.661],
      [1, 0.752],
    ],
    isyarat: [
      [0.69, 0.7],
      [0.69, 0.765],
      [1, 0.83],
      [1, 0.75],
    ],
  },
  ekor: {
    muka: [
      [0.5, 0.77],
      [0.535, 0.935],
      [0.68, 0.965],
      [1, 0.968],
      [1, 0.745],
      [0.68, 0.735],
    ],
    hujung: [
      [0.72, -1.78],
      [0.86, -1.7],
      [1, -1.62],
    ],
    putih: [
      [0.56, 0.79],
      [0.566, 0.835],
      [0.7, 0.84],
      [0.7, 0.775],
    ],
    jingga: [
      [0.572, 0.85],
      [0.578, 0.9],
      [0.9, 0.92],
      [0.9, 0.86],
    ],
  },
  gril: [
    {
      muka: [
        [-1, 0.612],
        [0.3, 0.612],
        [0.34, 0.65],
        [0.355, 0.692],
        [-1, 0.702],
      ],
      bilah: [0.64, 0.672],
      bahan: "kromGelap",
      tinggi: 0.008,
    },
    {
      muka: [
        [-1, 0.27],
        [0.6, 0.27],
        [0.5, 0.41],
        [-1, 0.41],
      ],
      bilah: [0.3, 0.335, 0.37],
      bahan: "plastik",
      tinggi: 0.009,
    },
  ],
  kabus: [0.655, 0.37, 0.033],
  bampar: [
    [
      [1.3, 0.612],
      [1.68, 0.612],
      [2.2, 0.606],
    ],
    [
      [-1.45, 0.66],
      [-1.75, 0.72],
      [-1.9, 0.74],
      [-2.2, 0.74],
    ],
  ],
  belakang: { plat: [0.33, 0.72, 0.87], krom: true, diffuser: [0.66, 0.34], pemantul: [0.66, 0.42] },
  minyak: [-1.26, 0.84],
  cermin: "cat",
  lencana: 0.655,
  rim: { bilang: 7, cabang: false, bahan: "rim" },
};

const van: RekaKereta = {
  badan: {
    pusat: 0,
    bawah: 0.2,
    depan: [
      [0.18, 2.28],
      [0.28, 2.355],
      [0.42, 2.39],
      [0.6, 2.385],
      [0.8, 2.33],
      [0.95, 2.25],
      [1.1, 2.13],
    ],
    belakang: [
      [0.18, -2.3],
      [0.3, -2.375],
      [0.48, -2.385],
      [0.56, -2.37],
      [0.62, -2.35],
      [1.12, -2.335],
    ],
    lebar: [
      [0.18, 0.865],
      [0.3, 0.912],
      [0.5, 0.932],
      [0.8, 0.937],
      [1.12, 0.928],
    ],
    kuasa: [4.6, 14],
    atas: [
      [2.28, 0.92],
      [2.05, 0.99],
      [1.7, 1.075],
      [1.4, 1.105],
      [0, 1.118],
      [-2.4, 1.118],
    ],
    bulat: [
      [1.75, 0.07],
      [1.3, 0.016],
    ],
    lipat: {
      garis: [
        [2.3, 0.72],
        [1.6, 0.86],
        [0.6, 0.9],
        [-2.4, 0.9],
      ],
      dalam: 0.006,
    },
    bonjol: [
      [2.28, 0],
      [1.95, 0.05],
      [1.65, 0.05],
      [1.35, 0.015],
      [1.1, 0],
      [-2.4, 0],
    ],
    rabung: {
      garis: [
        [2.2, 0.42],
        [1.5, 0.6],
      ],
      tinggi: [
        [2.25, 0],
        [1.95, 0.01],
        [1.6, 0.008],
        [1.45, 0],
      ],
      lebar: 0.08,
    },
  },
  rumah: {
    pusat: -0.1,
    bawah: 1.07,
    depan: [
      [1.07, 1.745],
      [1.15, 1.66],
      [1.4, 1.4],
      [1.65, 1.13],
      [1.8, 0.94],
      [1.95, 0.7],
    ],
    belakang: [
      [1.07, -2.325],
      [1.6, -2.31],
      [1.95, -2.26],
    ],
    lebar: [
      [1.07, 0.923],
      [1.12, 0.921],
      [1.3, 0.908],
      [1.6, 0.874],
      [1.8, 0.84],
      [1.97, 0.79],
    ],
    kuasa: [3.8, 12],
    atas: [
      [0.85, 1.86],
      [0.4, 1.93],
      [0, 1.95],
      [-2.3, 1.95],
    ],
    bulat: 0.1,
    bonjol: [
      [0.85, 0],
      [0.4, 0.045],
      [-0.1, 0.07],
      [-1.8, 0.065],
      [-2.28, 0.02],
    ],
  },
  celahRoda: 0.055,
  bibir: "plastik",
  kaki: 0.27,
  ruang: [1.5, -2.5],
  cerminDepan: [
    [-0.9, 1.16],
    [0.73, 1.16],
    [0.698, 1.4],
    [0.648, 1.668],
    [-0.9, 1.668],
  ],
  cerminBelakang: [
    [0.045, 1.24],
    [0.62, 1.24],
    [0.6, 1.68],
    [0.045, 1.68],
  ],
  tingkap: [
    [
      [0.72, 1.19],
      [0.72, 1.655],
      [0.925, 1.655],
      [1.135, 1.43],
      [1.35, 1.18],
      [1.33, 1.15],
      [1.05, 1.165],
    ],
  ],
  pintu: [
    [
      [1.19, 0.3],
      [1.25, 0.55],
      [1.36, 0.72],
      [1.46, 0.85],
      [1.49, 1.1],
      [1.22, 1.44],
      [0.96, 1.71],
      [0.655, 1.71],
      [0.655, 0.3],
    ],
    [
      [0.55, 0.3],
      [0.55, 1.79],
      [-0.5, 1.79],
      [-0.5, 0.3],
    ],
  ],
  pemegang: [
    [0.79, 1.005],
    [0.42, 1.005],
  ],
  bonet: [
    [-1, 1.56],
    [0.76, 1.5],
    [0.77, 1.75],
    [0.66, 2.02],
    [0.45, 2.17],
    [-1, 2.215],
  ],
  but: [
    [-1, 0.62],
    [0.765, 0.62],
    [0.75, 1.84],
    [-1, 1.84],
  ],
  lampu: {
    muka: [
      [0.47, 0.68],
      [0.5, 0.8],
      [0.66, 0.9],
      [1, 0.965],
      [1, 0.72],
      [0.7, 0.655],
    ],
    hujung: [
      [0.66, 2.02],
      [0.8, 1.93],
      [0.95, 1.84],
    ],
    mentol: [
      [0.585, 0.745, 0.046],
      [0.7, 0.81, 0.04],
    ],
    jalur: [
      [0.4, 0.71],
      [0.7, 0.675],
      [1, 0.742],
    ],
    isyarat: [
      [0.76, 0.8],
      [0.76, 0.9],
      [1, 0.95],
      [1, 0.82],
    ],
  },
  ekor: {
    muka: [
      [0.79, 0.66],
      [0.788, 1.06],
      [1, 1.06],
      [1, 0.66],
    ],
    hujung: [
      [0.6, -2.22],
      [1.3, -2.22],
    ],
    putih: [
      [0.812, 0.685],
      [0.812, 0.77],
      [1, 0.77],
      [1, 0.685],
    ],
    jingga: [
      [0.812, 0.785],
      [0.812, 0.875],
      [1, 0.875],
      [1, 0.785],
    ],
  },
  gril: [
    {
      muka: [
        [-1, 0.665],
        [0.39, 0.665],
        [0.42, 0.72],
        [0.425, 0.8],
        [-1, 0.815],
      ],
      bilah: [0.695, 0.74, 0.785],
      bahan: "kromGelap",
      tinggi: 0.01,
    },
    {
      muka: [
        [-1, 0.33],
        [0.55, 0.33],
        [0.5, 0.46],
        [-1, 0.46],
      ],
      bilah: [0.362, 0.395, 0.428],
      bahan: "celah",
      tinggi: 0.008,
    },
  ],
  kabus: [0.72, 0.44, 0.036],
  bampar: [],
  pelindung: [
    [
      [1.22, 0.52],
      [1.22, 0.6],
      [-1.11, 0.6],
      [-1.11, 0.52],
    ],
    [
      [-1.87, 0.52],
      [-1.87, 0.6],
      [-2.27, 0.6],
      [-2.27, 0.52],
    ],
  ],
  belakang: { plat: [0.33, 0.68, 0.84], platX: 0.38, diffuser: [0.5, 0.3], pemantul: [0.66, 0.45] },
  minyak: [-1.42, 1.02],
  cermin: "plastik",
  lencana: 0.742,
  rim: { bilang: 10, cabang: false, bahan: "rim", keluli: true },
};

/** Skala seluruh resipi: lebar, tinggi (selepas dinaikkan `naik` meter) dan panjang. */
function skala(r: RekaKereta, kx: number, ky: number, kz: number, naik: number): RekaKereta {
  const x = (v: number) => v * kx;
  const y = (v: number) => v * ky + naik;
  const z = (v: number) => v * kz;
  const h = (v: number) => v * ky;
  type Paksi = (v: number) => number;
  const t = (p: readonly P2[], a: Paksi, b: Paksi) => p.map(([m, n]): P2 => [a(m), b(n)]);
  const profil = (p: Profil): Profil => ({
    ...p,
    pusat: z(p.pusat),
    bawah: y(p.bawah),
    depan: t(p.depan, y, z),
    belakang: t(p.belakang, y, z),
    lebar: t(p.lebar, y, x),
    atas: t(p.atas, z, y),
    bulat: typeof p.bulat === "number" ? p.bulat : t(p.bulat, z, h),
    bonjol: t(p.bonjol, z, h),
    ...(p.lipat && { lipat: { ...p.lipat, garis: t(p.lipat.garis, z, y) } }),
    ...(p.rabung && { rabung: { ...p.rabung, garis: t(p.rabung.garis, z, x), tinggi: t(p.rabung.tinggi, z, h) } }),
  });
  const { lampu, ekor, belakang } = r;
  return {
    ...r,
    badan: profil(r.badan),
    rumah: profil(r.rumah),
    kaki: y(r.kaki),
    ruang: [z(r.ruang[0]), z(r.ruang[1])],
    cerminDepan: t(r.cerminDepan, x, y),
    cerminBelakang: t(r.cerminBelakang, x, y),
    bingkai: r.bingkai && t(r.bingkai, z, y),
    tingkap: r.tingkap.map((p) => t(p, z, y)),
    pintu: r.pintu.map((p) => t(p, z, y)),
    pemegang: t(r.pemegang, z, y),
    bonet: t(r.bonet, x, z),
    but: t(r.but, x, y),
    butAtas: r.butAtas && t(r.butAtas, x, z),
    lampu: {
      muka: t(lampu.muka, x, y),
      hujung: t(lampu.hujung, y, z),
      mentol: lampu.mentol.map(([a, b, j]) => [x(a), y(b), j * 1.1] as const),
      isyarat: lampu.isyarat && t(lampu.isyarat, x, y),
      jalur: lampu.jalur && t(lampu.jalur, x, y),
    },
    ekor: {
      muka: t(ekor.muka, x, y),
      hujung: t(ekor.hujung, y, z),
      putih: t(ekor.putih, x, y),
      jingga: ekor.jingga && t(ekor.jingga, x, y),
    },
    gril: r.gril.map((g) => ({ ...g, muka: t(g.muka, x, y), bilah: g.bilah.map(y) })),
    kabus: r.kabus && [x(r.kabus[0]), y(r.kabus[1]), r.kabus[2]],
    belakang: {
      ...belakang,
      plat: [belakang.plat[0], y(belakang.plat[1]), y(belakang.plat[2])],
      diffuser: [x(belakang.diffuser[0]), y(belakang.diffuser[1])],
      pemantul: [x(belakang.pemantul[0]), y(belakang.pemantul[1])],
    },
    minyak: [z(r.minyak[0]), y(r.minyak[1])],
    bampar: r.bampar.map((p) => t(p, z, y)),
    pelindung: r.pelindung?.map((p) => t(p, z, y)),
    lencana: y(r.lencana),
  };
}

/**
 * Lori kabin hadapan. Kabinnya ialah badan dan rumah yang pendek; casis dan katilnya dalam `kereta-katil.ts`, jadi medan
 * belakang yang diwarisi daripada van tidak dipakai.
 */
const lori: RekaKereta = {
  ...van,
  katil: true,
  badan: {
    pusat: 2.25,
    bawah: 0.5,
    depan: [
      [0.5, 3.13],
      [0.8, 3.15],
      [1.1, 3.14],
      [1.3, 3.115],
      [1.42, 3.085],
    ],
    belakang: [
      [0.5, 1.5],
      [1.42, 1.48],
    ],
    lebar: [
      [0.5, 0.972],
      [0.75, 0.995],
      [1.15, 1.005],
      [1.42, 1],
    ],
    kuasa: [7, 16],
    atas: [[2.25, 1.42]],
    bulat: 0.016,
    lipat: {
      garis: [
        [3.1, 1.08],
        [1.4, 1.08],
      ],
      dalam: 0.008,
    },
    bonjol: [[2.25, 0]],
  },
  rumah: {
    pusat: 2.15,
    bawah: 1.38,
    depan: [
      [1.38, 3.09],
      [1.5, 3.045],
      [1.9, 2.885],
      [2.2, 2.755],
      [2.35, 2.66],
    ],
    belakang: [
      [1.38, 1.485],
      [2, 1.5],
      [2.35, 1.54],
    ],
    lebar: [
      [1.38, 0.997],
      [1.5, 0.992],
      [1.9, 0.962],
      [2.2, 0.93],
      [2.35, 0.9],
    ],
    kuasa: [7, 14],
    atas: [
      [2.66, 2.3],
      [2.3, 2.345],
      [1.5, 2.345],
    ],
    bulat: 0.09,
    bonjol: [
      [2.66, 0],
      [2.3, 0.03],
      [1.7, 0.035],
      [1.5, 0.01],
    ],
  },
  celahRoda: 0.06,
  bibir: "cat",
  kaki: 0.5,
  ruang: [2.93, 1.3],
  cerminDepan: [
    [-0.9, 1.46],
    [0.885, 1.46],
    [0.865, 1.8],
    [0.815, 2.2],
    [-0.9, 2.2],
  ],
  cerminBelakang: [
    [-0.9, 1.72],
    [0.6, 1.72],
    [0.58, 2.12],
    [-0.9, 2.12],
  ],
  tingkap: [
    [
      [1.8, 1.5],
      [1.8, 2.19],
      [2.665, 2.19],
      [2.8, 1.84],
      [2.915, 1.52],
      [2.895, 1.47],
      [2.6, 1.47],
    ],
  ],
  pintu: [
    [
      [2.9, 0.95],
      [2.95, 1.1],
      [2.95, 1.5],
      [2.7, 2.25],
      [1.72, 2.25],
      [1.72, 0.95],
    ],
  ],
  pemegang: [[1.86, 1.25]],
  lampu: {
    muka: [
      [0.52, 0.83],
      [0.54, 0.99],
      [0.72, 1.04],
      [1.1, 1.06],
      [1.1, 0.83],
    ],
    hujung: [
      [0.83, 2.9],
      [1.06, 2.84],
    ],
    mentol: [
      [0.625, 0.925, 0.055],
      [0.765, 0.935, 0.055],
    ],
    isyarat: [
      [0.86, 0.85],
      [0.86, 1.04],
      [1.1, 1.05],
      [1.1, 0.85],
    ],
  },
  gril: [
    {
      muka: [
        [-1, 0.84],
        [0.47, 0.84],
        [0.49, 0.98],
        [-1, 0.98],
      ],
      bilah: [0.868, 0.91, 0.952],
      bahan: "kromGelap",
      tinggi: 0.014,
    },
    {
      muka: [
        [-1, 1.2],
        [0.8, 1.2],
        [0.78, 1.285],
        [-1, 1.285],
      ],
      bilah: [1.2425],
      bahan: "plastik",
      tinggi: 0.012,
    },
  ],
  kabus: undefined,
  pelindung: undefined,
  lencana: 1.095,
  rim: { bilang: 8, cabang: false, bahan: "rim", keluli: true, lebar: 0.21, ganda: true },
};

/** SUV: platform hatchback yang lebih tinggi dan panjang, dengan kaki dan lengkung roda plastik serta rel bumbung. */
const suv: RekaKereta = {
  ...skala(hatchback, 1.08, 1.157, 1.148, 0.05),
  celahRoda: 0.06,
  bibir: "plastik",
  kaki: 0.46,
  cermin: "plastik",
  rel: [0.05, -1.72],
  rim: { bilang: 5, cabang: true, bahan: "rimGelap" },
};

export const REKA_KERETA = { sedan, hatchback, van, suv, lori } as const;
export type NamaKereta = keyof typeof REKA_KERETA;
