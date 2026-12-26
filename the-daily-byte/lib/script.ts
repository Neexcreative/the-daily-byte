import type { Item, Roteiro, Story } from "./types";
import { CATEGORY_LABEL } from "./types";
import { articleText } from "./article";
import { MAIN_PICKS } from "./format";

const MIN_WORDS = 175; // por notícia; abaixo disso o episódio fica curto demais para o YouTube
const WPS = 2.5; // palavras por segundo, fala natural

const VOICE = `Voz: direta, estratégica, humana, prática e confiante. Frases curtas quando a mensagem precisa de impacto. Português do Brasil, falado, fácil de gravar.

Regras gerais:
- Use SOMENTE os fatos que aparecem nas notícias recebidas. Não invente números, nomes, datas ou citações.
- Se só uma fonte reporta, diga "segundo [veículo]". Se for rumor ou não confirmado, deixe isso claro.
- Em geopolítica e temas polêmicos, apresente fatos e atribua opiniões a quem as disse. Sem tomar lado.
- Conecte a notícia a um impacto real para negócios, criadores ou clientes.
- Sem buzzwords e sem promessas irreais. Nunca use: revolucionário, game-changing, segredo, crescimento da noite pro dia, hack de crescimento, 10x, viralizar a qualquer custo.`;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const a = text.search(/[[{]/);
    const closeA = text.lastIndexOf("]");
    const closeO = text.lastIndexOf("}");
    const end = Math.max(closeA, closeO);
    if (a === -1 || end === -1) throw new Error("sem JSON na resposta");
    return JSON.parse(text.slice(a, end + 1));
  }
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

async function geminiOnly(system: string, user: string): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("sem GEMINI_API_KEY na Vercel");
  // Se um modelo estiver sobrecarregado (503) ou sem cota (429), tenta o próximo.
  const models = [
    ...new Set([
      process.env.GEMINI_MODEL || "gemini-flash-latest",
      "gemini-flash-latest",
      "gemini-flash-lite-latest",
      "gemini-2.5-flash-lite",
    ]),
  ];
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.6, maxOutputTokens: 8192 },
  });

  const log: string[] = [];
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body },
        );
      } catch {
        log.push(`${model}: rede`);
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        log.push(`${model}: ${res.status}`);
        await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
        continue;
      }
      if (res.status === 404) {
        log.push(`${model}: não existe`);
        break;
      }
      if (!res.ok) throw new Error(`Gemini ${res.status} (${model})`);
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      try {
        return parseJson(text);
      } catch {
        log.push(`${model}: resposta inválida`);
        break;
      }
    }
  }
  throw new Error(`Gemini indisponível após tentar vários modelos (${log.join(", ")})`);
}

/** Reserva gratuita (Groq) para quando o Gemini estiver fora do ar ou sem cota. */
async function groq(system: string, user: string): Promise<unknown> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("sem GROQ_API_KEY");
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  // Sem response_format json_object: o enrich() espera um array.
  const body = JSON.stringify({
    model,
    temperature: 0.6,
    max_tokens: 8000,
    messages: [
      { role: "system", content: system + "\nResponda em JSON válido." },
      { role: "user", content: user },
    ],
  });

  let status = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body,
    });
    status = res.status;
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`Groq ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const out = parseJson(data.choices?.[0]?.message?.content ?? "");
    if (!Array.isArray(out) && system.includes("array JSON") && out && typeof out === "object") {
      const arr = Object.values(out as Record<string, unknown>).find(Array.isArray);
      if (arr) return arr;
    }
    return out;
  }
  throw new Error(`Groq ${status}`);
}

/** Gemini primeiro; se falhar e houver GROQ_API_KEY, usa o Groq. */
async function gemini(system: string, user: string): Promise<unknown> {
  try {
    return await geminiOnly(system, user);
  } catch (e) {
    const gErr = (e as Error).message;
    if (!process.env.GROQ_API_KEY) throw e;
    try {
      return await groq(system, user);
    } catch (e2) {
      throw new Error(`${gErr} | reserva: ${(e2 as Error).message}`);
    }
  }
}

type Meta = {
  id: string;
  titlePt?: string;
  summary?: string;
  controversy?: number;
  duplicateOf?: string | null;
  relatedPt?: string[];
  titleEn?: string | null;
  summaryEn?: string;
  relatedEn?: string[];
};

/**
 * Uma chamada só: traduz os títulos, escreve o resumo, dá nota de polêmica
 * e junta notícias que tratam do mesmo fato.
 */
export async function enrich(
  stories: Story[],
  items: Item[],
): Promise<{ stories: Story[]; error?: string }> {
  if (!stories.length) return { stories };
  const snippets = new Map(items.map((i) => [i.link, i.snippet]));
  const list = stories
    .map((s) => {
      const src = s.sources
        .slice(0, 3)
        .map((x) => `  - ${x.name}: ${x.title}. ${(snippets.get(x.url) || "").slice(0, 220)}`)
        .join("\n");
      const rel = (s.related ?? [])
        .slice(0, 5)
        .map((r, i) => `  [${i}] ${r.title} (${r.source})`)
        .join("\n");
      return `id: ${s.id}\ncategoria: ${CATEGORY_LABEL[s.category]}\ntítulo: ${s.title}\nfontes:\n${src}${rel ? `\noutros fatos do mesmo assunto:\n${rel}` : ""}`;
    })
    .join("\n\n");

  const system = `Você é editor de um jornal diário de tecnologia, IA e geopolítica da tecnologia. Recebe uma lista de notícias e devolve, para cada uma:
