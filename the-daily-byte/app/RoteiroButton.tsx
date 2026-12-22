"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { serverText, tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";

/** Pede um roteiro novo para a edição, sem coletar as notícias de novo. */
export default function RoteiroButton({ date, label }: { date?: string; label?: string }) {
  const router = useRouter();
  const lang = useLang();
  const t = tr(lang);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <span className="run">
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          try {
            const res = await fetch("/api/roteiro", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ date }),
            });
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            router.refresh();
          } catch (e) {
            setMsg(`${t("Não deu certo", "It didn't work")}: ${serverText((e as Error).message, lang)}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? t("Escrevendo…", "Writing…") : (label ?? t("Novo roteiro", "New script"))}
      </button>
      {msg && <small className="run-msg">{msg}</small>}
    </span>
  );
}
