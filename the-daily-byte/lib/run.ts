import { collect } from "./collect";
import { balance, rank } from "./rank";
import { enrich, translateRoteiro, writeRoteiro } from "./script";
import { fillImages } from "./images";
import { resolveLinks } from "./gnews";
import { getDigest, listDates, nextEpisode, saveDigest } from "./store";
import { sendEmail } from "./email";
import type { Digest, Story } from "./types";
import { DELIVERY_HOUR, relatedId } from "./format";

export { DELIVERY_HOUR };

export function dateKey(tz = process.env.DIGEST_TZ || "Europe/Dublin", at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

export function localHour(tz = process.env.DIGEST_TZ || "Europe/Dublin", at = new Date()): number {
  return (
    Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(at)) % 24
  );
}

/** A notícia escolhida: da edição ou, se for um desdobramento, promovida a notícia própria. */
function findPick(digest: Digest, id: string): Story {
  const story = [...digest.stories, ...(digest.desdobramentos ?? [])].find((s) => s.id === id);
  if (story) return story;
  for (const parent of digest.stories) {
    const r = parent.related?.find((x) => relatedId(x.title) === id);
    if (!r) continue;
    return {
      id,
      title: r.title,
      titlePt: r.titlePt,
      titleEn: r.titleEn,
      category: parent.category,
      score: parent.score,
      whyRanked: parent.whyRanked,
      sources: [{ name: r.source, url: r.url, title: r.title }],
      // A notícia principal vira contexto para a IA.
      related: [{ title: parent.title, titlePt: parent.titlePt, url: parent.sources[0]?.url ?? r.url, source: parent.sources[0]?.name ?? r.source }],
    };
  }
  throw new Error("uma notícia escolhida saiu da edição; atualize a página");
}

/**
 * Numa coleta repetida no mesmo dia, mantém as notícias que o roteiro já escrito usa:
 * a que voltou na coleta nova guarda o id antigo; a que saiu entra no fim da lista.
 */
function keepRoteiroStories(fresh: Story[], prev: Digest | null): Story[] {
  if (!prev?.roteiro) return fresh;
  const out = [...fresh];
  const kept = new Set<string>();
  for (const { storyId } of prev.roteiro.blocos) {
    const old = prev.stories.find((s) => s.id === storyId);
    if (!old || kept.has(old.id)) continue;
    // Link ou título: o Google News às vezes troca o link da mesma matéria.
    // O link do Google guardado em gnews reconhece a mesma matéria antes da conversão.
    const refs = new Set(old.sources.flatMap((x) => [x.url, x.gnews ?? x.url, x.title.toLowerCase()]));
    const i = out.findIndex(
      (s) => !kept.has(s.id) && (s.id === old.id || s.sources.some((x) => refs.has(x.url) || refs.has(x.title.toLowerCase()))),
    );
    if (i >= 0) out[i] = { ...out[i], id: old.id };
    else out.push(old);
    kept.add(old.id);
  }
  return out;
}

/**
 * Coleta, ranqueia e salva as notícias do dia. O roteiro só é escrito quando
 * pedido (withRoteiro): no dia a dia ele sai do botão "Gerar roteiro" do painel.
 */