- "id": o mesmo id recebido.
- "titlePt": manchete em português do Brasil, estilo jornal, até 100 caracteres.
- "summary": resumo em 2 frases em português do Brasil, só com fatos das fontes.
- "titleEn": null se o título recebido já está em inglês; se não, a manchete em inglês, até 100 caracteres.
- "summaryEn": o mesmo resumo de 2 frases, em inglês.
- "controversy": inteiro de 1 a 10 indicando o quanto o assunto é polêmico, disputado ou gera debate (conflitos, proibições, processos, demissões, escândalos, segurança, ética, tensão EUA e China). Lançamentos neutros ficam entre 1 e 4.
- "relatedPt": se a notícia tem "outros fatos do mesmo assunto", traduza cada título para português, na mesma ordem, em um array de textos. Sem eles, devolva [].
- "relatedEn": [] se todos esses títulos já estão em inglês; se não, todos eles em inglês, na mesma ordem.
- "duplicateOf": o id de OUTRA notícia da lista que trata do MESMO fato ou evento, ou null. Notícias sobre a mesma pessoa mas fatos diferentes NÃO são duplicadas.

Responda APENAS com um array JSON, sem markdown.`;

  try {
    const raw = await gemini(system, list);
    if (!Array.isArray(raw)) throw new Error("resposta não é uma lista");
    const meta = new Map<string, Meta>();
    for (const m of raw as Meta[]) if (m && typeof m.id === "string") meta.set(m.id, m);

    const copy = new Map<string, Story>();
    for (const s of stories) {
      const m = meta.get(s.id);
      const c = Number(m?.controversy);
      copy.set(s.id, {
        ...s,
        sources: [...s.sources],
        related: s.related?.slice(0, 5).map((r, i) => ({
          ...r,
          titlePt: typeof m?.relatedPt?.[i] === "string" ? m.relatedPt[i] : undefined,
          titleEn: typeof m?.relatedEn?.[i] === "string" ? m.relatedEn[i] : undefined,
        })),
        titlePt: m?.titlePt ? String(m.titlePt) : undefined,
        summary: m?.summary ? String(m.summary) : undefined,
        titleEn: m?.titleEn ? String(m.titleEn) : undefined,
        summaryEn: m?.summaryEn ? String(m.summaryEn) : undefined,
        controversy: Number.isFinite(c) ? Math.min(10, Math.max(1, Math.round(c))) : undefined,
      });
    }

    const removed = new Set<string>();
    for (const s of stories) {
      const dup = meta.get(s.id)?.duplicateOf;
      if (!dup || dup === s.id || !copy.has(dup) || meta.get(dup)?.duplicateOf) continue;
      const target = copy.get(dup)!;
      for (const x of s.sources) {
        if (target.sources.length >= 6) break;
        if (!target.sources.some((y) => y.name.toLowerCase() === x.name.toLowerCase())) {
          target.sources.push(x);
        }
      }
      target.score = Math.max(target.score, s.score) + 1;
      removed.add(s.id);
    }

    const out = stories
      .filter((s) => !removed.has(s.id))
      .map((s) => {
        const c = copy.get(s.id)!;
        const n = c.sources.length;
        c.whyRanked = c.whyRanked.replace(/^\d+ \S+/, `${n} ${n === 1 ? "fonte" : "fontes"}`);
        return c;
      })
      .sort((a, b) => b.score - a.score);
    return { stories: out };
  } catch (e) {
    console.error("enrich error", e);
    return { stories, error: (e as Error).message };
  }
}

type RawRoteiro = {
  titulo?: string;
  apresentacao?: string;
  blocos?: { storyId?: string; assunto?: string; titulo?: string; transicao?: string; texto?: string }[];
  pergunta?: string;
};

const NUM_PT = ["zero", "uma", "duas", "três", "quatro", "cinco", "seis", "sete"];
const UNITS = ["", "primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto", "sétimo", "oitavo", "nono"];
const TENS = ["", "décimo", "vigésimo", "trigésimo", "quadragésimo", "quinquagésimo", "sexagésimo", "septuagésimo", "octogésimo", "nonagésimo"];

/** 3 → "terceiro", 21 → "vigésimo primeiro". A partir de 100, "episódio número 100". */
function ordinal(n: number): string | undefined {
  if (n < 1 || n > 99) return undefined;
  return [TENS[Math.floor(n / 10)], UNITS[n % 10]].filter(Boolean).join(" ");
}

function abertura(episodio: number | undefined, apresentacao: string): string {
  const ord = episodio ? ordinal(episodio) : undefined;
  const boasVindas = ord
    ? `Sejam muito bem-vindos ao nosso ${ord} episódio do The Daily Byte.`
    : episodio
      ? `Sejam muito bem-vindos ao episódio número ${episodio} do The Daily Byte.`
      : "Sejam muito bem-vindos a mais um episódio do The Daily Byte.";
  return ["Bom dia, pessoal!", boasVindas, apresentacao.trim(), "Então, vamos direto à primeira notícia."]
    .filter(Boolean)
    .join("\n\n");
}

function encerramento(total: number, pergunta: string, extra = false): string {
  return [
    `E essas foram as ${NUM_PT[total] ?? total} principais notícias${extra ? ", e mais uma extra," : ""} do nosso The Daily Byte de hoje.`,
    "Agora eu quero saber a sua opinião.",
    pergunta.trim(),
    "Deixa sua opinião aqui nos comentários.",
    "E se você quer ficar antenado nas principais notícias e ampliar seus conhecimentos sobre inteligência artificial, tecnologia e inovação, segue o perfil.",
    "Muito obrigado por acompanhar e até o próximo The Daily Byte!",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Roteiro no mesmo formato do arquivo que o Marlon usa para gravar. */
export function roteiroMarkdown(r: Pick<Roteiro, "gancho" | "blocos" | "fechamento">, en = false): string {
  const blocos = r.blocos.map(
    (b, i) =>
      `## ${b.extra ? "EXTRA" : String(i + 1).padStart(2, "0")} — ${(b.titulo || b.assunto).toUpperCase()}\n\n${[b.transicao, b.texto]
        .filter(Boolean)
        .join("\n\n")}`,
  );
  return [`## ${en ? "INTRODUCTION" : "INTRODUÇÃO"}\n\n${r.gancho}`, ...blocos, `## ${en ? "CLOSING" : "ENCERRAMENTO"}\n\n${r.fechamento}`].join("\n\n");
}

