import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { MAX_PICKS, MIN_PICKS } from "@/lib/format";
import { roteiroMarkdown, roteiroStories } from "@/lib/roteiro-md";
import { rewriteRoteiro } from "@/lib/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

const validPicks = (x: unknown): x is string[] =>
  Array.isArray(x) &&
  x.length >= MIN_PICKS &&
  x.length <= MAX_PICKS &&
  x.every((id) => typeof id === "string") &&
  new Set(x).size === x.length;

/**
 * Escreve um roteiro novo para a edição pedida, usando as notícias que já foram coletadas.
 * `ids` (opcional): as notícias escolhidas à mão, na ordem do roteiro.
 */
export async function POST(req: Request) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { date, ids } = (await req.json().catch(() => ({}))) as { date?: string; ids?: unknown };
  if (ids !== undefined && !validPicks(ids)) {
    return NextResponse.json({ error: `escolha de ${MIN_PICKS} a ${MAX_PICKS} notícias` }, { status: 400 });
  }
  try {
    const digest = await rewriteRoteiro(date, ids);
    // O roteiro novo é sempre em português: a tradução some ao reescrever.
    const markdown = digest.roteiro ? roteiroMarkdown(digest.roteiro, roteiroStories(digest), "pt") : undefined;
    return NextResponse.json({ ok: true, date: digest.date, titulo: digest.roteiro?.titulo, markdown });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
