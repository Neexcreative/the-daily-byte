"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { MAIN_PICKS, MAX_PICKS, MIN_PICKS } from "@/lib/format";
import { serverText, tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";

type Picks = {
  date?: string;
  /** Notícias escolhidas, na ordem do roteiro. */
  ids: string[];
  /** Enquanto o roteiro é escrito, a escolha fica travada. */
  busy: boolean;
  setBusy: (b: boolean) => void;
  toggle: (id: string) => void;
  clear: () => void;
};

const Ctx = createContext<Picks | null>(null);
/** Null fora da página de notícias (ex.: modo gravação). */
export const usePicks = () => useContext(Ctx);

const key = (date: string) => `tdb-picks:${date}`;

/** Guarda as notícias escolhidas para o roteiro. Sobrevive à troca de seção, que recarrega a página. */
export function PicksProvider({ date, valid, children }: { date?: string; valid: string[]; children: ReactNode }) {
  const [raw, setRaw] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let saved: unknown = [];
    try {
      if (date) saved = JSON.parse(sessionStorage.getItem(key(date)) ?? "[]");
    } catch {
      // Sem armazenamento: a escolha vale só até trocar de página.
    }
    setRaw(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
  }, [date]);

  // Uma coleta nova pode tirar da edição uma notícia que estava marcada.
  const ids = raw.filter((id) => valid.includes(id)).slice(0, MAX_PICKS);

  function save(next: string[]) {
    setRaw(next);
    try {
      if (date) sessionStorage.setItem(key(date), JSON.stringify(next));
    } catch {
      // idem
    }
  }

  const toggle = (id: string) => {
    if (busy) return;
    if (ids.includes(id)) save(ids.filter((x) => x !== id));
    else if (ids.length < MAX_PICKS) save([...ids, id]);
  };

  return <Ctx.Provider value={{ date, ids, busy, setBusy, toggle, clear: () => save([]) }}>{children}</Ctx.Provider>;
}

/** Marca a notícia para o roteiro e mostra a posição dela. `mini` é o "+" ao lado de um desdobramento. */
export function PickButton({ id, title, mini }: { id: string; title: string; mini?: boolean }) {
  const t = tr(useLang());
  const p = usePicks();
  if (!p) return null;
  const n = p.ids.indexOf(id) + 1;
  const full = !n && p.ids.length >= MAX_PICKS;
  return (
    <button
      type="button"
      className={`btn pick${mini ? " mini" : ""}${n ? " solid" : ""}`}
      aria-pressed={n > 0}
      aria-label={`${t("Escolher para o roteiro", "Pick for the script")}: ${title}`}
      disabled={full || p.busy}
      title={full ? t(`Máximo de ${MAX_PICKS} notícias`, `Up to ${MAX_PICKS} stories`) : undefined}
      onClick={() => p.toggle(id)}
    >
      {mini
        ? n || "+"
        : n
          ? `${n} · ${n > MAIN_PICKS ? "Extra" : t("Escolhida", "Picked")}`
          : `+ ${t("Escolher", "Pick")}`}
    </button>
  );
}

/** Barra fixa embaixo, só quando há notícia escolhida ou um roteiro acabou de sair dela. */
export function PickBar() {
  const router = useRouter();
  const lang = useLang();
  const t = tr(lang);
  const p = usePicks();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const n = p?.ids.length ?? 0;

  // Uma escolha nova começa do zero: some o aviso do roteiro anterior.
  useEffect(() => {
    if (n) setDone(false);
    setError("");
  }, [n]);

  if (!p || (!n && !done)) return null;

  async function write() {
    if (!p) return;
    p.setBusy(true);
    setError("");
    try {
      await requestRoteiro(p.date, p.ids);
      setDone(true);
      p.clear();
      router.refresh();
    } catch (e) {
      setError(`${t("Não deu certo", "It didn't work")}: ${serverText((e as Error).message, lang)}`);
    } finally {
      p.setBusy(false);
    }
  }

  return (
    <div className="pickbar s-ink" role="region" aria-label={t("Notícias escolhidas", "Picked stories")}>
      <div className="wrap pickbar-in">
        <p role="status">
          {n ? (
            <>
              <b>
                {n} {n === 1 ? t("escolhida", "picked") : t("escolhidas", "picked")}
              </b>
              <small>
                {error ||
                  (p.busy
                    ? t("Escrevendo o roteiro. Leva alguns segundos.", "Writing the script. It takes a few seconds.")
                    : n < MIN_PICKS
                      ? t(`Escolha pelo menos ${MIN_PICKS}`, `Pick at least ${MIN_PICKS}`)
                      : n === MAX_PICKS
                        ? t(`${MAIN_PICKS} notícias e a última como extra`, `${MAIN_PICKS} stories, with the last one as an extra`)
                        : n === MAIN_PICKS
                          ? t("Cabe mais uma, como extra", "There is room for one more, as an extra")
                          : t("O roteiro segue a ordem da escolha", "The script follows your order"))}
              </small>
            </>
          ) : (
            <b>{t("Roteiro pronto", "Script ready")}</b>
          )}
        </p>
        {n ? (
          <>
            <button type="button" className="btn" disabled={p.busy} onClick={p.clear}>
              {t("Limpar", "Clear")}
            </button>
            <button type="button" className="btn solid" disabled={p.busy || n < MIN_PICKS} onClick={write}>
              {p.busy ? t("Escrevendo…", "Writing…") : t("Gerar roteiro", "Generate script")}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => setDone(false)}>
              {t("Fechar", "Close")}
            </button>
            <a className="btn solid" href={`/roteiro?d=${p.date}`}>
              {t("Ver roteiro", "See script")}
            </a>
          </>
        )}
      </div>
    </div>
  );
}

/** Pede o roteiro com as notícias escolhidas, nesta ordem. */
export async function requestRoteiro(date: string | undefined, ids: string[]): Promise<void> {
  const res = await fetch("/api/roteiro", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, ids }),
  });
  if (res.ok) return;
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  throw new Error(data.error ?? String(res.status));
}