const STYLE_SAMPLE = `## 03 — HACKERS ESTÃO UTILIZANDO INTELIGÊNCIA ARTIFICIAL

Agora, uma notícia que merece bastante atenção, principalmente se você possui uma empresa ou trabalha com tecnologia.

A Microsoft publicou um relatório revelando que grupos de hackers associados à China e à Coreia do Norte estão utilizando uma ferramenta de inteligência artificial chamada ARTEX.

Essa ferramenta utiliza agentes de IA para automatizar determinadas atividades relacionadas a ataques cibernéticos.

Mas o que são agentes de inteligência artificial?

Diferentemente de um chatbot convencional, que normalmente responde às nossas perguntas, um agente de IA pode receber um objetivo e executar diversas tarefas com um determinado nível de autonomia.

E é justamente essa capacidade que está sendo utilizada por criminosos para acelerar ataques contra empresas.

Segundo a Microsoft, em alguns casos investigados, os invasores conseguiram obter acesso privilegiado à infraestrutura de organizações em menos de três horas.

O mais preocupante não é necessariamente o surgimento de novas técnicas de invasão, mas a velocidade com que essas atividades podem ser realizadas.

Por isso, se você possui uma empresa, um website ou utiliza serviços de armazenamento em nuvem, é cada vez mais importante manter seus sistemas atualizados, utilizar autenticação em dois fatores e controlar as permissões de acesso às suas informações.

A inteligência artificial está aumentando a produtividade das empresas, mas também está aumentando a capacidade operacional dos criminosos.`;

