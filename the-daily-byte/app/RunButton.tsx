"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { serverText, tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";

/** Escreve o roteiro de hoje. As notícias já chegam sozinhas às 6h. */
export default function RunButton() {
  const router = useRouter();
  const lang = useLang();
  const t = tr(lang);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <span className="run">
      <button
        className="btn solid"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg(t("Escrevendo o roteiro com as notícias de hoje. Leva alguns segundos.", "Writing the script from today's stories. It takes a few seconds."));
          try {
            const res = await fetch("/api/run", { method: "POST" });
            const data = (await res.json().catch(() => ({}))) as { error?: string; date?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            setMsg("");
            router.push(data.date ? `/?d=${data.date}` : "/");
            router.refresh();
          } catch (e) {
            setMsg(t("Falhou", "Failed") + ` (${serverText((e as Error).message, lang)}). ` + t("Tenta de novo.", "Try again."));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? t("Escrevendo…", "Writing…") : t("Gerar roteiro", "Generate script")}
      </button>
      {msg && <small className="run-msg">{msg}</small>}
    </span>
  );
}
