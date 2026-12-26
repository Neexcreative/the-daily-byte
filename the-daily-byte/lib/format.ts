import { locale, type Lang } from "./i18n";

export function longDate(d: string, lang: Lang = "pt"): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString(locale(lang), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Hora local (Dublin) em que as notícias do dia são coletadas sozinhas.
 * Fixa no código de propósito: a antiga variável DIGEST_HOUR da Vercel (21) não vale mais.
 */
export const DELIVERY_HOUR = 6;

/** Perfil oficial no Instagram. */
export const INSTAGRAM = "thedailybyte_26";

/**
 * Canais do projeto, mostrados ao lado do logotipo na hero.
 * Um link sem href fica escondido até ser preenchido.
 */
export const SOCIAL: { name: "YouTube" | "Instagram" | "TikTok"; href: string | null }[] = [
  { name: "YouTube", href: "https://www.youtube.com/@TheDailyByteofc" },
  { name: "Instagram", href: `https://instagram.com/${INSTAGRAM}` },
  { name: "TikTok", href: null },
];

/** Design system da marca (The Daily Byte Brand Digital, no claude.ai). */
export const BRAND_URL = "https://claude.ai/artifact/Y8iCXeaGtGRtUTFsNCG55E";

const KW_STOP = new Set(
  "the a an and or of to in on for with from at by as is are was be new how why what who when after over amid says said report reports us u.s. uk eu ai o os as um uma de da do das dos em no na nos nas por para com que se sobre após diz".split(
    " ",
  ),
);

/**
 * Palavra que representa a notícia na imagem gerada (quando não há foto).
 * Usa a escolhida pela IA; senão, um valor em dinheiro do título; senão, o nome próprio mais longo.
 */
export function keywordOf(
  s: { keyword?: string; title: string; titlePt?: string; titleEn?: string },
  lang: Lang = "pt",
): string {
  if (s.keyword) return s.keyword;
  const money = s.title.match(/\$\s?(\d+(?:[.,]\d+)?)\s?(billion|bn|b|million|mn|m|trillion|tn)?\b/i);
  if (money) {
    const unit = (money[2] ?? "").toLowerCase();
    if (lang === "en") return `$${money[1]}${unit ? unit[0].toUpperCase() : ""}`;
    const suf = unit.startsWith("t") ? " TRI" : unit.startsWith("b") ? " BI" : unit.startsWith("m") ? " MI" : "";
    return `$${money[1]}${suf}`;
  }
  const words = ((lang === "en" ? s.titleEn : s.titlePt) ?? s.title)
    .split(/[^\p{L}\p{N}'’.-]+/u)
    .map((w) => w.replace(/['’]s$/i, "").replace(/[.-]+$/, ""))
    .filter(
      (w, i) =>
        w.length > 2 && /^\p{Lu}/u.test(w) && !KW_STOP.has(w.toLowerCase()) && (i > 0 || /\p{Lu}{2,}/u.test(w)),
    );
  const best = words.sort((a, b) => b.length - a.length)[0];
  return (best ?? "").toUpperCase().slice(0, 14);
}

/** Quantas notícias dá para escolher à mão para um roteiro. */
export const MIN_PICKS = 2;
/** Notícias principais. A escolhida depois delas entra como extra, mais curta, no fim do episódio. */
export const MAIN_PICKS = 4;
export const MAX_PICKS = MAIN_PICKS + 1;

/** Id de um desdobramento. Vem do título original porque o link muda quando o do Google é convertido. */
export function relatedId(title: string): string {
  let h = 0x811c9dc5;
  for (const c of title.trim().toLowerCase()) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
  return `r-${(h >>> 0).toString(16)}`;
}
