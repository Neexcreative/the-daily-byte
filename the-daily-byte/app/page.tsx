import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import {
  categoryLabel,
  locale,
  relatedTitle,
  serverText,
  storySummary,
  storyTitle,
  tagline,
  tr,
  whyText,
  type Lang,
} from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { BRAND_URL, INSTAGRAM, keywordOf, longDate, relatedId } from "@/lib/format";
import { getDigest, listDates, storageMode } from "@/lib/store";
import type { Category, RelatedRef, Roteiro, Story } from "@/lib/types";
import CopyButton from "./CopyButton";
import Masthead from "./Masthead";
import { PickBar, PickButton, PicksProvider } from "./Picks";
import RefreshButton from "./RefreshButton";
import RoteiroButton from "./RoteiroButton";
import Thumb from "./Thumb";
import TranslateButton from "./TranslateButton";

export const dynamic = "force-dynamic";

const SECTIONS: Category[] = ["ai", "tech", "geo", "market"];

function href(d: string | undefined, c: string | undefined): string {
  const q = new URLSearchParams();
  if (d) q.set("d", d);
  if (c) q.set("c", c);
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

function shortDate(d: string, lang: Lang): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString(locale(lang), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const WPS = 2.5; // palavras por segundo, igual ao cálculo do roteiro
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

/** Em que ponto do vídeo cada notícia começa (abertura em 0:00). */
function timings(r: Roteiro): { blocos: string[]; fechamento: string } {
  let t = words(r.gancho) / WPS;
  const blocos = r.blocos.map((b) => {
    t += words(b.transicao ?? "") / WPS;
    const at = clock(t);
    t += words(b.texto) / WPS;
    return at;
  });
  return { blocos, fechamento: clock(t) };
}

/** Primeira frase do bloco: é o gancho do corte do Instagram. */
const firstLine = (t: string) => t.split(/\n+/)[0].trim();

/** Tamanho de cada cartão no bento: manchete grande, destaques largos e o resto em blocos. */
type Size = "hero" | "tall" | "wide" | "std";
function sizeOf(i: number): Size {
  if (i === 0) return "hero";
  if (i === 1) return "tall";
  if (i === 5) return "wide";
  return "std";
}

// Superfícies alternam como no design system: vermelho, preto e branco.
const SURFACE: Record<Size, string> = { hero: "s-red", tall: "s-ink", wide: "s-white", std: "s-white" };

/** Desdobramentos com o "+" para entrar no roteiro como notícia própria. */
function RelatedList({ items, lang }: { items: RelatedRef[]; lang: Lang }) {
  return (
    <ul>
      {items.map((r) => (
        <li key={r.url}>
          <div>
            <a href={r.url} target="_blank" rel="noopener noreferrer">
              {relatedTitle(r, lang)}
            </a>
            <span>{r.source}</span>
          </div>
          <PickButton id={relatedId(r.title)} title={relatedTitle(r, lang)} mini />
        </li>
      ))}
    </ul>
  );
}

function StoryCard({
  s,
  size,
  inRoteiro,
  index,
  lang,
}: {
  s: Story;
  size: Size;
  inRoteiro: boolean;
  index: number;
  lang: Lang;
}) {
  const t = tr(lang);
  const title = storyTitle(s, lang);
  const summary = storySummary(s, lang);
  const original = title !== s.title ? `Original: ${s.title}` : undefined;
  const lead = s.sources[0]?.url;
  const related = s.related ?? [];
  const showRelated = size === "std" ? 0 : size === "hero" ? 4 : 3;

  return (
    <article className={`tile ${size} ${s.category} ${SURFACE[size]}`}>
      <a className="tile-media" href={lead} target="_blank" rel="noopener noreferrer" tabIndex={-1}>
        <Thumb src={s.image} category={s.category} alt="" keyword={keywordOf(s, lang)} index={index} />
        {inRoteiro && <span className="badge">{t("No roteiro", "In the script")}</span>}
      </a>

      <div className="tile-body">
        <div className="kicker">
          <span className="idx mono">#{String(index + 1).padStart(2, "0")}</span>
          <span className="tag">{categoryLabel(s.category, lang)}</span>
          <span className="meta">{`// ${whyText(s.whyRanked, lang)}`}</span>
          {s.controversy != null && s.controversy >= 6 && (
            <span className={`heat${s.controversy >= 8 ? " hot" : ""}`}>
              {t("Polêmica", "Controversy")} {s.controversy}/10</span>
          )}
        </div>

        {size === "hero" ? (
          // Manchete principal no painel inclinado da marca, com os três filetes e a tarja.
          <div className="pn hero-panel">
            <span className="fil" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="tarja">{t("Hoje", "Today")}</span>
            <h2 className="headline">
              <a href={lead} target="_blank" rel="noopener noreferrer" title={original}>
                {title}
              </a>
            </h2>
          </div>
        ) : (
          <h2 className="headline">
            <a href={lead} target="_blank" rel="noopener noreferrer" title={original}>
              {title}
            </a>
          </h2>
        )}

        {summary && <p className="summary">{summary}</p>}

        {showRelated > 0 && related.length > 0 && (
          <div className="related">
            <h4>{t("Desdobramentos", "Related")}</h4>
            <RelatedList items={related.slice(0, showRelated)} lang={lang} />
          </div>
        )}

        <div className="tile-foot">
          <div className="src">
            {s.sources.slice(0, size === "std" ? 3 : 6).map((x) => (
              <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer">
                {x.name}
              </a>
            ))}
            {size === "std" && s.sources.length > 3 && <span className="more">+{s.sources.length - 3}</span>}
          </div>
          {size === "std" && related.length > 0 && (
            <details className="related-more">
              <summary className="more">
                +{related.length} {related.length === 1 ? t("desdobramento", "related") : t("desdobramentos", "related")}
              </summary>
              <div className="related">
                <RelatedList items={related.slice(0, 5)} lang={lang} />
              </div>
            </details>
          )}
          <PickButton id={s.id} title={title} />
        </div>
      </div>
    </article>
  );
}

function RoteiroPanel({
  roteiro,
  date,
  hasStories,
  translated,
  picked,
  lang,
}: {
  roteiro: Roteiro | undefined;
  date: string | undefined;
  hasStories: boolean;
  /** Se o roteiro mostrado já é a versão em inglês. */
  translated: boolean;
  /** Notícias escolhidas à mão neste roteiro. */
  picked: string[] | undefined;
  lang: Lang;
}) {
  const t = tr(lang);
  const times = roteiro ? timings(roteiro) : undefined;
  const written = roteiro?.writtenAt
    ? new Date(roteiro.writtenAt).toLocaleTimeString(locale(lang), {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: process.env.DIGEST_TZ || "Europe/Dublin",
      })
    : undefined;
  return (
    <aside className="rcol" aria-label={t("Roteiro do dia", "Today's script")}>
      <div className="rbox s-ink">
        <div className="rhead">
          <span className="eyebrow">
            <i />
            {t("Roteiro do dia", "Today's script")}
          </span>
          {roteiro && <span className="pill mono">~{Math.max(1, Math.round(roteiro.seconds / 60))} min</span>}
        </div>

        {roteiro ? (
          <>
            {lang === "en" && !translated && (
              <div className="rtranslate">
                <p>This script is in Portuguese, the language of the show.</p>
                <TranslateButton date={date} />
              </div>
            )}
            <h3 className="rtitle">{roteiro.titulo}</h3>
            <p className="rmeta">
              {roteiro.episodio ? `${t("Episódio", "Episode")} ${roteiro.episodio} · ` : ""}
              {roteiro.blocos.length} {t("notícias", "stories")} · {roteiro.words} {t("palavras", "words")}
              {written && ` · ${t("escrito às", "written at")} ${written}`}
            </p>
            <ol className="rlist">
              {roteiro.blocos.map((b, i) => (
                <li key={b.storyId}>
                  <span className="at mono">{times?.blocos[i]}</span>
                  <b>
                    {b.extra && <span className="extra">Extra</span>}
                    {b.titulo || b.assunto}
                  </b>
                  <p>{firstLine(b.texto)}</p>
                  <div className="rcut">
                    <CopyButton text={b.texto} label={t("Copiar corte", "Copy clip")} />
                    <small>{t("Corte para o Instagram", "Instagram clip")}, ~{clock(words(b.texto) / WPS)}</small>
                  </div>
                </li>
              ))}
            </ol>
            <p className="rclose">
              <span className="at mono">{times?.fechamento}</span>
              {t("Encerramento e pergunta para os comentários", "Closing and question for the comments")}
            </p>
            <div className="ractions">
              <CopyButton text={roteiro.narracao} label={t("Copiar roteiro completo", "Copy full script")} />
              {date && (
                <a className="btn" href={`/roteiro?d=${date}`}>
                  {t("Modo gravação", "Recording mode")} →
                </a>
              )}
            </div>
            <div className="ragain">
              <p>
                {picked
                  ? t(
                      "Este roteiro usa as notícias que você escolheu, e uma nova versão mantém a escolha. Para trocar, marca outras na lista.",
                      "This script uses the stories you picked, and a new version keeps them. To change them, pick others in the list.",
                    )
                  : t(
                      "Não gostou? Pede outra versão, ou marca na lista as notícias que você quer.",
                      "Not happy with it? Ask for another version, or pick the stories you want in the list.",
                    )}
              </p>
              <RoteiroButton date={date} ids={picked} />
            </div>
          </>
        ) : hasStories ? (
          <div className="rempty">
            <p>
              {t(
                "As notícias de hoje já estão aqui. Marca as que você quer no roteiro, ou deixa a IA escolher.",
                "Today's stories are here. Pick the ones you want in the script, or let the AI choose.",
              )}
            </p>
            <RoteiroButton date={date} label={t("Escrever roteiro", "Write script")} />
          </div>
        ) : (
          <p className="rempty">
            {t(
              "Ainda não há notícias nesta edição. Elas chegam sozinhas às 6h. Se precisar antes, toca em \"Atualizar notícias\".",
              "No stories in this edition yet. They arrive on their own at 6am. Need them sooner? Tap \"Refresh news\".",
            )}
          </p>
        )}
      </div>
    </aside>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ d?: string; c?: string }>;
}) {
  if (!(await isAuthed())) redirect("/login");

  const lang = await getLang();
  const t = tr(lang);
  const { d, c } = await searchParams;
  const dates = await listDates(14);
  const current = d && dates.includes(d) ? d : dates[0];
  const digest = current ? await getDigest(current) : null;

  const cat = SECTIONS.find((x) => x === c);
  const all = digest?.stories ?? [];
  const shown = cat ? all.filter((s) => s.category === cat) : all;
  const count = (k: Category) => all.filter((s) => s.category === k).length;
  const inRoteiro = new Set(digest?.roteiro?.blocos.map((b) => b.storyId) ?? []);

  return (
    <PicksProvider date={current} valid={all.flatMap((s) => [s.id, ...(s.related ?? []).map((r) => relatedId(r.title))])}>
      <Masthead 
        left={current ? longDate(current, lang) : t("Sem edição", "No edition")}
        ticker={all.map((s) => storyTitle(s, lang))}
      >
        <ul className="sections">
          <li>
            <a href={href(current, undefined)} aria-current={!cat}>
              {t("Destaques", "Top stories")} <span className="n">[{all.length}]</span>
            </a>
          </li>
          {SECTIONS.map((k) => (
            <li key={k}>
              <a href={href(current, k)} aria-current={cat === k} className={k}>
                {categoryLabel(k, lang)} <span className="n">[{count(k)}]</span>
              </a>
            </li>
          ))}
        </ul>

        {dates.length > 0 && (
          <details className="editions">
            <summary>{t("Edições anteriores", "Past editions")}</summary>
            <ul>
              {dates.map((x) => (
                <li key={x}>
                  <a href={href(x, cat)} aria-current={x === current}>
                    {shortDate(x, lang)}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Masthead>

      <div className="wrap shell">
        <main className="feed">
          <div className="section-title">
            <div>
              <p className="eyebrow">
                <i />
                {`> ${shown.length} ${shown.length === 1 ? t("notícia", "story") : t("notícias", "stories")} · ${t("com fonte", "with sources")}`}
              </p>
              <h2>
                {cat ? categoryLabel(cat, lang) : t("Os destaques de hoje", "Today's top stories")}
                <span className="cursor" aria-hidden="true" />
              </h2>
            </div>
            <RefreshButton />
          </div>

          {!digest && (
            <div className="empty">
              <p>
                <b>{t("Nenhuma edição ainda.", "No editions yet.")}</b>
              </p>
              <p>
                {t(
                  "As notícias chegam sozinhas todo dia às 6h. Se precisar antes, toca em \"Atualizar notícias\".",
                  "News arrives on its own every day at 6am. Need it sooner? Tap \"Refresh news\".",
                )}
              </p>
            </div>
          )}

          {digest && shown.length === 0 && (
            <div className="empty">
              <p>{t("Nenhuma notícia nesta seção hoje.", "No stories in this section today.")}</p>
            </div>
          )}

          <div className="bento">
            {shown.map((s, i) => (
              <StoryCard key={s.id} s={s} size={sizeOf(i)} inRoteiro={inRoteiro.has(s.id)} index={i} lang={lang} />
            ))}
          </div>

          {digest && (
            <p className="diag">
              {t("Gerado em", "Generated on")}{" "}
              {new Date(digest.generatedAt).toLocaleString(locale(lang), {
                timeZone: process.env.DIGEST_TZ || "Europe/Dublin",
              })}{" "}
              · {digest.diagnostics.itemsCollected} {t("itens de", "items from")} {digest.diagnostics.feedsOk} feeds ·{" "}
              {t("e-mail", "email")}:{" "}
              {serverText(digest.diagnostics.emailStatus, lang)} · {t("armazenamento", "storage")}:{" "}
              {serverText(storageMode, lang)}
              {digest.diagnostics.feedsFailed.length > 0 &&
                ` · ${t("feeds com falha", "failed feeds")}: ${digest.diagnostics.feedsFailed.join(", ")}`}
              {digest.diagnostics.aiError && ` · ${t("erro da IA", "AI error")}: ${serverText(digest.diagnostics.aiError, lang)}`}
              . {t("Confere a fonte original antes de publicar.", "Check the original source before publishing.")}
            </p>
          )}
        </main>

        <RoteiroPanel
          roteiro={(lang === "en" && digest?.roteiroEn) || digest?.roteiro}
          picked={digest?.roteiro?.escolhidas}
          translated={lang === "en" && !!digest?.roteiroEn}
          lang={lang}
          date={current}
          hasStories={all.length > 0}
        />
      </div>

      <footer className="foot s-ink">
        <div className="wrap foot-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/avatar.png" alt="" width={56} height={56} />
          <p>{tagline(lang)}</p>
          <a className="mono" href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer">
            @{INSTAGRAM}
          </a>
          <a className="mono" href={BRAND_URL} target="_blank" rel="noopener noreferrer">
            Design system
          </a>
          <a className="mono" href="/marca">
            {t("Kit da marca", "Brand kit")}
          </a>
        </div>
      </footer>
      <PickBar />
    </PicksProvider>
  );
}
