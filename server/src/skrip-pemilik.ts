/** Skrip pelayar untuk papan pemuka pemilik. Semua teks pemain ditulis melalui `textContent`, tidak pernah sebagai HTML. */
export const SKRIP_PEMILIK = String.raw`
const $=(id)=>document.getElementById(id);
const SIMPAN="mks.pemilik";
let kunci="",ringkasan=null,maklum=[],papan=[],nilai=0;
const buat=(nama,teks,kelas)=>{const e=document.createElement(nama);if(teks!==undefined)e.textContent=teks;if(kelas)e.className=kelas;return e};
const angka=(n,p=0)=>n.toLocaleString("ms-MY",{maximumFractionDigits:p});
const wang=(n)=>"RM"+n.toLocaleString("ms-MY",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const tarikh=(t,o={day:"numeric",month:"short"})=>new Date(t).toLocaleDateString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",...o});
const masa=(t)=>new Date(t).toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",dateStyle:"medium",timeStyle:"short"});
const minta=(laluan,cara="GET")=>fetch(laluan,{method:cara,headers:{Authorization:"Bearer "+encodeURIComponent(kunci)}});
const lapor=(teks)=>{$("mesej").textContent=teks};
const ingat=(k)=>{try{k?sessionStorage.setItem(SIMPAN,k):sessionStorage.removeItem(SIMPAN)}catch{}};

/* Navigasi */
const BAHAGIAN=["ringkasan","maklum-balas","kedudukan","penyokong"];
function buka(){
  const pilih=BAHAGIAN.includes(location.hash.slice(1))?location.hash.slice(1):"ringkasan";
  for(const b of BAHAGIAN)$(b).hidden=!kunci||!ringkasan||b!==pilih;
  for(const a of $("nav").querySelectorAll("a"))a.hash==="#"+pilih?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current");
  if(ringkasan&&pilih==="ringkasan")lukisRingkasan();
  if(ringkasan&&pilih==="penyokong")lukisPenyokong();
}
addEventListener("hashchange",()=>{lapor("");buka();scrollTo(0,0)});

/* Carta lajur bertindan */
const NS="http://www.w3.org/2000/svg";
const svg=(nama,sifat,teks)=>{const e=document.createElementNS(NS,nama);for(const k in sifat)e.setAttribute(k,sifat[k]);if(teks!==undefined)e.textContent=teks;return e};
function langkahKemas(maks){const kasar=maks/3,k=10**Math.floor(Math.log10(kasar));return [1,2,5,10].map((x)=>x*k).find((x)=>x>=kasar)}
function lajur(x,y,w,h,bulat){const r=bulat?Math.min(4,w/2,h):0;return "M"+x+" "+(y+h)+"V"+(y+r)+"q0 "+-r+" "+r+" "+-r+"h"+(w-2*r)+"q"+r+" 0 "+r+" "+r+"V"+(y+h)+"z"}
function carta(tempat,data,nama,bulat,kanan){
  const W=tempat.clientWidth,H=tempat.clientHeight;if(!W)return;
  const kiri=34,bawah=24,atas=10,tinggi=H-bawah-atas,petak=(W-kiri)/data.length,lebar=Math.min(24,Math.max(2,petak-Math.min(4,petak*.3)));
  const maks=Math.max(...data.map((d)=>d.nilai.reduce((a,b)=>a+b,0)));
  let langkah=langkahKemas(maks||1);if(bulat)langkah=Math.max(1,langkah);
  const puncak=langkah*Math.max(1,Math.ceil(maks/langkah)),skala=(n)=>n/puncak*tinggi;
  const g=svg("svg",{role:"img","aria-label":nama,viewBox:"0 0 "+W+" "+H});
  for(let n=0;n<=puncak+langkah/2;n+=langkah){const y=atas+tinggi-skala(n);g.append(svg("line",{x1:kiri,x2:W,y1:y,y2:y,class:n?"grid":"asas"}),svg("text",{x:kiri-8,y:y+4,"text-anchor":"end"},angka(n,2)))}
  const petua=buat("div","","petua");petua.hidden=true;
  const setiap=Math.max(1,Math.ceil(46/petak));
  data.forEach((d,i)=>{
    const x=kiri+i*petak,k=svg("g",{});k.append(svg("rect",{class:"hit",x,y:atas,width:petak,height:tinggi}));
    let dasar=atas+tinggi;const isi=d.nilai.map((n,s)=>({n,s})).filter((v)=>v.n>0);
    isi.forEach(({n,s},j)=>{const h=Math.max(1,skala(n)-(j?2:0));dasar-=h+(j?2:0);k.append(svg("path",{class:"s"+s,d:lajur(x+(petak-lebar)/2,dasar,lebar,h,j===isi.length-1)}))});
    if((kanan?data.length-1-i:i)%setiap===0)g.append(svg("text",{x:Math.min(W-16,x+petak/2),y:H-6,"text-anchor":"middle"},d.label));
    const tunjuk=()=>{petua.textContent=d.petua;petua.hidden=false;const p=x+petak/2-petua.offsetWidth/2;petua.style.transform="translate("+Math.max(0,Math.min(W-petua.offsetWidth,p))+"px,0)"};
    k.addEventListener("pointerenter",tunjuk);k.addEventListener("pointerdown",tunjuk);k.addEventListener("pointerleave",()=>{petua.hidden=true});
    g.append(k)});
  tempat.replaceChildren(g,petua);
}
let lukisSemula;addEventListener("resize",()=>{clearTimeout(lukisSemula);lukisSemula=setTimeout(()=>{if(!$("ringkasan").hidden)lukisRingkasan()},120)});

/* Ringkasan */
function lukisRingkasan(){
  const {kiraan:k,papan:p,awam:a,sandaran:s}=ringkasan,kini=k.sekarang.solo+k.sekarang.bersama;
  $("kini").textContent=angka(kini);
  $("kiniapa").textContent=kini?angka(k.sekarang.solo)+" solo, "+angka(k.sekarang.bersama)+" main bersama":"Tiada pemain dalam lima minit terakhir";
  $("kinibilik").textContent=a.bilik?a.bilik+" bilik awam terbuka dengan "+a.pemain+" pemain":"Tiada bilik awam yang berpenghuni";
  $("hari").textContent=angka(k.hariIni);$("hariapa").textContent=k.baharuHariIni+" kali pertama, semalam "+angka(k.semalam);
  $("minggu").textContent=angka(k.mingguIni);$("mingguapa").textContent=k.baharuMingguIni+" kali pertama, minggu lepas "+angka(k.mingguLepas);
  $("bulan").textContent=angka(k.bulanIni);
  $("jumlah").textContent=angka(k.jumlah);$("jumlahapa").textContent=k.mula===null?"belum bermula":"dikira sejak "+tarikh(k.mula,{day:"numeric",month:"long",year:"numeric"});
  const ada=k.mula!==null;
  $("cartahari").hidden=$("jadualhari").hidden=$("cartajam").hidden=!ada;
  $("tiadahari").textContent=ada?"":"Belum ada pemain dikira. Carta bermula apabila orang pertama bermain versi yang menghantar kiraan (0.18.0 dan ke atas).";
  $("tiadajam").textContent=ada?"":"Waktu ramai muncul selepas hari pertama dikira.";
  if(ada){
    const siri=k.siri.slice(-(innerWidth<600?21:45));
    carta($("cartahari"),siri.map((s)=>({label:tarikh(s.hari),nilai:[s.pemain-s.baharu,s.baharu],petua:tarikh(s.hari,{weekday:"long",day:"numeric",month:"long"})+"\n"+angka(s.pemain)+" pemain\n"+angka(s.baharu)+" kali pertama"})),"Pemain setiap hari, "+siri.length+" hari terakhir. Paling ramai "+Math.max(...siri.map((s)=>s.pemain))+".",true,true);
    $("barishari").replaceChildren(...[...k.siri].reverse().map((s)=>{const r=buat("tr");r.append(buat("td",tarikh(s.hari,{weekday:"short",day:"numeric",month:"short",year:"numeric"}),"kiri"),buat("td",angka(s.pemain)),buat("td",angka(s.baharu)),buat("td",s.minit===null?"tidak disimpan":angka(s.minit)));return r}));
    const jam=(j)=>(j%12||12)+(j<12?" pagi":j<19?" petang":" malam");
    carta($("cartajam"),k.jam.map((n,j)=>({label:String(j).padStart(2,"0"),nilai:[n],petua:jam(j)+"\n"+angka(n,1)+" pemain serentak"})),"Purata pemain serentak mengikut jam. Paling ramai pada "+jam(k.jam.indexOf(Math.max(...k.jam)))+".",false);
  }
  const fakta=[["Masa bermain seorang, sehari",k.minitPurata===null?"Belum ada":angka(k.minitPurata)+" minit"],["Bermain pada telefon",k.telefon===null?"Belum ada":k.telefon+"%"],["Akaun pada papan pendahulu",angka(p.akaun)],["Akaun aktif minggu ini",angka(p.aktif)],["Penghantaran akaun, minggu ini",angka(p.serahanMinggu)],["Penghantaran akaun, semua",angka(p.serahan)]];
  const baris=(senarai)=>senarai.map(([n,v])=>{const d=buat("div");d.append(buat("dt",n),buat("dd",v));return d});
  $("fakta").replaceChildren(...baris(fakta));
  const kira=s&&s.bahagian!==undefined,penuh=kira&&s.bahagian>=s.had*.7,gagal=s&&s.ralat;
  $("hadpalang").parentElement.classList.toggle("penuh",Boolean(penuh||gagal));
  $("hadapa").textContent=gagal?"Sandaran terakhir gagal. Beritahu Claude.":penuh?"Hampir penuh. Beritahu Claude supaya sandaran dipecahkan.":kira?"Masih banyak ruang. Tiada apa perlu dibuat.":"Ruang dikira pada sandaran seterusnya.";
  $("hadpalang").hidden=!kira;$("hadpalang").firstElementChild.style.width=(kira?Math.min(100,100*s.bahagian/s.had):0)+"%";
  $("fakthad").replaceChildren(...baris([["Ruang sandaran dipakai",kira?angka(s.bahagian)+" daripada "+s.had:"Belum dikira"],["Akaun Google",s?angka(s.google):"Tiada"],["Sandaran data",!s?"Tiada":(s.berjaya?"Berjaya "+tarikh(s.berjaya,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"Belum pernah")+(s.ralat?". Cubaan terakhir gagal: "+s.ralat:"")]]));
}

function tombolPadam(nama,padam,siap){
  const b=buat("button","Padam","bahaya");b.type="button";b.setAttribute("aria-label",nama);let undur;
  b.onclick=async()=>{
    if(b.dataset.pasti!=="1"){b.dataset.pasti="1";b.textContent="Pasti padam?";undur=setTimeout(()=>{delete b.dataset.pasti;b.textContent="Padam"},5000);return}
    clearTimeout(undur);b.disabled=true;const r=await padam().catch(()=>null);
    if(r&&r.ok){lapor("Sudah dipadam.");siap()}else{b.disabled=false;delete b.dataset.pasti;b.textContent="Padam";lapor("Tidak dapat memadam. Cuba lagi.")}
  };return b}

/* Maklum balas */
function tapis(){
  const cari=$("cari").value.trim().toLowerCase(),status=$("status").value,versi=$("versi").value;
  return maklum.filter((e)=>(status==="semua"||e.selesai===(status==="selesai"))&&(!versi||e.appVersion===versi)&&(!nilai||e.rating===nilai)&&(!cari||e.note.toLowerCase().includes(cari)))}
function lukisMaklum(){
  const n=maklum.length,belum=maklum.filter((e)=>!e.selesai).length;
  $("belum").hidden=!belum;$("belum").textContent=belum+" baharu";
  $("purata").textContent=n?(maklum.reduce((a,e)=>a+e.rating,0)/n).toLocaleString("ms-MY",{minimumFractionDigits:1,maximumFractionDigits:1}):"0";
  $("bilangan").textContent=n?"daripada 5, "+angka(n)+" maklum balas":"belum ada maklum balas";
  $("bintang").replaceChildren(...[5,4,3,2,1].map((s)=>{
    const b=buat("button"),j=maklum.filter((e)=>e.rating===s).length,palang=buat("span","","palang"),isi=buat("i");
    b.type="button";b.setAttribute("aria-pressed",String(nilai===s));b.setAttribute("aria-label","Penilaian "+s+": "+j+" maklum balas");
    isi.style.width=(n?100*j/n:0)+"%";palang.append(isi);b.append(buat("span",s===5?"5 jelas":s===1?"1 keliru":String(s)),palang,buat("b",angka(j)));
    b.onclick=()=>{nilai=nilai===s?0:s;lukisMaklum();$("bintang").children[5-s].focus()};return b}));
  const kira={};for(const e of maklum)for(const t of e.confusion)kira[t]=(kira[t]||0)+1;
  const punca=Object.entries(kira).sort((a,b)=>b[1]-a[1]).slice(0,5);
  $("punca").replaceChildren(...punca.map(([t,j])=>{const li=buat("li"),d=buat("div"),palang=buat("div","","palang"),isi=buat("i");isi.style.width=100*j/punca[0][1]+"%";palang.append(isi);d.append(buat("span",LABEL[t]||t),buat("b",angka(j)));li.append(d,palang);return li}));
  $("tiadapunca").textContent=punca.length?"":"Belum ada pemain yang menanda bahagian mengelirukan.";
  const versi=$("versi").value,semua=[...new Set(maklum.map((e)=>e.appVersion))].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
  $("versi").replaceChildren(new Option("Semua versi",""),...semua.map((v)=>new Option(v,v)));$("versi").value=semua.includes(versi)?versi:"";
  lukisSenarai()}
function lukisSenarai(){
  const pilih=tapis();$("muatturun").disabled=!pilih.length;
  $("tiadamaklum").textContent=pilih.length?"":!maklum.length?"Belum ada maklum balas. Ia muncul di sini sebaik pemain menekan Hantar.":$("status").value==="belum"&&!nilai&&!$("cari").value&&!$("versi").value?"Semua maklum balas sudah diselesaikan.":"Tiada maklum balas yang sepadan dengan tapisan ini.";
  $("senarai").replaceChildren(...pilih.map((e)=>{
    const li=buat("li",undefined,e.selesai?"siap":""),skor=buat("p",String(e.rating),"nilai"),isi=buat("div",undefined,"isi"),tindak=buat("div",undefined,"tindak");
    skor.append(buat("small","/5"));isi.append(buat("p",e.note||"(tiada nota)"));
    if(e.confusion.length)isi.append(buat("p","Mengelirukan: "+e.confusion.map((t)=>LABEL[t]||t).join(", ")));
    isi.append(buat("p",masa(e.createdAt)+", versi "+e.appVersion+(e.deliveries===null?"":", "+e.deliveries+" penghantaran"),"nota"));
    const t=buat("button",e.selesai?"Buka semula":"Tanda selesai");t.type="button";
    t.onclick=async()=>{t.disabled=true;const r=await minta("/pemilik/maklum-balas/"+encodeURIComponent(e.id)+"/selesai",e.selesai?"DELETE":"PUT").catch(()=>null);
      if(r&&r.ok){e.selesai=!e.selesai;lapor(e.selesai?"Ditanda selesai.":"Dibuka semula.");lukisMaklum()}else{t.disabled=false;lapor("Tidak dapat menyimpan. Cuba lagi.")}};
    tindak.append(t,tombolPadam("Padam maklum balas bertarikh "+masa(e.createdAt),()=>minta("/pemilik/maklum-balas/"+encodeURIComponent(e.id),"DELETE"),()=>{maklum=maklum.filter((x)=>x!==e);lukisMaklum()}));
    li.append(skor,isi,tindak);return li}))}
for(const id of ["cari","status","versi"])$(id).addEventListener("input",lukisSenarai);
/* Sel yang bermula dengan = + - @ dianggap formula oleh Excel. */
const sel=(v)=>{const s=String(v??"");return '"'+(/^[=+\-@\t\r]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'};
$("muatturun").onclick=()=>{
  const baris=[["Tarikh","Penilaian","Nota","Mengelirukan","Versi","Penghantaran","Selesai"],...tapis().map((e)=>[masa(e.createdAt),e.rating,e.note,e.confusion.map((t)=>LABEL[t]||t).join("; "),e.appVersion,e.deliveries,e.selesai?"ya":"tidak"])];
  const u=URL.createObjectURL(new Blob(["\ufeff"+baris.map((b)=>b.map(sel).join(",")).join("\r\n")],{type:"text/csv"})),a=buat("a");
  a.href=u;a.download="maklum-balas-pemain.csv";a.click();URL.revokeObjectURL(u)};

/* Kedudukan */
function lukisPapan(){
  const ikut=$("susun").value,cari=$("carinama").value.trim().toLowerCase();
  const turun=[...papan].sort((a,b)=>b[ikut]-a[ikut]).map((e,i)=>({e,tempat:i+1})).filter(({e})=>(ikut==="wang"||e.serahanMinggu>0)&&e.nama.toLowerCase().includes(cari));
  $("jadualpapan").hidden=!turun.length;$("jadualpapan").dataset.ikut=ikut;
  $("tiadapapan").textContent=turun.length?"":!papan.length?"Belum ada penghantaran.":cari?"Tiada nama yang sepadan.":"Belum ada penghantaran minggu ini.";
  $("papan").replaceChildren(...turun.map(({e,tempat})=>{
    const r=buat("tr"),akhir=buat("td");akhir.append(tombolPadam("Padam "+e.nama+" daripada papan",()=>minta("/pemilik/papan/"+e.id,"DELETE"),()=>{papan=papan.filter((x)=>x!==e);lukisPapan()}));
    r.append(buat("td",String(tempat)),buat("td",e.nama,"kiri nama"),buat("td",wang(e.wang),"smua"),buat("td",angka(e.serahan),"lebar"),buat("td",wang(e.wangMinggu),"mgg"),buat("td",angka(e.serahanMinggu),"lebar"),akhir);return r}))}
$("carinama").addEventListener("input",lukisPapan);$("susun").addEventListener("input",lukisPapan);

/* Penyokong */
function lukisPenyokong(){
  const p=ringkasan.penyokong;$("webhook").value=location.origin+p.laluan;
  $("webhookapa").textContent=p.terakhir===null?"Belum ada makluman diterima. Selepas menampal alamat, tekan butang ujian di SociaBuzz, kemudian Muat semula di sini.":"Makluman terakhir diterima "+masa(p.terakhir)+".";
  $("jadualkod").hidden=!p.kod.length;$("tiadakod").textContent=p.kod.length?"":"Belum ada kod penyokong.";
  $("bariskod").replaceChildren(...p.kod.map((e)=>{const r=buat("tr"),akhir=buat("td");akhir.append(tombolPadam("Padam kod "+e.kod,()=>minta("/pemilik/penyokong/"+e.kod,"DELETE"),()=>{p.kod=p.kod.filter((x)=>x!==e);lukisPenyokong()}));
    r.append(buat("td",e.kod,"kiri nama"),buat("td",masa(e.masa)),akhir);return r}))}
$("salinwebhook").onclick=async()=>{$("webhook").select();const ok=await navigator.clipboard.writeText($("webhook").value).then(()=>true,()=>false);lapor(ok?"Alamat webhook disalin.":"Tekan Ctrl+C untuk menyalin alamat yang dipilih.")};
$("tambahkod").onsubmit=async(ev)=>{ev.preventDefault();
  const kod=$("kod").value.trim().toUpperCase().replace(/\s+/g,"-"),r=await minta("/pemilik/penyokong/"+encodeURIComponent(kod),"PUT").catch(()=>null);
  if(!r||!r.ok){lapor(r&&r.status===404?"Kod tidak sah. Contoh: SK-7F3K-2Q9M.":"Tidak dapat menyimpan. Cuba lagi.");return}
  $("kod").value="";await muat();lapor(kod+" kini penyokong.")};

/* Muat dan kunci */
function tandaMasa(){$("masa").textContent="Dikemas kini "+new Date().toLocaleTimeString("ms-MY",{hour:"numeric",minute:"2-digit"})}
async function muat(){
  lapor("Memuatkan papan pemuka…");$("segar").disabled=true;
  /* Kunci diuji dengan satu permintaan dahulu, supaya satu kesilapan tidak dikira tiga kali pada had cubaan. */
  const pertama=await minta("/pemilik/ringkasan").catch(()=>null);
  const semua=pertama&&(pertama.ok?await Promise.all([pertama,minta("/pemilik/maklum-balas"),minta("/pemilik/papan")]).catch(()=>null):[pertama]);
  $("segar").disabled=false;
  const gagal=semua&&semua.find((r)=>!r.ok);
  if(!semua||gagal){
    lapor(!semua?"Tiada sambungan ke pelayan. Cuba lagi.":gagal.status===503?"Kunci pemilik belum ditetapkan pada pelayan.":gagal.status===429?"Terlalu banyak cubaan. Cuba lagi selepas satu jam.":gagal.status===401?"Kunci tidak betul.":"Pelayan gagal menjawab. Cuba lagi.");
    if(gagal&&gagal.status===401)ingat("");
    return}
  [ringkasan,maklum,papan]=await Promise.all(semua.map((r)=>r.json()));
  ingat(kunci);lapor("");tandaMasa();
  $("masuk").hidden=true;$("kunci").value="";for(const id of ["nav","segar","keluar","masa"])$(id).hidden=false;
  buka();lukisMaklum();lukisPapan();
}
$("masuk").onsubmit=(ev)=>{ev.preventDefault();kunci=$("kunci").value;muat()};
$("segar").onclick=muat;
$("keluar").onclick=()=>{ingat("");location.reload()};
setInterval(async()=>{
  if(!ringkasan||document.hidden)return;
  const r=await minta("/pemilik/ringkasan").catch(()=>null);if(!r||!r.ok)return;
  ringkasan=await r.json();tandaMasa();if(!$("ringkasan").hidden)lukisRingkasan();if(!$("penyokong").hidden)lukisPenyokong()},60000);
try{kunci=sessionStorage.getItem(SIMPAN)||""}catch{}
if(kunci)muat();
`;
