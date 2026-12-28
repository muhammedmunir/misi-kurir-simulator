import { CONFUSION_LABELS } from "@/feedback/types";
import { SKRIP_PEMILIK } from "./skrip-pemilik";

/** Slip putih, kotak kuning dan dakwat hitam, seperti panel permainan (plans/UI-slip.md). */
const GAYA = `
:root{--kuning:#ffc21a;--dakwat:#151515;--pudar:#585752;--kertas:#fff;--meja:#f1ede2;--garis:#d9d4c6;--biru:#1f49b6;--baharu:#c98500;--tajuk:"Barlow Condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif}
*{box-sizing:border-box}[hidden]{display:none!important}
html{color-scheme:light}
body{margin:0;background:var(--meja);color:var(--dakwat);font:400 1rem/1.5 system-ui,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
h1,h2,h3,p,ol,dl,dd,figure{margin:0;padding:0}ol{list-style:none}
h1,h2,h3{font-family:var(--tajuk);font-weight:800;line-height:1.1;text-wrap:balance}
button,input,select{min-height:44px;padding:8px 14px;border:1px solid #77736a;border-radius:4px;background:var(--kertas);color:inherit;font:inherit}
button,select,summary{cursor:pointer}button{font-weight:600}
button:hover:enabled{background:#f3f0e8;border-color:var(--dakwat)}button:active:enabled{background:#e7e2d4}
button:disabled{cursor:not-allowed;color:#6b685f;background:#ebe7db}
button.utama{border-color:var(--dakwat);background:var(--kuning)}button.utama:hover:enabled{background:#ffd154}
button.bahaya{border-color:#a3161c;color:#a3161c}button.bahaya:hover:enabled{background:#fdeceb;border-color:#a3161c}
:focus-visible{outline:3px solid var(--biru);outline-offset:2px}
.kepala{background:var(--dakwat);color:#fff}
.kepala>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;max-width:75rem;margin:0 auto;padding:12px 20px}
.kepala h1{margin-right:auto;font-size:1.5rem}.kepala h1 span{color:var(--kuning)}
.kepala p{font-size:.875rem;color:#d6d3ca}
.kepala button{border-color:#8a877f;background:transparent;color:#fff}.kepala button:hover:enabled{background:#333;border-color:#fff}
.kepala :focus-visible,.jalur :focus-visible{outline-color:var(--kuning)}
.jalur{background:var(--dakwat);border-top:1px solid #3a3a3a}
.jalur ol{display:flex;gap:4px;max-width:75rem;margin:0 auto;padding:0 12px;overflow-x:auto}
.jalur a{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 14px;color:#fff;font-weight:600;text-decoration:none;white-space:nowrap;border-bottom:4px solid transparent}
.jalur a:hover{border-color:#8a877f}.jalur a[aria-current]{border-color:var(--kuning)}
.jalur b{padding:0 7px;border-radius:3px;background:var(--kuning);color:var(--dakwat);font-size:.8125rem;line-height:1.5}
main{max-width:75rem;margin:0 auto;padding:24px 20px 64px}
#mesej{display:block}#mesej:not(:empty){margin-bottom:16px;padding:12px 16px;border:1px solid var(--dakwat);border-radius:4px;background:var(--kertas);font-weight:600}
.masuk{max-width:26rem;margin:8vh auto 0;padding:24px;border-radius:4px;background:var(--kertas);border-top:12px solid var(--kuning)}
.masuk h2{margin-bottom:6px;font-size:1.75rem}.masuk label{display:block;margin:18px 0 6px;font-weight:600}.masuk input,.masuk button{width:100%}.masuk button{margin-top:12px}
.nota{color:var(--pudar);font-size:.9375rem}
.angka{display:grid;grid-template-columns:1.35fr 2fr;gap:12px}
.kini{display:flex;flex-direction:column;justify-content:space-between;gap:12px;padding:18px 20px;border-radius:4px;background:var(--kuning)}
.kini h2{font-size:1.375rem}.kini strong{display:block;font:800 5rem/.9 var(--tajuk)}
.empat{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.empat>div,.slip{border-radius:4px;background:var(--kertas)}
.empat>div{padding:14px 16px}.empat dt{font-weight:600}.empat dd strong{display:block;font:800 2.25rem/1.1 var(--tajuk)}
.slip{margin-top:12px;padding:18px 20px}
.slip>header{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 20px;margin-bottom:14px}.slip h2{font-size:1.375rem}
.dua{display:grid;grid-template-columns:3fr 2fr;gap:12px}
.petunjuk{display:flex;gap:18px;margin-left:auto;font-size:.875rem}.petunjuk span::before{content:"";display:inline-block;width:12px;height:12px;margin-right:6px;border-radius:2px;background:var(--biru);vertical-align:-1px}.petunjuk .b::before{background:var(--baharu)}
.carta{position:relative;height:220px}.carta.rendah{height:180px}.carta svg{display:block;width:100%;height:100%}
.carta text{fill:var(--pudar);font-size:12px}.carta .grid{stroke:var(--garis)}.carta .asas{stroke:#77736a}
.carta .hit{fill:transparent}.carta g:hover>.hit{fill:#1515150f}.carta .s0{fill:var(--biru)}.carta .s1{fill:var(--baharu)}
.petua{position:absolute;top:0;left:0;z-index:1;padding:8px 10px;border-radius:4px;background:var(--dakwat);color:#fff;font-size:.8125rem;line-height:1.45;white-space:pre;pointer-events:none}
details{margin-top:10px}summary{padding:8px 0;font-weight:600}
.gulung{overflow-x:auto}table{width:100%;border-collapse:collapse}caption{text-align:left}
th,td{padding:10px 12px;border-bottom:1px solid var(--garis);text-align:right;white-space:nowrap}
th{font-size:.875rem;color:var(--pudar)}td.kiri,th.kiri{text-align:left}td.nama{font-weight:600;white-space:normal;overflow-wrap:anywhere}
tr:last-child td{border-bottom:0}.data{max-height:320px;overflow:auto}.data th{position:sticky;top:0;background:var(--kertas)}
.fakta{display:grid;gap:0}.fakta div{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--garis)}.fakta div:last-child{border:0}.fakta dd{font-weight:700;text-align:right}
.had .palang{margin-bottom:6px}.had.penuh{outline:3px solid #a3161c}.had.penuh .palang i{background:#a3161c}.had.penuh .nota{color:#a3161c;font-weight:600}
.alat{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:12px 0}.alat label{display:grid;gap:4px;font-size:.875rem;font-weight:600}.alat .cari{flex:1 1 14rem}.alat input{width:100%}.alat>button{margin-left:auto}
.purata{display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center}.purata>p strong{display:block;font:800 4rem/.95 var(--tajuk)}
.bintang{display:grid;gap:2px}.bintang button{display:grid;grid-template-columns:4.5rem 1fr 2.5rem;gap:10px;align-items:center;width:100%;min-height:44px;padding:0 8px;border-color:transparent;background:transparent;text-align:left}
.bintang button:hover:enabled{background:#f3f0e8}.bintang button[aria-pressed=true]{border-color:var(--dakwat);background:#fff3cc}
.palang{height:10px;border-radius:2px;background:#e6e1d3}.palang i{display:block;height:100%;border-radius:2px;background:var(--biru)}.bintang b{text-align:right}
.punca li{padding:8px 0}.punca li>div{display:flex;justify-content:space-between;gap:12px;margin-bottom:4px}
.maklum>li{display:grid;grid-template-columns:3.5rem 1fr auto;gap:4px 16px;margin-top:10px;padding:16px 18px;border-radius:4px;background:var(--kertas)}
.maklum .nilai{font:800 2.25rem/1 var(--tajuk)}.maklum .nilai small{font-size:1rem;font-weight:600;color:var(--pudar)}
.maklum .isi p{overflow-wrap:anywhere;white-space:pre-wrap;max-width:65ch}.maklum .isi p+p{margin-top:6px}
.maklum .tindak{display:flex;flex-direction:column;gap:8px}.maklum .siap{background:#faf8f2}.maklum .siap .nilai{color:var(--pudar)}
.kosong{padding:28px 0;color:var(--pudar)}.kosong:empty{display:none}.maklum+.kosong:not(:empty){margin-top:10px;padding:28px 20px;border-radius:4px;background:var(--kertas)}
@media(max-width:960px){.angka,.dua{grid-template-columns:1fr}}
@media(max-width:600px){main{padding:16px 12px 48px}.kepala>div{padding:12px;gap:4px 8px}.kepala h1{flex:1 0 100%}.kepala p{margin-right:auto;font-size:.8125rem}.kepala button{padding:8px;font-size:.875rem}.jalur ol{padding:0;gap:0;justify-content:space-between}.jalur a{gap:6px;padding:0 10px;font-size:.9375rem}.lebar,[data-ikut=wang] .mgg,[data-ikut=wangMinggu] .smua{display:none}.empat dd strong{font-size:1.875rem}.empat>div{padding:12px}.slip{padding:14px}.petunjuk{margin-left:0}
.maklum>li{grid-template-columns:3rem 1fr}.maklum .tindak{grid-column:1/-1;flex-direction:row;margin-top:8px}.maklum .tindak button{flex:1}.alat>button{margin-left:0;width:100%}.alat label{flex:1 1 40%}
.purata{grid-template-columns:1fr}th,td{padding:10px 8px}}
@media(prefers-reduced-motion:no-preference){button,.jalur a{transition:background-color .12s,border-color .12s}}`;

