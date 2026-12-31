/**
 * Pembersih sembang bilik berkod. Berjalan pada pelayan, jadi pelanggan yang diubah suai tidak boleh memintasnya.
 * Ia mengurangkan kata kesat, pautan dan nombor telefon; ia tidak menggantikan pengawasan orang dewasa.
 */
export const SEMBANG_MAKS = 80;
const TUTUP = "***";

/**
 * Ditulis dalam bentuk `rapat`: huruf berulang menjadi satu ("asshole" ialah "ashole").
 * Kata ini ditutup hanya apabila berdiri sendiri, supaya "sial" ditutup tetapi "sosial" tidak.
 */
const KATA =
  /^(?:anjal|babi|bangang|bangsat|bedebah|bodoh|burit|butoh|celaka|haramjadah|jahanam|jalang|jubo|jubor|jubur|kimak|kote|lahanat|lancau|lancap|memek|ngewe|palat|pantat|pelacur|pepek|puki|sial|sialan|sundal|tetek|anal|ashole|bastard|blowjob|bobs|cock|cum|cunt|dick|dildo|fag|fagot|fuk|hentai|jerkof|milf|niga|nude|nudes|penis|porn|porno|pusy|rape|retard|sex|sexy|slut|stfu|vagina|wank|whore|wtf)$/;
/** Akar yang ditutup walaupun disambung dengan perkataan lain. */
const AKAR = /fuck|shit|bitch|pukima|motherf|niger(?!ia)|kontol|ngentot/;
const SAMARAN: Record<string, string> = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };

/** "BaaaB1" dan "babi" menjadi sama. */
function rapat(kata: string): string {
  return kata
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[013457@$!]/g, (c) => SAMARAN[c])
    .replace(/[^\p{L}]/gu, "")
    .replace(/(.)\1+/gu, "$1");
}

function kesat(kata: string): boolean {
  const k = rapat(kata);
  return KATA.test(k) || AKAR.test(k);
}

const PAUTAN =
  /(?:https?:\/\/|www\.)\S*|[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|net|org|my|me|gg|io|co|ly|xyz|info|app|dev|link|site|shop|tv)\b\S*/giu;
const AKAUN = /\S*@[\p{L}\p{N}_.]{3,}/gu;
const NOMBOR = /\+?\p{Nd}(?:[\s().\-_/]*\p{Nd}){6,}/gu;
/** "b a b i": sekurang-kurangnya tiga huruf tunggal berturutan dibaca sebagai satu perkataan. */
const EJA = /(?<![\p{L}\p{N}])[\p{L}\p{N}@$!](?:[\s.\-_*]+[\p{L}\p{N}@$!](?![\p{L}\p{N}])){2,}/gu;

/** `null` = tiada apa-apa untuk dihantar. */
export function bersihSembang(mentah: unknown): string | null {
  if (typeof mentah !== "string") return null;
  const teks = Array.from(
    mentah
      .normalize("NFKC")
      .replace(/\p{Z}|[\t\r\n]/gu, " ")
      .replace(/\p{C}/gu, "")
      .replace(/(\p{M}{2})\p{M}+/gu, "$1")
      .replace(/ +/g, " ")
      .trim(),
  )
    .slice(0, SEMBANG_MAKS)
    .join("");
  if (!teks) return null;
  return teks
    .replace(AKAUN, TUTUP)
    .replace(PAUTAN, TUTUP)
    .replace(NOMBOR, TUTUP)
    .replace(EJA, (s) => (kesat(s) ? TUTUP : s))
    .replace(/[^\s*]+/gu, (s) => (kesat(s) ? TUTUP : s));
}
