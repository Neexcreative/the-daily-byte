"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { serverText } from "@/lib/i18n";

/** Só aparece no site em inglês: traduz o roteiro da edição, que é escrito em português. */
export default function TranslateButton({ date }: { date?: string }) {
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
          setMsg("");
          try {
            const res = await fetch("/api/roteiro/traduzir", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ date }),
            });
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            router.refresh();
          } catch (e) {
            setMsg(`Not translated: ${serverText((e as Error).message, "en")}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Translating…" : "Translate to English"}
      </button>
      {msg && <small className="run-msg">{msg}</small>}
    </span>
  );
}
