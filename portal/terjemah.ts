/**
 * Penterjemah binaan portal. Kod sumber kekal dalam Bahasa Melayu; teks yang dilihat pemain ditukar semasa binaan.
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

/** `tentang` menerima setiap teks yang ditemui, supaya ujian boleh menyenaraikan yang belum ada dalam kamus. */
export function terjemah(kod: string, laluan: string, kamus: Kamus, tentang?: (j: Jumpaan) => void): string {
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

  const tulis = (n: ts.Node): string => {
    const asal = kod.slice(mula(n), n.end);
    if (abai(n)) return asal;
    if (ts.isJsxText(n)) {
      const t = cari(n, n.text);
      if (t === undefined) return asal;
      return berruang(n.text, t).replace(BENTUK, (_, _i, satu, banyak) => `{${bilangan(sebelum(n), satu, banyak)}}`);
    }
    if (ts.isRegularExpressionLiteral(n)) return kamus[`${laluan}#${n.text}`] ?? asal;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const t = cari(n, n.text);
      if (t === undefined) return asal;
      // Nama sifat turut ditukar: daftar seperti `{ "Kedai Runcit": … }` dicari dengan teks yang sama.
      const teks = JSON.stringify(berruang(n.text, t));
      return ts.isJsxAttribute(n.parent) ? `{${teks}}` : teks;
    }
    if (ts.isTemplateExpression(n)) {
      const mentah = n.head.text + n.templateSpans.map((s, i) => `\${${i}}${s.literal.text}`).join("");
      const t = cari(n, mentah);
      if (t !== undefined) {
        const nilai = n.templateSpans.map((s) => tulis(s.expression));
        const bersih = berruang(mentah, t).replace(/[`\\]/g, "\\$&").replace(/\n/g, "\\n");
        const isi = bersih
          .replace(BENTUK, (_, i, satu, banyak) => `\${${bilangan(nilai[Number(i)], satu, banyak)}}`)
          .replace(/\$\{(\d+)\}/g, (_, i) => `\${${nilai[Number(i)]}}`);
        return `\`${isi}\``;
      }
    }
    let hasil = "";
    let p = mula(n);
    ts.forEachChild(n, (anak) => {
      hasil += kod.slice(p, mula(anak)) + tulis(anak);
      p = anak.end;
    });
    return hasil + kod.slice(p, n.end);
  };
  return kod.slice(0, mula(fail)) + tulis(fail);
}
