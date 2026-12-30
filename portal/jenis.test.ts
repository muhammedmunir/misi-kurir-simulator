import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import { type Kamus, terjemah } from "./terjemah";

/**
 * Teks yang juga dipakai sebagai nama dalaman ("makanan", "penuh") boleh tertukar sebelah pihak sahaja dan merosakkan
 * permainan dalam Bahasa Inggeris sahaja. Semakan jenis ke atas kod yang sudah diterjemah menangkapnya.
 */
it("kod yang diterjemah masih sah jenisnya", () => {
  const kamus: Kamus = JSON.parse(readFileSync("portal/inggeris.json", "utf8"));
  const akar = `${process.cwd().replaceAll("\\", "/")}/`;
  const { config } = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, ".");
  const pilihan: ts.CompilerOptions = {
    ...options,
    noEmit: true,
    incremental: false,
    composite: false,
    tsBuildInfoFile: undefined,
    types: ["vite/client", ...(options.types ?? [])],
  };
  const hos = ts.createCompilerHost(pilihan, true);
  const baca = hos.readFile.bind(hos);
  hos.getSourceFile = (nama, sasaran) => {
    const kod = baca(nama);
    if (kod === undefined) return undefined;
    const laluan = nama.replaceAll("\\", "/").replace(akar, "");
    const milik = /^src\/.*\.tsx?$/.test(laluan) && !laluan.endsWith(".d.ts");
    return ts.createSourceFile(nama, milik ? terjemah(kod, laluan, kamus) : kod, sasaran, true);
  };
  const punca = fileNames.filter((f) => !/\.test\.|\.ujian\.|__contract__/.test(f));
  const ralat = ts
    .getPreEmitDiagnostics(ts.createProgram(punca, pilihan, hos))
    .map((d) => `${d.file?.fileName.replace(akar, "")}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
  expect(ralat).toEqual([]);
}, 120_000);
