"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { serverText, tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";

/** Busca as notícias de agora, a qualquer hora. O roteiro já escrito continua como está. */
export default function RefreshButton() {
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
          setMsg(t("Buscando nas fontes. Pode levar um ou dois minutos.", "Checking the sources. It can take a minute or two."));
          try {
            const res = await fetch("/api/noticias", { method: "POST" });
            const data = (await res.json().catch(() => ({}))) as { error?: string; date?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            setMsg(t("Notícias atualizadas.", "News updated."));
            router.push(data.date ? `/?d=${data.date}` : "/");
            router.refresh();
          } catch (e) {
            setMsg(`${t("Não atualizou", "Not updated")}: ${serverText((e as Error).message, lang)}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? t("Atualizando…", "Updating…") : t("Atualizar notícias", "Refresh news")}
      </button>
      <small className="run-msg" role="status">
        {msg}
      </small>
    </span>
  );
}
