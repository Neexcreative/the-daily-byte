import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { longDate } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { getDigest, listDates } from "@/lib/store";
import CopyButton from "../CopyButton";
import Masthead from "../Masthead";
import RoteiroButton from "../RoteiroButton";
import TranslateButton from "../TranslateButton";

export const dynamic = "force-dynamic";

/** Um parágrafo por linha, como no roteiro de gravação. */
function Paras({ text }: { text: string }) {
  return (
    <div className="narr">
      {text
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </div>
  );
}

export default async function RoteiroPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  if (!(await isAuthed())) redirect("/login");

  const lang = await getLang();
  const t = tr(lang);
  const { d } = await searchParams;
  const dates = await listDates(14);
  const date = d && dates.includes(d) ? d : dates[0];
  const digest = date ? await getDigest(date) : null;
  // Em inglês, usa a tradução se ela já foi pedida; senão mostra o original com o botão de traduzir.
  const translated = lang === "en" && !!digest?.roteiroEn;
  const r = translated ? digest?.roteiroEn : digest?.roteiro;

  const withSources =
    r && digest
      ? `${r.titulo}\n\n${r.narracao}\n\n## ${t("FONTES", "SOURCES")}\n\n${r.blocos
          .map((b) => {
            const s = digest.stories.find((x) => x.id === b.storyId);
            return `${b.titulo || b.assunto}: ${s?.sources.map((x) => x.url).join(" , ") ?? ""}`;
          })
          .join("\n")}`
      : "";

  return (
    <>
      <Masthead left={[t("Modo gravação", "Recording mode"), date && longDate(date, lang)].filter(Boolean).join(" · ")} />

      <main className="article">
        <a className="back" href={date ? `/?d=${date}` : "/"}>
          ← {t("Voltar às notícias", "Back to the news")}
        </a>

        {!r || !digest ? (
          <div className="empty" style={{ marginTop: 20 }}>
            <p>
              {t(
                "Ainda não há roteiro para esta edição. Volta ao painel e toca em \"Gerar roteiro\".",
                "There is no script for this edition yet. Go back and tap \"Generate script\".",
              )}
            </p>
          </div>
        ) : (
          <>
            <h2 className="headline big" style={{ marginTop: 18 }}>
              {r.titulo}
            </h2>
            <div className="roteiro-head">
              <span>
                {r.episodio ? `${t("Episódio", "Episode")} ${r.episodio} · ` : ""}~{Math.max(1, Math.round(r.seconds / 60))} min · {r.words}{" "}
                {t("palavras", "words")} · {r.blocos.length} {t("notícias", "stories")}
              </span>
              <CopyButton text={r.narracao} label={t("Copiar roteiro", "Copy script")} />
              <CopyButton text={withSources} label={t("Copiar com fontes", "Copy with sources")} />
              <RoteiroButton date={date} />
              {lang === "en" && !translated && <TranslateButton date={date} />}
            </div>

            <div className="block">
              <h4>{t("Introdução", "Introduction")}</h4>
              <Paras text={r.gancho} />
            </div>

            {r.blocos.map((b, i) => {
              const story = digest.stories.find((s) => s.id === b.storyId);
              return (
                <div className="block" key={b.storyId}>
                  <div className="block-head">
                    <h4>
                      {String(i + 1).padStart(2, "0")} · {b.titulo || b.assunto}
                    </h4>
                    <CopyButton text={b.texto} label={t("Copiar corte", "Copy clip")} />
                  </div>
                  {b.transicao && (
                    <p className="transicao">
                      <small>{t("Só no YouTube", "YouTube only")}</small>
                      {b.transicao}
                    </p>
                  )}
                  <Paras text={b.texto} />
                  {story && (
                    <p className="src" style={{ marginTop: 10 }}>
                      {story.sources.map((x) => (
                        <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer">
                          {x.name}
                        </a>
                      ))}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="block">
              <h4>{t("Encerramento", "Closing")}</h4>
              <Paras text={r.fechamento} />
            </div>

            <p className="diag">{t("Confere a fonte original antes de publicar.", "Check the original source before publishing.")}</p>
          </>
        )}
      </main>
    </>
  );
}
