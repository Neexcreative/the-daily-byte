"use client";

import { useState } from "react";
import { tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";

export default function CopyButton({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const t = tr(useLang());
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          window.prompt(t("Copia manualmente:", "Copy it manually:"), text);
        }
      }}
    >
      {done ? t("Copiado ✓", "Copied ✓") : (label ?? t("Copiar roteiro", "Copy script"))}
    </button>
  );
}
