"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Busca as notícias de agora, a qualquer hora. O roteiro já escrito continua como está. */
export default function RefreshButton() {
  const router = useRouter();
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
          setMsg("Buscando nas fontes. Pode levar um ou dois minutos.");
          try {
            const res = await fetch("/api/noticias", { method: "POST" });
            const data = (await res.json().catch(() => ({}))) as { error?: string; date?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            setMsg("Notícias atualizadas.");
            router.push(data.date ? `/?d=${data.date}` : "/");
            router.refresh();
          } catch (e) {
            setMsg(`Não atualizou: ${(e as Error).message}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Atualizando…" : "Atualizar notícias"}
      </button>
      <small className="run-msg" role="status">
        {msg}
      </small>
    </span>
  );
}
