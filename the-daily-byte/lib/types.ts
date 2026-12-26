export type Category = "ai" | "tech" | "geo" | "market";

export const CATEGORY_LABEL: Record<Category, string> = {
  ai: "IA",
  tech: "Tecnologia",
  geo: "Geopolítica e tech",
  market: "Mercado",
};

export type Item = {
  title: string;
  link: string;
  source: string;
  category: Category;
  publishedAt: number;
  snippet: string;
  weight: number;
  /** Imagem vinda do próprio feed (enclosure, media:content ou <img> no conteúdo). */
  image?: string;
};

export type SourceRef = {
  name: string;
  url: string;
  title: string;
  image?: string;
  /** Link do Google News de onde veio, quando `url` já é o link original da matéria. */
  gnews?: string;
};

export type Story = {
  id: string;
  /** Título original (geralmente em inglês). */
  title: string;
  category: Category;
  score: number;
  whyRanked: string;
  sources: SourceRef[];
  /** Foto principal da notícia (do feed ou og:image da matéria). */
  image?: string;
  /** Preenchidos pela IA. */
  titlePt?: string;
  summary?: string;
  /** Versão em inglês. titleEn só vem quando o título original não é em inglês. */
  titleEn?: string;
  summaryEn?: string;
  /** 1 a 10: o quanto o assunto é polêmico ou gera debate. */
  controversy?: number;
  /** 1 a 2 palavras que resumem o assunto (ex.: NVIDIA, CHIPS, $30 BI). Estampa a imagem gerada quando não há foto. */
  keyword?: string;
  /** Outros fatos do dia sobre o mesmo assunto (mesma empresa, pessoa ou saga). */
  related?: RelatedRef[];
};

export type RelatedRef = { title: string; titlePt?: string; titleEn?: string; url: string; source: string };

export type RoteiroBlock = {
  storyId: string;
  /** 2 a 4 palavras (usado na capa). */
  assunto: string;
  /** Título do bloco no roteiro, em caixa alta (ex.: NVIDIA SUSPENDE EXPORTAÇÕES). */
  titulo?: string;
  /** Frase que liga ao bloco anterior. Só no YouTube: fica fora do corte do Instagram. */
  transicao?: string;
  /** Notícia extra: mais curta, depois das principais. */
  extra?: boolean;
  /** Texto do bloco. Funciona sozinho como corte para o Instagram. */
  texto: string;
};

/** Roteiro do episódio do dia: vídeo longo para o YouTube, com um corte por notícia. */
export type Roteiro = {
  titulo: string;
  /** Número do episódio do The Daily Byte. */
  episodio?: number;
  /** Abertura: saudação, apresentação das notícias e "vamos direto à primeira notícia". */
  gancho: string;
  blocos: RoteiroBlock[];
  fechamento: string;
  narracao: string;
  words: number;
  seconds: number;
  /** Quando este roteiro foi escrito (pode ser depois da coleta, ao pedir um roteiro novo). */
  writtenAt?: string;
  /** Ids das notícias escolhidas à mão, na ordem. Vazio quando a IA escolheu. */
  escolhidas?: string[];
};

export type Digest = {
  date: string;
  /** Número do episódio, fixado quando o primeiro roteiro da edição é escrito. */
  episodio?: number;
  generatedAt: string;
  stories: Story[];
  roteiro?: Roteiro;
  /** Desdobramentos que o roteiro atual usa como notícia própria. Não aparecem na lista da edição. */
  desdobramentos?: Story[];
  /** Tradução para o inglês do roteiro atual, feita sob pedido. Some quando o roteiro é reescrito. */
  roteiroEn?: Roteiro;
  diagnostics: {
    feedsOk: number;
    feedsFailed: string[];
    itemsCollected: number;
    scriptErrors: number;
    emailStatus: string;
    aiError?: string;
  };
};
