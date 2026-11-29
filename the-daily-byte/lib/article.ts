// Lê o texto das matérias para o roteiro longo ter fatos suficientes.
// Páginas que não têm a matéria em si (redirecionadores, agregadores, discussões).
const SKIP = /(news\.google\.com|reddit\.com|news\.ycombinator\.com|twitter\.com|x\.com)/i;

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();

/** Texto corrido de uma matéria (parágrafos), até `max` caracteres. Vazio se não der para ler. */
export async function articleText(url: string, max = 2800): Promise<string> {
  if (SKIP.test(url)) return "";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TheDailyByte/1.0; +news digest)",
        Accept: "text/html",
      },
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return "";
    const html = (await res.text()).slice(0, 600_000).replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ");
    const desc = html.match(/<meta[^>]+(?:property|name)=["'](?:og:)?description["'][^>]*content=["']([^"']+)["']/i)?.[1];
    const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => decode(m[1]))
      // Parágrafos curtos costumam ser legenda, crédito ou aviso de cookies.
      .filter((p) => p.length > 80 && !/cookie|subscribe|newsletter|all rights reserved/i.test(p));
    let out = desc ? decode(desc) : "";
    for (const p of paras) {
      if (out.length + p.length > max) break;
      out += (out ? "\n" : "") + p;
    }
    return out.slice(0, max);
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}