export async function runDigest(
  opts: { sendMail?: boolean; withRoteiro?: boolean; keepOnFailure?: boolean } = {},
): Promise<Digest> {
  const now = Date.now();
  const date = dateKey();
  // Se o dia já tem edição, a coleta nova não pode apagar o roteiro nem o número do episódio.
  const today = await getDigest(date);

  // Evita repetir o que já saiu no digest anterior.
  const exclude = new Set<string>();
  const dates = await listDates(3);
  for (const d of dates) {
    if (d === date) continue;
    const prev = await getDigest(d);
    // A coleta traz o link do Google; a edição salva pode ter o original. Exclui os dois.
    prev?.stories.forEach((s) =>
      s.sources.forEach((x) => {
        exclude.add(x.url);
        if (x.gnews) exclude.add(x.gnews);
      }),
    );
    break;
  }

  const { items, feedsOk, feedsFailed } = await collect(now);

  // 12 candidatas; a IA junta as que são o mesmo fato e sobram até 10.
  const ranked = rank(items, now, exclude, 12);
  const enriched = await enrich(ranked, items);
  if (opts.keepOnFailure && today?.stories.length) {
    if (!enriched.stories.length) throw new Error("as fontes não trouxeram notícias; mantive as que já estavam");
    if (enriched.error) throw new Error(`a IA falhou e mantive as notícias que já estavam (${enriched.error})`);
  }
  const stories = keepRoteiroStories(balance(enriched.stories, 10), today);
  // Antes das fotos: com o link original dá para ler a og:image da matéria.
  await resolveLinks(stories);
  await fillImages(stories);

  const episodio = opts.withRoteiro && stories.length ? (today?.episodio ?? (await nextEpisode())) : today?.episodio;
  const written: Awaited<ReturnType<typeof writeRoteiro>> = !opts.withRoteiro
    ? {}
    : stories.length
      ? await writeRoteiro(stories, { episodio })
      : { error: "nenhuma notícia coletada" };
  if (written.roteiro) written.roteiro.writtenAt = new Date().toISOString();
  const aiErrors = [enriched.error, written.error].filter(Boolean) as string[];

  const digest: Digest = {
    date,
    episodio,
    generatedAt: new Date(now).toISOString(),
    stories,
    roteiro: written.roteiro ?? today?.roteiro,
    desdobramentos: written.roteiro ? undefined : today?.desdobramentos,
    roteiroEn: written.roteiro ? undefined : today?.roteiroEn,
    diagnostics: {
      feedsOk,
      feedsFailed,
      itemsCollected: items.length,
      scriptErrors: aiErrors.length,
      emailStatus: today?.diagnostics.emailStatus ?? "não enviado",
      aiError: aiErrors.length ? aiErrors.join(" | ") : undefined,
    },
  };

  if (opts.sendMail !== false && stories.length) {
    try {
      digest.diagnostics.emailStatus = await sendEmail(digest);
    } catch (e) {
      digest.diagnostics.emailStatus = `erro: ${(e as Error).message}`;
    }
  }

  await saveDigest(digest);
  return digest;
}

/**
 * O que o botão "Atualizar notícias" faz: coleta de novo agora, a qualquer hora.
 * Não escreve roteiro nem manda e-mail. Se a coleta ou a IA falhar, a edição atual fica intacta.
 */
export function refreshNews(): Promise<Digest> {
  return runDigest({ sendMail: false, keepOnFailure: true });
}

/**
 * Escreve um roteiro novo para uma edição já coletada, sem buscar as notícias de novo.
 * Leva poucos segundos e pode ser chamado a qualquer hora.
 * Com `ids`, o roteiro usa exatamente essas notícias, nessa ordem; sem ids, a IA escolhe.
 */
export async function rewriteRoteiro(date?: string, ids?: string[]): Promise<Digest> {
  const dates = await listDates(14);
  const target = date && dates.includes(date) ? date : dates[0];
  const digest = target ? await getDigest(target) : null;
  if (!digest) throw new Error("nenhuma edição para escrever o roteiro");
  if (!digest.stories.length) throw new Error("a edição não tem notícias");
  const picked = ids?.map((id) => findPick(digest, id));
  const promoted = picked?.filter((p) => !digest.stories.includes(p)) ?? [];

  digest.episodio ??= await nextEpisode();
  // Edições salvas antes da conversão (ou em que ela falhou) ainda têm links do Google.
  await resolveLinks([...promoted, ...digest.stories]);
  const written = await writeRoteiro(picked ?? digest.stories, {
    previous: digest.roteiro,
    episodio: digest.episodio,
    picked: !!picked,
  });
  if (!written.roteiro) throw new Error(written.error ?? "a IA não devolveu roteiro");
  digest.roteiro = { ...written.roteiro, writtenAt: new Date().toISOString(), escolhidas: ids };
  digest.desdobramentos = promoted.length ? promoted : undefined;
  delete digest.roteiroEn;
  await saveDigest(digest);
  return digest;
}

/** Traduz para o inglês o roteiro da edição e guarda junto. O roteiro em português não muda. */
export async function translateEditionRoteiro(date?: string): Promise<Digest> {
  const dates = await listDates(14);
  const target = date && dates.includes(date) ? date : dates[0];
  const digest = target ? await getDigest(target) : null;
  if (!digest?.roteiro) throw new Error("a edição não tem roteiro para traduzir");
  digest.roteiroEn = await translateRoteiro(digest.roteiro);
  await saveDigest(digest);
  return digest;
}

/**
 * O que o botão "Gerar roteiro" faz: escreve o roteiro das notícias de hoje,
 * coletadas às 6h. Se a coleta das 6h não rodou, coleta agora e escreve.
 */
export async function generateTodayRoteiro(): Promise<Digest> {
  const today = dateKey();
  const digest = await getDigest(today);
  if (digest?.stories.length) return rewriteRoteiro(today);
  return runDigest({ sendMail: false, withRoteiro: true });
}
