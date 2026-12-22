import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { translateEditionRoteiro } from "@/lib/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Traduz para o inglês o roteiro já escrito da edição pedida. O original em português não muda. */
export async function POST(req: Request) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { date } = (await req.json().catch(() => ({}))) as { date?: string };
  try {
    const digest = await translateEditionRoteiro(date);
    return NextResponse.json({ ok: true, date: digest.date });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