const ISI = `
<header class="kepala"><div><h1><span>Misi Kurir</span> Papan pemuka</h1><p id="masa" hidden></p><button type="button" id="segar" hidden>Muat semula</button><button type="button" id="keluar" hidden>Kunci halaman</button></div></header>
<nav class="jalur" id="nav" aria-label="Bahagian" hidden><ol><li><a href="#ringkasan">Ringkasan</a></li><li><a href="#maklum-balas">Maklum balas <b id="belum" hidden></b></a></li><li><a href="#kedudukan">Kedudukan</a></li><li><a href="#penyokong">Penyokong</a></li></ol></nav>
<main><output id="mesej"></output>
<form id="masuk" class="masuk"><h2>Masuk sebagai pemilik</h2><p class="nota">Halaman ini untuk anda sahaja. Kunci diingat sehingga tab ini ditutup.</p><label for="kunci">Kunci pemilik</label><input id="kunci" type="password" autocomplete="current-password" required><button class="utama">Buka papan pemuka</button></form>
<section id="ringkasan" aria-label="Ringkasan" hidden>
<div class="angka"><div class="kini"><h2>Sedang bermain</h2><p><strong id="kini">0</strong><span id="kiniapa"></span></p><p id="kinibilik"></p></div>
<dl class="empat"><div><dt>Hari ini</dt><dd><strong id="hari">0</strong><span class="nota" id="hariapa"></span></dd></div><div><dt>Minggu ini</dt><dd><strong id="minggu">0</strong><span class="nota" id="mingguapa"></span></dd></div><div><dt>Bulan ini</dt><dd><strong id="bulan">0</strong><span class="nota">pemain berbeza</span></dd></div><div><dt>Jumlah pemain</dt><dd><strong id="jumlah">0</strong><span class="nota" id="jumlahapa"></span></dd></div></dl></div>
<div class="slip had"><header><h2>Had pelan percuma</h2><p class="nota" id="hadapa"></p></header><div class="palang" id="hadpalang"><i></i></div><dl class="fakta" id="fakthad"></dl></div>
<div class="slip"><header><h2>Pemain setiap hari</h2><p class="petunjuk"><span>Pernah bermain</span><span class="b">Kali pertama</span></p></header><div class="carta" id="cartahari"></div><p class="kosong" id="tiadahari"></p><details id="jadualhari"><summary>Lihat sebagai jadual</summary><div class="data gulung"><table><thead><tr><th class="kiri">Tarikh</th><th>Pemain</th><th>Kali pertama</th><th>Minit bermain</th></tr></thead><tbody id="barishari"></tbody></table></div></details></div>
<div class="dua"><div class="slip"><header><h2>Waktu paling ramai</h2><p class="nota">Purata pemain serentak, 30 hari terakhir</p></header><div class="carta rendah" id="cartajam"></div><p class="kosong" id="tiadajam"></p></div>
<div class="slip"><header><h2>Cara mereka bermain</h2></header><dl class="fakta" id="fakta"></dl></div></div>
</section>
<section id="maklum-balas" aria-label="Maklum balas" hidden>
<div class="dua"><div class="slip"><header><h2>Penilaian</h2><p class="nota">Tekan satu baris untuk menapis</p></header><div class="purata"><p><strong id="purata"></strong><span class="nota" id="bilangan"></span></p><div class="bintang" id="bintang"></div></div></div>
<div class="slip"><header><h2>Apa yang mengelirukan</h2></header><ol class="punca" id="punca"></ol><p class="kosong" id="tiadapunca"></p></div></div>
<div class="alat"><label class="cari">Cari dalam nota<input id="cari" type="search"></label><label>Status<select id="status"><option value="belum">Belum selesai</option><option value="selesai">Selesai</option><option value="semua">Semua</option></select></label><label>Versi<select id="versi"></select></label><button type="button" id="muatturun">Muat turun untuk Excel</button></div>
<ol class="maklum" id="senarai"></ol><p class="kosong" id="tiadamaklum"></p>
</section>
<section id="kedudukan" aria-label="Kedudukan" hidden>
<div class="slip"><header><h2>Papan pendahulu</h2><p class="nota">Buang nama yang melanggar Terma Penggunaan. Pemain itu muncul semula selepas penghantaran seterusnya.</p></header>
<div class="alat"><label class="cari">Cari nama<input id="carinama" type="search"></label><label>Susun ikut<select id="susun"><option value="wang">Sepanjang masa</option><option value="wangMinggu">Minggu ini</option></select></label></div>
<div class="gulung"><table id="jadualpapan"><thead><tr><th>Tempat</th><th class="kiri">Nama</th><th class="smua">Wang</th><th class="lebar">Penghantaran</th><th class="mgg">Wang minggu ini</th><th class="lebar">Penghantaran minggu ini</th><th>Tindakan</th></tr></thead><tbody id="papan"></tbody></table></div><p class="kosong" id="tiadapapan"></p></div>
</section>
<section id="penyokong" aria-label="Penyokong" hidden>
<div class="slip"><header><h2>Sambungan SociaBuzz</h2><p class="nota">Di SociaBuzz, buka TRIBE, Edit &amp; Settings, Integrations, Webhook, kemudian tampal alamat ini. Jangan kongsi alamat ini dengan sesiapa.</p></header>
<div class="alat"><label class="cari">Alamat webhook<input id="webhook" type="text" readonly></label><button type="button" id="salinwebhook" class="utama">Salin alamat</button></div><p class="nota" id="webhookapa"></p></div>
<div class="slip"><header><h2>Kod penyokong</h2><p class="nota">Kod dalam mesej sumbangan ditambah sendiri. Jika penyokong terlupa menampalnya, masukkan kodnya di sini.</p></header>
<form class="alat" id="tambahkod"><label class="cari">Kod penyokong<input id="kod" type="text" autocomplete="off" required></label><button class="utama">Tambah kod</button></form>
<div class="gulung"><table id="jadualkod"><thead><tr><th class="kiri">Kod</th><th>Diterima</th><th>Tindakan</th></tr></thead><tbody id="bariskod"></tbody></table></div><p class="kosong" id="tiadakod"></p></div>
</section></main>`;

/** Halaman peribadi pemilik. Ia tidak mengandungi data; data hanya dihantar selepas kunci disahkan. */
export function halamanPemilik(): Response {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Papan pemuka · Misi Kurir</title><style nonce="${nonce}">${GAYA}</style></head><body>${ISI}<script nonce="${nonce}">const LABEL=${JSON.stringify(CONFUSION_LABELS)};${SKRIP_PEMILIK}</script></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
