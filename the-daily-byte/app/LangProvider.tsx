"use client";

import { createContext, useContext } from "react";
import type { Lang } from "@/lib/i18n";

const Ctx = createContext<Lang>("pt");

export const useLang = () => useContext(Ctx);

export default function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}
