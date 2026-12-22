import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { refreshNews } from "@/lib/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Botão "Atualizar notícias": coleta de novo agora, sem mexer no roteiro e sem mandar e-mail. */
export async function POST() {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const digest = await refreshNews();
    return NextResponse.json({ ok: true, date: digest.date, stories: digest.stories.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
