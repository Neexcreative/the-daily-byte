"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Escreve o roteiro de hoje. As notícias já chegam sozinhas às 6h. */
export default function RunButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <span className="run">
      <button
        className="btn solid"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("Escrevendo o roteiro com as notícias de hoje. Leva alguns segundos.");
          try {
            const res = await fetch("/api/run", { method: "POST" });
            const data = (await res.json().catch(() => ({}))) as { error?: string; date?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            setMsg("");
            router.push(data.date ? `/?d=${data.date}` : "/");
            router.refresh();
          } catch (e) {
            setMsg(`Falhou (${(e as Error).message}). Tenta de novo.`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Escrevendo…" : "Gerar roteiro"}
      </button>
      {msg && <small className="run-msg">{msg}</small>}
    </span>
  );
}
