"use client";

import { useRouter } from "next/navigation";
import { LANG_COOKIE, tr, type Lang } from "@/lib/i18n";
import { useLang } from "./LangProvider";

const OPTIONS: { id: Lang; short: string; name: string; html: string }[] = [
  { id: "pt", short: "PT", name: "Português (Brasil)", html: "pt-BR" },
  { id: "en", short: "EN", name: "English", html: "en" },
];

/** Troca o idioma do site sem sair da página. A escolha fica salva por um ano. */
export default function LangSwitch() {
  const lang = useLang();
  const router = useRouter();
  return (
    <div className="lang mono" role="group" aria-label={tr(lang)("Idioma", "Language")}>
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          lang={o.html}
          title={o.name}
          aria-label={o.name}
          aria-pressed={lang === o.id}
          onClick={() => {
            document.cookie = `${LANG_COOKIE}=${o.id}; path=/; max-age=31536000; samesite=lax`;
            router.refresh();
          }}
        >
          {o.short}
        </button>
      ))}
    </div>
  );
}
