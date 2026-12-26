import { isGnews } from "./gnews";
import { tr, type Lang } from "./i18n";
import type { Digest, Roteiro, Story } from "./types";

/** Todas as notícias que o roteiro pode citar: as da edição e os desdobramentos escolhidos. */
export const roteiroStories = (d: Digest): Story[] => [...d.stories, ...(d.desdobramentos ?? [])];

/**
 * O roteiro com as fontes de cada bloco: o texto do "Copiar com fontes" e do roteiro.md.
 * Links diretos primeiro; os do Google News que não deu para converter vão no fim, marcados.
 */
export function roteiroMarkdown(r: Roteiro, stories: Story[], lang: Lang): string {
  const t = tr(lang);
  const fontes = r.blocos.map((b) => {
    const s = stories.find((x) => x.id === b.storyId);
    const urls = [...(s?.sources ?? [])]
      .sort((a, z) => Number(isGnews(a.url)) - Number(isGnews(z.url)))
      .map((x) => (isGnews(x.url) ? `${x.url} (Google News)` : x.url));
    return `${b.titulo || b.assunto}: ${urls.join(" , ")}`;
  });
  return `${r.titulo}\n\n${r.narracao}\n\n## ${t("FONTES", "SOURCES")}\n\n${fontes.join("\n")}`;
}
