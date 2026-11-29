import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { generateTodayRoteiro } from "@/lib/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Botão "Gerar roteiro": escreve o roteiro com as notícias de hoje (coletadas às 6h).
 * Só coleta de novo se a coleta das 6h não tiver rodado. Não manda e-mail.
 */
export async function POST() {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const digest = await generateTodayRoteiro();
    return NextResponse.json({ ok: true, date: digest.date, titulo: digest.roteiro?.titulo });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
