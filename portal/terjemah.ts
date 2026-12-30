/**
 * Penterjemah binaan. Kod sumber kekal dalam Bahasa Melayu; terjemahan Inggeris ditambah semasa binaan.
 * Kunci kamus ialah teks Melayu dengan ruang dipadatkan dan `${0}`, `${1}` bagi nilai. Kunci khusus mendahului yang umum:
 * `laluan#sifat:teks`, `laluan#teks`, kemudian `teks`. Terjemahan `${0:parcel|parcels}` memilih bentuk mengikut nilai ke-0;
 * dalam teks JSX, nilai itu ialah ungkapan sejurus sebelumnya.
 */
import ts from "typescript";

export type Kamus = Record<string, string>;
export interface Jumpaan {
  teks: string;
  ada: boolean;
}

/** Sifat JSX dan panggilan yang isinya bukan teks untuk pemain. */
const SIFAT_KOD =
  /^(className|kelas|id|type|key|rel|href|src|target|role|name|nama|style|data-.*|aria-(live|haspopup|controls|describedby|labelledby|current|keyshortcuts)|fill|stroke.*|d|viewBox|htmlFor|inputMode|autoComplete|attach|color|args|ke)$/;
const PANGGILAN_KOD =
  /(querySelector|addEventListener|getContext|getAttribute|setAttribute|assetUrl|getItem|setItem|matchMedia|useGLTF|closest|classList|\.on|import|setProperty|createElement|matches)$/;

const BENTUK = /\$\{(\d+):([^|}]*)\|([^}]*)\}/g;
const padat = (teks: string) => teks.replace(/\s+/g, " ").trim();
const berruang = (asal: string, baharu: string) =>
  `${/^\s*/.exec(asal)?.[0] ?? ""}${baharu}${/\s*$/.exec(asal)?.[0] ?? ""}`;

/** Nilai yang ditetapkan oleh `index.html` sebelum kod permainan dimuat. */
const EN = "globalThis.__EN";

/** Ruang dalam teks JSX mengikut peraturan React: baris dicantum dengan satu ruang, hujung baris dibuang. */
function ruangJsx(teks: string): string {
  const baris = teks.split(/\r?\n/);
  return baris
    .map((b, i) => {
      const kiri = i === 0 ? b : b.replace(/^[ \t]+/, "");
      return i === baris.length - 1 ? kiri : kiri.replace(/[ \t]+$/, "");
    })
    .filter(Boolean)
    .join(" ");
}

/**
 * `dwibahasa` menyimpan kedua-dua teks dan memilihnya semasa permainan dibuka; `inggeris` hanya untuk semakan.
 * `tentang` menerima setiap teks yang ditemui, supaya ujian boleh menyenaraikan yang belum ada dalam kamus.
 */
