import { CONFUSION_LABELS } from "@/feedback/types";

const GAYA = `
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#0e1f1b;color:#f2f1ec;font:400 1rem/1.55 system-ui,sans-serif}
main{max-width:46rem;margin:0 auto;padding:32px 20px 64px}
h1{margin:0 0 20px;font-size:2rem;line-height:1.15}
label{display:block;margin-bottom:6px;font-weight:600}
input,button{min-height:44px;padding:8px 14px;border:1px solid #64857a;border-radius:6px;font:inherit;color:inherit}
input{width:100%;background:#152b25}
button{cursor:pointer;background:transparent;font-weight:600}
button:hover:enabled{background:#22423a}button:active:enabled{box-shadow:inset 0 0 0 1px currentColor}
button:disabled{cursor:not-allowed;color:#becfc6;background:#152b25}
button.utama{margin-top:12px;border-color:#f59e0b;background:#f59e0b;color:#14110a}button.utama:hover:enabled{background:#ffb83b}
:focus-visible{outline:2px solid #f59e0b;outline-offset:3px}
.baris{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 28px}
ol{list-style:none;margin:0;padding:0}
li{padding:18px 0;border-top:1px solid #2b463e}
li p{margin:6px 0;overflow-wrap:anywhere;white-space:pre-wrap}
.nota{color:#becfc6;font-size:.9375rem}
[hidden]{display:none}`;

const SKRIP = `
const LABEL=${JSON.stringify(CONFUSION_LABELS)};
async function lukisPapan(){
  const r=await minta("/pemilik/papan","GET").catch(()=>null);const p=r&&r.ok?await r.json():null;
  $("papan").replaceChildren(...(p||[]).map((e)=>{
    const li=document.createElement("li");li.append(buat("strong",e.nama),buat("p","RM"+e.wang+" · "+e.serahan+" penghantaran","nota"));
    li.append(tombolPadam("Padam "+e.nama+" daripada papan",()=>minta("/pemilik/papan/"+e.id,"DELETE"),lukisPapan));return li}));
  $("tiadapapan").textContent=!p?"Papan pendahulu tidak dapat dimuatkan.":p.length?"":"Belum ada penghantaran online.";
}
function tombolPadam(nama,padam,siap){
  const b=buat("button","Padam");b.type="button";b.setAttribute("aria-label",nama);
  b.onclick=async()=>{
    if(b.dataset.pasti!=="1"){b.dataset.pasti="1";b.textContent="Tekan sekali lagi untuk padam";return}
    b.disabled=true;const r=await padam().catch(()=>null);
    if(r&&r.ok){$("mesej").textContent="Sudah dipadam.";siap()}
    else{b.disabled=false;$("mesej").textContent="Tidak dapat memadam. Cuba lagi."}
  };return b}
const $=(id)=>document.getElementById(id);
let kunci="",data=[];
const buat=(nama,teks,kelas)=>{const e=document.createElement(nama);e.textContent=teks;if(kelas)e.className=kelas;return e};
const minta=(laluan,cara)=>fetch(laluan,{method:cara,headers:{Authorization:"Bearer "+encodeURIComponent(kunci)}});
function lukis(){
  const n=data.length;
  $("ringkas").textContent=n?n+" maklum balas, purata "+(data.reduce((a,e)=>a+e.rating,0)/n).toFixed(1)+" daripada 5.":"Belum ada maklum balas. Ia muncul di sini sebaik pemain menekan Hantar.";
  $("muatturun").disabled=!n;
  $("senarai").replaceChildren(...data.map((e)=>{
    const li=document.createElement("li");
    li.append(buat("strong",e.rating+" / 5"),buat("p",e.note||"(tiada nota)"));
    if(e.confusion.length)li.append(buat("p","Mengelirukan: "+e.confusion.map((t)=>LABEL[t]||t).join(", ")));
    li.append(buat("p",new Date(e.createdAt).toLocaleString("ms-MY")+" · versi "+e.appVersion+(e.deliveries===null?"":" · "+e.deliveries+" penghantaran"),"nota"));
    li.append(tombolPadam("Padam maklum balas bertarikh "+new Date(e.createdAt).toLocaleString("ms-MY"),()=>minta("/pemilik/maklum-balas/"+encodeURIComponent(e.id),"DELETE"),()=>{data=data.filter((x)=>x!==e);lukis()}));
    return li}));
}
async function muat(){
  $("mesej").textContent="Memuatkan maklum balas…";
  const r=await minta("/pemilik/maklum-balas","GET").catch(()=>null);
  if(!r||!r.ok){
    $("mesej").textContent=!r?"Tiada sambungan ke pelayan. Cuba lagi.":r.status===503?"Kunci pemilik belum ditetapkan pada pelayan.":r.status===429?"Terlalu banyak cubaan. Cuba lagi selepas satu jam.":"Kunci tidak betul.";
    return}
  data=await r.json();$("mesej").textContent="";$("masuk").hidden=true;$("isi").hidden=false;lukis();lukisPapan();
}
$("masuk").onsubmit=(ev)=>{ev.preventDefault();kunci=$("kunci").value;muat()};
$("segar").onclick=muat;
$("muatturun").onclick=()=>{
  const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=u;a.download="maklum-balas-pemain.json";a.click();URL.revokeObjectURL(u)};
`;

/** Halaman peribadi pemilik. Ia tidak mengandungi data; data hanya dihantar selepas kunci disahkan. */
export function halamanPemilik(): Response {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Maklum balas pemain · Misi Kurir</title><style nonce="${nonce}">${GAYA}</style></head><body><main><h1>Maklum balas pemain</h1><form id="masuk"><label for="kunci">Kunci pemilik</label><input id="kunci" type="password" autocomplete="current-password" required><button class="utama">Buka maklum balas</button></form><output id="mesej"></output><section id="isi" hidden><p id="ringkas"></p><div class="baris"><button type="button" id="segar">Muat semula</button><button type="button" id="muatturun">Muat turun JSON</button></div><ol id="senarai"></ol><h2>Papan pendahulu</h2><p class="nota">Buang nama yang melanggar Terma Penggunaan.</p><p id="tiadapapan"></p><ol id="papan"></ol></section></main><script nonce="${nonce}">${SKRIP}</script></body></html>`,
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
