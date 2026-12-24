// Troca os links do Google News pelo link original da matéria.
// O link do Google cai numa página de consentimento e não deixa ler a matéria.
// Os links novos (CBMi...AU_yqL...) não trazem a URL dentro deles: ela vem de um endpoint
// interno do Google News, sem documentação. Se ele falhar ou mudar, o link do Google fica.
import type { Story } from "./types";

const GNEWS = /^https:\/\/news\.google\.com\/(?:rss\/)?articles\/([A-Za-z0-9_-]+)/;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export const isGnews = (url: string) => GNEWS.test(url);

/** Só aceita link http(s) que não seja do próprio Google. */
function okUrl(u: string | undefined): string | undefined {
  if (!u) return undefined;
  try {
    const url = new URL(u);
    if (!/^https?:$/.test(url.protocol)) return undefined;
    if (/(^|\.)google\.[a-z.]+$|(^|\.)gstatic\.com$/i.test(url.hostname)) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Lê a resposta até `enough` dar certo: a página do artigo tem 1 MB e só interessa o começo. */
async function get(url: string, init: RequestInit = {}, enough?: (text: string) => boolean): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      redirect: "follow",
      headers: { "User-Agent": UA, Cookie: "CONSENT=YES+cb; SOCS=CAI", ...init.headers },
    });
    if (!res.ok || !res.body) throw new Error(String(res.status));
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      if (enough?.(text)) break;
    }
    reader.cancel().catch(() => {});
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function decode(id: string): Promise<string | undefined> {
  // Formato antigo: a URL está dentro do próprio id.
  const raw = Buffer.from(id.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("latin1");
  const inline = okUrl(raw.match(/https?:\/\/[\x21-\x7e]+/)?.[0]);
  if (inline) return inline;

  // Formato novo: a página do artigo dá a assinatura e a hora para pedir a URL.
  const html = await get(`https://news.google.com/articles/${id}`, {}, (h) => /data-n-a-sg="[^"]+"/.test(h) && /data-n-a-ts="[^"]+"/.test(h));
  const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const ts = html.match(/data-n-a-ts="([^"]+)"/)?.[1];
  if (!sg || !ts) return undefined;
  const payload = [
    "garturlreq",
    [["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0],
    id,
    Number(ts),
    sg,
  ];
  const body = "f.req=" + encodeURIComponent(JSON.stringify([[["Fbv4je", JSON.stringify(payload), null, "generic"]]]));
  const text = await get("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body,
  });
  const outer = JSON.parse(text.split("\n\n")[1] ?? "null") as unknown[][] | null;
  const inner = outer?.[0]?.[2];
  if (typeof inner !== "string") return undefined;
  const decoded = JSON.parse(inner) as unknown[];
  return okUrl(typeof decoded[1] === "string" ? decoded[1] : undefined);
}

/**
 * Converte os links do Google News das histórias para o link original (até `max` links, em `budgetMs`).
 * O link do Google fica guardado em `gnews`. O que não converter continua como estava.
 * Em cada história, as fontes com link direto passam para a frente.
 */
export async function resolveLinks(
  stories: Story[],
  { max = 48, budgetMs = 45_000 } = {},
): Promise<{ resolved: number; failed: number }> {
  // Uma fonte de cada história por vez: se o tempo acabar, todas já têm algum link direto.
  const lists = stories.map((s) => [...s.sources.map((x) => x.url), ...(s.related ?? []).map((r) => r.url)].filter(isGnews));
  const todo: string[] = [];
  for (let k = 0; lists.some((l) => k < l.length); k++) {
    for (const l of lists) if (k < l.length && !todo.includes(l[k])) todo.push(l[k]);
  }
  todo.splice(max);

  const found = new Map<string, string>();
  const deadline = Date.now() + budgetMs;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < todo.length && Date.now() < deadline) {
      // Se o Google estiver bloqueando, as primeiras já falham: não insiste.
      if (failed >= 5 && found.size === 0) return;
      const url = todo[next++];
      try {
        const real = await decode(url.match(GNEWS)![1]);
        if (real) found.set(url, real);
        else failed++;
      } catch {
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  for (const s of stories) {
    for (const x of s.sources) {
      const real = found.get(x.url);
      if (real) {
        x.gnews = x.url;
        x.url = real;
      }
    }
    for (const r of s.related ?? []) r.url = found.get(r.url) ?? r.url;
    // sort é estável: dentro de cada grupo a ordem do ranking continua.
    s.sources.sort((a, b) => Number(isGnews(a.url)) - Number(isGnews(b.url)));
  }
  return { resolved: found.size, failed };
}