/**
 * Escreve o roteiro do episódio: vídeo longo para o YouTube (uns 6 a 9 minutos),
 * com 4 notícias. Cada bloco funciona sozinho como corte para o Instagram.
 * Com `picked`, usa todas as notícias recebidas, na ordem recebida; sem isso, a IA escolhe.
 */
export async function writeRoteiro(
  stories: Story[],
  opts: { previous?: Roteiro; episodio?: number; picked?: boolean } = {},
): Promise<{ roteiro?: Roteiro; error?: string }> {
  const candidates = opts.picked
    ? stories
    : [...stories]
        .sort((a, b) => (b.controversy ?? 0) - (a.controversy ?? 0) || b.score - a.score)
        .slice(0, 6);
  if (candidates.length < 2) return { error: "poucas notícias para montar o roteiro" };
  const topics = opts.picked ? candidates.length : Math.min(MAIN_PICKS, candidates.length);
  // A quinta escolhida é a extra: bloco curto no fim, fora da conta das principais.
  const extra = topics > MAIN_PICKS;
  const main = Math.min(MAIN_PICKS, topics);

  // Texto das matérias: o resumo de 2 frases não sustenta um bloco de 1 a 2 minutos.
  const material = await Promise.all(
    candidates.map(async (s) => {
      const texts = await Promise.all(s.sources.slice(0, 3).map((x) => articleText(x.url)));
      return texts.sort((a, b) => b.length - a.length)[0] ?? "";
    }),
  );

  const list = candidates
    .map((s, i) => {
      const related = (s.related ?? []).map((r) => `  - ${r.titlePt ?? r.title} (${r.source})`).join("\n");
      return [
        `id: ${s.id}`,
        `polêmica: ${s.controversy ?? "?"}/10`,
        `categoria: ${CATEGORY_LABEL[s.category]}`,
        `título: ${s.titlePt ?? s.title}`,
        `resumo: ${s.summary ?? ""}`,
        `fontes: ${s.sources.map((x) => `${x.name} ("${x.title}")`).join("; ")}`,
        related ? `outros fatos do mesmo assunto:\n${related}` : "",
        material[i]
          ? `trecho da matéria (pode estar em inglês):\n${material[i]}`
          : "trecho da matéria: não disponível. Fique no que o título e o resumo dizem e complete com contexto geral, sem inventar fatos.",
        extra && i === main ? "Esta é a notícia EXTRA do episódio." : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n---\n\n");

  const system = `Você escreve o roteiro do episódio diário do The Daily Byte, apresentado pelo Marlon no YouTube. Depois, cada notícia vira um corte separado para o Instagram.

${VOICE}

Jeito de falar do Marlon (siga o exemplo abaixo):
- Português do Brasil, falado, claro e didático. Fala com "você". Parágrafos de 1 a 2 frases, um por linha.
- Atribui sempre a informação: "Segundo o Financial Times", "A Microsoft publicou um relatório".
- Explica o termo ou a empresa que o público pode não conhecer, com uma pergunta retórica: "Mas o que são agentes de inteligência artificial?", "Talvez você nunca tenha ouvido falar dessa empresa".
- Mostra o porquê com "Mas por que...?", "Ou seja", "E existe um detalhe muito importante nessa história".
- Quando couber, dá um conselho prático para quem tem empresa, website ou trabalha com tecnologia.
- Termina cada notícia com uma frase de conclusão forte, que resume o que está em jogo.
- Pode explicar conceitos gerais (o que é um chip, um agente de IA, uma lei), mas fatos da notícia (números, nomes, datas, citações) só se estiverem no material recebido.

Exemplo de um bloco no estilo certo:
${STYLE_SAMPLE}

Estrutura:
${
    opts.picked
      ? `- Use TODAS as ${topics} notícias da lista, uma por bloco, na MESMA ordem em que aparecem. O Marlon já escolheu: não troque, não junte e não pule nenhuma. Se duas forem do mesmo assunto, não repita os mesmos fatos.${
          extra
            ? `\n- A última é a notícia EXTRA: "texto" de 90 a 140 palavras, e a "transicao" avisa que é um extra (ex.: "E antes de encerrar, eu separei uma notícia extra.").`
            : ""
        }`
      : `- Escolha EXATAMENTE ${topics} notícias da lista, todas sobre fatos diferentes, priorizando as mais polêmicas e com mais material. Ordene para prender a atenção.`
  }
- "apresentacao": 2 a 3 frases que vêm depois do "Bom dia" e das boas-vindas (que o sistema já escreve). Comece com "Hoje eu trouxe ${NUM_PT[main]} notícias importantes sobre ..." e depois uma frase que antecipa os assuntos.${extra ? " Diga também que tem uma notícia extra no final." : ""} Não escreva saudação nem "vamos direto à primeira notícia".
- "blocos": um por notícia, com:
  - "storyId": o id da lista.
  - "assunto": 2 a 4 palavras.
  - "titulo": título do bloco em CAIXA ALTA, até 6 palavras (ex.: "NVIDIA SUSPENDE EXPORTAÇÕES").
  - "transicao": no primeiro bloco, "". Nos outros, UMA frase curta que liga ao bloco anterior (ex.: "E não é apenas a Ásia que está sendo afetada por essa disputa."). Ela só aparece no YouTube.
  - "texto": de 170 a 260 palavras${extra ? " (a extra, de 90 a 140)" : ""}, parágrafos separados por linha em branco (\\n\\n). A primeira frase precisa funcionar SOZINHA como gancho de um vídeo do Instagram: não cite outros blocos nem use "também", "além disso" ou "como vimos" no texto.
- "pergunta": a pergunta para os comentários, sobre a notícia mais polêmica do episódio, em uma frase, no estilo "Você acredita que ...?".
- "titulo": título do episódio para o YouTube, até 70 caracteres.

Responda APENAS com JSON, sem markdown:
{"titulo":"...","apresentacao":"...","blocos":[{"storyId":"...","assunto":"...","titulo":"...","transicao":"...","texto":"..."}],"pergunta":"..."}`;

  let feedback = opts.previous
    ? `\n\nO roteiro anterior se chamava "${opts.previous.titulo}". Escreva uma versão NOVA, com outro ângulo e outras frases.`
    : "";
  let best: Roteiro | undefined;
  let lastError: string | undefined;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = (await gemini(system, list + feedback)) as RawRoteiro;
      const order = candidates.map((s) => s.id);
      const ids = new Set(order);
      const seen = new Set<string>();
      const blocos = (raw.blocos ?? [])
        .filter((b) => b.storyId && ids.has(b.storyId) && b.texto && !seen.has(b.storyId) && seen.add(b.storyId))
        .slice(0, Math.max(5, topics))
        .sort((a, b) => (opts.picked ? order.indexOf(a.storyId!) - order.indexOf(b.storyId!) : 0))
        .map((b, i) => ({
          storyId: String(b.storyId),
          assunto: String(b.assunto ?? ""),
          titulo: String(b.titulo ?? b.assunto ?? "").toUpperCase(),
          transicao: i === 0 ? undefined : String(b.transicao ?? "").trim() || undefined,
          ...(extra && b.storyId === order[main] ? { extra: true } : {}),
          texto: String(b.texto).trim(),
        }));
      const gancho = abertura(opts.episodio, String(raw.apresentacao ?? ""));
      const fechamento = encerramento(blocos.filter((b) => !b.extra).length, String(raw.pergunta ?? ""), blocos.some((b) => b.extra));
      const narracao = roteiroMarkdown({ gancho, blocos, fechamento });
      const spoken = [gancho, ...blocos.flatMap((b) => [b.transicao ?? "", b.texto]), fechamento].join(" ");
      const words = wordCount(spoken);
      const roteiro: Roteiro = {
        titulo: String(raw.titulo ?? "The Daily Byte"),
        episodio: opts.episodio,
        gancho,
        blocos,
        fechamento,
        narracao,
        words,
        seconds: Math.round(words / WPS),
      };
      const ok = blocos.length >= topics && words >= MIN_WORDS * main;
      if (!best || ok || blocos.length > best.blocos.length) best = roteiro;
      if (ok) return { roteiro };
      feedback = `\n\nATENÇÃO: a tentativa anterior teve ${blocos.length} notícias e ${words} palavras. Corrija: exatamente ${topics} notícias com ids da lista, cada "texto" com 170 a 260 palavras${extra ? " (a extra, de 90 a 140)" : ""}.`;
      lastError = `roteiro curto (${words} palavras, ${blocos.length} notícias)`;
    } catch (e) {
      lastError = (e as Error).message;
      break;
    }
  }
  // Faltou uma notícia escolhida: melhor avisar do que trocar o roteiro por um incompleto.
  if (opts.picked && best && best.blocos.length < topics) return { error: "a IA deixou de fora uma notícia escolhida" };
  return best && best.blocos.length ? { roteiro: best, error: lastError } : { error: lastError };
}

/** Traduz o roteiro pronto para o inglês falado, bloco a bloco, sem mudar fatos nem ordem. */
export async function translateRoteiro(r: Roteiro): Promise<Roteiro> {
  const system = `You translate the script of The Daily Byte, a daily tech news show, from Brazilian Portuguese to natural spoken English.
- Keep every fact, number, name, attribution and the order. Add nothing and cut nothing.
- Direct, clear and human, easy to say out loud. Keep the paragraph breaks (\\n\\n).
- "titulo" of each block stays in UPPERCASE, up to 6 words. "transicao" stays "" when it is empty.
- Keep the JSON keys and the number and order of "blocos" exactly as received.

Reply ONLY with JSON, no markdown:
{"titulo":"...","gancho":"...","blocos":[{"assunto":"...","titulo":"...","transicao":"...","texto":"..."}],"fechamento":"..."}`;
  const raw = (await gemini(
    system,
    JSON.stringify({
      titulo: r.titulo,
      gancho: r.gancho,
      blocos: r.blocos.map((b) => ({
        assunto: b.assunto,
        titulo: b.titulo ?? "",
        transicao: b.transicao ?? "",
        texto: b.texto,
      })),
      fechamento: r.fechamento,
    }),
  )) as Partial<Roteiro>;
  const got = raw.blocos ?? [];
  if (!raw.gancho || !raw.fechamento || got.length !== r.blocos.length || got.some((b) => !b?.texto)) {
    throw new Error("a tradução veio incompleta");
  }
  const blocos = r.blocos.map((b, i) => ({
    storyId: b.storyId,
    assunto: String(got[i].assunto || b.assunto),
    titulo: String(got[i].titulo || got[i].assunto || "").toUpperCase() || undefined,
    ...(b.extra ? { extra: true } : {}),
    transicao: b.transicao ? String(got[i].transicao ?? "").trim() || undefined : undefined,
    texto: String(got[i].texto).trim(),
  }));
  const gancho = String(raw.gancho).trim();
  const fechamento = String(raw.fechamento).trim();
  const words = wordCount([gancho, ...blocos.flatMap((b) => [b.transicao ?? "", b.texto]), fechamento].join(" "));
  return {
    ...r,
    titulo: String(raw.titulo || r.titulo),
    gancho,
    blocos,
    fechamento,
    narracao: roteiroMarkdown({ gancho, blocos, fechamento }, true),
    words,
    seconds: Math.round(words / WPS),
  };
}
