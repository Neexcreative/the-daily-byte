import { NextResponse } from "next/server";
import { DELIVERY_HOUR, localHour, runDigest } from "@/lib/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * A Vercel dispara este endpoint às 5h e às 6h UTC.
 * Só roda quando forem 6h em Dublin (DELIVERY_HOUR): no inverno vale o disparo das 6h UTC,
 * no verão o das 5h UTC. Assim o horário de verão não desloca a coleta.
 * Só coleta as notícias; o roteiro sai quando o Marlon toca em "Gerar roteiro".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const target = DELIVERY_HOUR;
  const hour = localHour();
  if (hour !== target) {
    return NextResponse.json({ skipped: true, localHour: hour, target });
  }
  const digest = await runDigest();
  return NextResponse.json({
    ok: true,
    date: digest.date,
    stories: digest.stories.length,
    diagnostics: digest.diagnostics,
  });
}