export function terjemah(
  kod: string,
  laluan: string,
  kamus: Kamus,
  tentang?: (j: Jumpaan) => void,
  mod: "inggeris" | "dwibahasa" = "inggeris",
): string {
  const fail = ts.createSourceFile(
    laluan,
    kod,
    ts.ScriptTarget.Latest,
    true,
    laluan.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const mula = (n: ts.Node) => (ts.isJsxText(n) ? n.pos : n.getStart());

  const cari = (n: ts.Node, mentah: string): string | undefined => {
    const teks = padat(mentah);
    if (!/[A-Za-z]{2}/.test(teks.replace(/\$\{\d+\}/g, ""))) return undefined;
    const induk = n.parent;
    const sifat = ts.isPropertyAssignment(induk) || ts.isVariableDeclaration(induk) ? induk.name.getText() : "";
    const khusus = kamus[`${laluan}#${sifat}:${teks}`] ?? kamus[`${laluan}#${teks}`];
    // Satu perkataan huruf kecil biasanya nama dalaman ("motor", "hijau"), jadi ia perlukan kunci khusus.
    const dalaman = ts.isStringLiteral(n) && teks === mentah && /^[a-z][\w./:+-]*$/.test(teks);
    const hasil = khusus ?? (dalaman ? undefined : kamus[teks]);
    if (!dalaman || khusus) tentang?.({ teks, ada: hasil !== undefined });
    return hasil;
  };

  const abai = (n: ts.Node) =>
    ts.isImportDeclaration(n) ||
    ts.isExportDeclaration(n) ||
    (ts.isJsxAttribute(n) && SIFAT_KOD.test(n.name.getText())) ||
    (ts.isCallExpression(n) && PANGGILAN_KOD.test(n.expression.getText())) ||
    (ts.isNewExpression(n) && /Error|Color|RegExp/.test(n.expression.getText()));

  const bilangan = (nilai: string, satu: string, banyak: string) =>
    `Number(${nilai}) === 1 ? ${JSON.stringify(satu)} : ${JSON.stringify(banyak)}`;
  const sebelum = (n: ts.JsxText): string => {
    const adik = ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent) ? n.parent.children : undefined;
    const e = adik?.[adik.indexOf(n) - 1];
    if (!e || !ts.isJsxExpression(e) || !e.expression) throw new Error(`Tiada nilai sebelum "${n.text}" (${laluan})`);
    return e.expression.getText();
  };

  const dwi = mod === "dwibahasa";
  /** Baris yang hilang dikembalikan supaya nombor baris ralat masih sepadan dengan sumber. */
  const pilih = (asal: string, inggeris: string, melayu: string) => {
    if (!dwi) return inggeris;
    const hasil = `(${EN} ? ${inggeris} : ${melayu})`;
    const kurang = asal.split("\n").length - hasil.split("\n").length;
    return kurang > 0 ? `${hasil.slice(0, -1)}${"\n".repeat(kurang)})` : hasil;
  };

  const tulis = (n: ts.Node): string => {
    const asal = kod.slice(mula(n), n.end);
    if (abai(n)) return asal;
    if (ts.isJsxText(n)) {
      const t = cari(n, n.text);
      if (t === undefined) return asal;
      const bahagian = ruangJsx(berruang(n.text, t))
        .split(BENTUK)
        .map((x, i, semua) =>
          i % 4 === 0 ? JSON.stringify(x) : i % 4 === 1 ? `(${bilangan(sebelum(n), semua[i + 1], semua[i + 2])})` : "",
        )
        .filter((x) => x && x !== '""');
      const melayu = ruangJsx(n.text);
      if (/&\w+;/.test(melayu)) throw new Error(`Entiti HTML dalam "${melayu}" (${laluan})`);
      return `{${pilih(asal, bahagian.join(" + "), JSON.stringify(melayu))}}`;
    }
    if (ts.isRegularExpressionLiteral(n)) {
      const t = kamus[`${laluan}#${n.text}`];
      return t === undefined ? asal : pilih(asal, t, asal);
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      // Jenis TypeScript dibuang semasa binaan, jadi ia hanya ditukar untuk semakan.
      if (dwi && ts.isLiteralTypeNode(n.parent)) return asal;
      const t = cari(n, n.text);
      if (t === undefined) return asal;
      const hasil = pilih(asal, JSON.stringify(berruang(n.text, t)), JSON.stringify(n.text));
      // Nama sifat turut ditukar: daftar seperti `{ "Kedai Runcit": … }` dicari dengan teks yang sama.
      if (dwi && ts.isPropertyAssignment(n.parent) && n.parent.name === n) return `[${hasil}]`;
      return ts.isJsxAttribute(n.parent) ? `{${hasil}}` : hasil;
    }
    let hasil = "";
    let p = mula(n);
    ts.forEachChild(n, (anak) => {
      hasil += kod.slice(p, mula(anak)) + tulis(anak);
      p = anak.end;
    });
    hasil += kod.slice(p, n.end);
    if (!ts.isTemplateExpression(n)) return hasil;

    const mentah = n.head.text + n.templateSpans.map((s, i) => `\${${i}}${s.literal.text}`).join("");
    const t = cari(n, mentah);
    if (t === undefined) return hasil;
    const nilai = n.templateSpans.map((s) => tulis(s.expression));
    const isi = berruang(mentah, t)
      .replace(/[`\\]/g, "\\$&")
      .replace(/\n/g, "\\n")
      .replace(BENTUK, (_, i, satu, banyak) => `\${${bilangan(nilai[Number(i)], satu, banyak)}}`)
      .replace(/\$\{(\d+)\}/g, (_, i) => `\${${nilai[Number(i)]}}`);
    return pilih(asal, `\`${isi}\``, hasil);
  };
  return kod.slice(0, mula(fail)) + tulis(fail);
}

/**
 * Halaman pembuka dilukis sebelum kod permainan. Teks dalam skripnya memilih bahasa sendiri; teks dalam unsur diberi
 * `data-en`, yang disalin oleh skrip kecil di bawah skrin pembuka.
 */
export function halamanDwibahasa(html: string, kamus: Kamus): string {
  const kena = Object.entries(kamus).filter(([m]) => !/[#$]/.test(m) && m.length > 9 && html.includes(m));
  return html
    .split(/(<script>[\s\S]*?<\/script>)/)
    .map((b) =>
      kena.reduce(
        (h, [m, i]) =>
          b.startsWith("<script>")
            ? h.replaceAll(JSON.stringify(m), `(window.__EN ? ${JSON.stringify(i)} : ${JSON.stringify(m)})`)
            : h.replaceAll(`>${m}<`, ` data-en="${i.replaceAll('"', "&quot;")}">${m}<`),
        b,
      ),
    )
    .join("");
}
