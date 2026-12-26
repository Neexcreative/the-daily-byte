import type { Category, RelatedRef, Story } from "./types";
import { CATEGORY_LABEL } from "./types";

/** Idiomas do site. Português é o padrão. Este arquivo serve ao servidor e ao navegador. */
export type Lang = "pt" | "en";

export const LANG_COOKIE = "tdb_lang";
export const toLang = (v: string | undefined): Lang => (v === "en" ? "en" : "pt");
export const htmlLang = (l: Lang) => (l === "en" ? "en" : "pt-BR");
export const locale = (l: Lang) => (l === "en" ? "en-GB" : "pt-BR");

/** const t = tr(lang); t("Sair", "Log out") */
export const tr = (l: Lang) => (pt: string, en: string) => (l === "en" ? en : pt);

export const tagline = (l: Lang) =>
  tr(l)(
    "Sua dose diária de conhecimento sobre tech, IA, geopolítica e entretenimento.",
    "Your daily dose of knowledge on tech, AI, geopolitics and entertainment.",
  );

const CATEGORY_EN: Record<Category, string> = {
  ai: "AI",
  tech: "Technology",
  geo: "Geopolitics & tech",
  market: "Markets",
};
export const categoryLabel = (c: Category, l: Lang) => (l === "en" ? CATEGORY_EN : CATEGORY_LABEL)[c];

/** O título original quase sempre já é em inglês; titleEn só existe quando não é. */
export const storyTitle = (s: Story, l: Lang) => (l === "en" ? (s.titleEn ?? s.title) : (s.titlePt ?? s.title));
export const storySummary = (s: Story, l: Lang) => (l === "en" ? s.summaryEn : s.summary);
export const relatedTitle = (r: RelatedRef, l: Lang) =>
  l === "en" ? (r.titleEn ?? r.title) : (r.titlePt ?? r.title);

/** "3 fontes · há 5h" fica guardado em português; aqui vira "3 sources · 5h ago". */
export const whyText = (w: string, l: Lang) =>
  l === "en" ? w.replace(/\bfontes\b/, "sources").replace(/\bfonte\b/, "source").replace(/há (\d+)h/, "$1h ago") : w;

// Mensagens do servidor (erros e diagnóstico) nascem em português.
const SERVER_EN: [string, string][] = [
  ["nenhuma edição para escrever o roteiro", "there is no edition to write a script for"],
  ["uma notícia escolhida saiu da edição; atualize a página", "a picked story left this edition; reload the page"],
  ["a IA deixou de fora uma notícia escolhida", "the AI left out a picked story"],
  ["escolha de 2 a 5 notícias", "pick 2 to 5 stories"],
  ["a edição não tem notícias", "this edition has no stories"],
  ["a edição não tem roteiro para traduzir", "this edition has no script to translate"],
  ["a tradução veio incompleta", "the translation came back incomplete"],
  ["a IA não devolveu roteiro", "the AI returned no script"],
  ["poucas notícias para montar o roteiro", "not enough stories for a script"],
  ["as fontes não trouxeram notícias; mantive as que já estavam", "the sources returned no stories; the current ones were kept"],
  ["a IA falhou e mantive as notícias que já estavam", "the AI failed and the current stories were kept"],
  ["nenhuma notícia coletada", "no stories collected"],
  ["Gemini indisponível após tentar vários modelos", "Gemini unavailable after trying several models"],
  ["resposta não é uma lista", "the response is not a list"],
  ["resposta inválida", "invalid response"],
  ["sem JSON na resposta", "no JSON in the response"],
  ["não existe", "not found"],
  ["reserva:", "fallback:"],
  [": rede", ": network"],
  ["sem GEMINI_API_KEY na Vercel", "GEMINI_API_KEY missing on Vercel"],
  ["ignorado (sem RESEND_API_KEY ou EMAIL_TO)", "skipped (no RESEND_API_KEY or EMAIL_TO)"],
  ["não enviado", "not sent"],
  ["enviado", "sent"],
  ["memória (não persiste)", "memory (not persistent)"],
];
export const serverText = (m: string, l: Lang) =>
  l === "en" ? SERVER_EN.reduce((s, [pt, en]) => s.replaceAll(pt, en), m).replace(/^erro\b/, "error") : m;
