import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { BRAND_URL, INSTAGRAM } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import CopyButton from "../CopyButton";
import Masthead from "../Masthead";

export async function generateMetadata() {
  return { title: `${tr(await getLang())("Kit da marca", "Brand kit")} · The Daily Byte` };
}

const LOGOS = [
  { name: ["Logo horizontal", "Horizontal logo"], note: ["Hero do site, cabeçalhos, capas largas. Fundo transparente.", "Site hero, headers, wide covers. Transparent background."], src: "/brand/logo-horizontal.png", size: "1008 × 262", wide: true, files: [["PNG", "/brand/logo-horizontal.png"], ["WEBP", "/brand/logo-horizontal.webp"]] },
  { name: ["Logo", "Logo"], note: ["Versão principal, quadrada, no fundo vermelho com grade.", "Main version, square, on the red grid background."], src: "/brand/logo.png", size: "862 × 862", files: [["PNG", "/brand/logo.png"]] },
  { name: ["Monograma", "Monogram"], note: ["Espaços pequenos: favicon, marca d'água, selo.", "Small spaces: favicon, watermark, badge."], src: "/brand/monograma.png", size: "862 × 862", files: [["PNG", "/brand/monograma.png"]] },
  { name: ["Avatar", "Avatar"], note: ["Foto de perfil do Instagram e outras redes.", "Profile picture for Instagram and other networks."], src: "/brand/avatar.png", size: "862 × 862", files: [["PNG", "/brand/avatar.png"]] },
] as const;

const ICONS = [
  [["Ícone 512", "Icon 512"], "/icons/icon-512.png", "512 × 512"],
  [["Ícone 192", "Icon 192"], "/icons/icon-192.png", "192 × 192"],
  [["Apple touch", "Apple touch"], "/icons/apple-touch-icon.png", "180 × 180"],
] as const;

const COLORS = [
  { name: ["Vermelho", "Red"], hex: "#D92D14", rgb: "217 45 20", use: ["Cor principal, fundos de destaque", "Main color, highlight backgrounds"], fg: "#fff" },
  { name: ["Tinta", "Ink"], hex: "#0A0A0A", rgb: "10 10 10", use: ["Texto, painéis escuros", "Text, dark panels"], fg: "#fff" },
  { name: ["Branco", "White"], hex: "#FFFFFF", rgb: "255 255 255", use: ["Painéis e texto sobre vermelho", "Panels and text on red"], fg: "#0A0A0A" },
  { name: ["Papel", "Paper"], hex: "#F4F2EE", rgb: "244 242 238", use: ["Fundo do site", "Site background"], fg: "#0A0A0A" },
  { name: ["Grafite", "Graphite"], hex: "#5C5C5C", rgb: "92 92 92", use: ["Texto secundário", "Secondary text"], fg: "#fff" },
  { name: ["Cinza", "Grey"], hex: "#A8A8A8", rgb: "168 168 168", use: ["Secundário em fundo escuro", "Secondary text on dark"], fg: "#0A0A0A" },
] as const;

const FONTS = [
  { name: "Big Shoulders", role: ["Títulos", "Headlines"], cls: "f-display", sample: ["SUA DOSE DIÁRIA", "YOUR DAILY DOSE"], weights: [700, 800, 900], file: "BigShoulders", gf: "Big+Shoulders" },
  { name: "IBM Plex Sans", role: ["Texto", "Body text"], cls: "f-sans", sample: ["Informação com fonte, todo dia às 6h.", "Sourced information, every day at 6am."], weights: [400, 500, 600, 700], file: "IBMPlexSans", gf: "IBM+Plex+Sans" },
  { name: "IBM Plex Mono", role: ["Rótulos, números e horários", "Labels, numbers and times"], cls: "f-mono", sample: ["[ IA ] #01 · 21:00", "[ AI ] #01 · 21:00"], weights: [400, 500, 600], file: "IBMPlexMono", gf: "IBM+Plex+Mono" },
] as const;

const CAROUSEL = [
  { name: ["1. Capa", "1. Cover"], note: ["Colagem com os 4 temas, logo e data.", "Collage with the 4 topics, logo and date."] },
  { name: ["2. Notícia 01", "2. Story 01"], note: ["Foto original, título e resumo.", "Original photo, title and summary."] },
  { name: ["3. Notícia 02", "3. Story 02"], note: ["Foto larga: título e resumo sobem.", "Wide photo: title and summary move up."] },
  { name: ["4. Notícia 03", "4. Story 03"], note: ["Rosto sempre livre de etiquetas.", "Faces always clear of labels."] },
  { name: ["5. Notícia 04", "5. Story 04"], note: ["Mesma estrutura nas quatro notícias.", "Same structure on all four stories."] },
  { name: ["6. CTA", "6. CTA"], note: ["Logo grande, @ e uma pergunta.", "Large logo, handle and one question."] },
] as const;

export default async function MarcaPage() {
  if (!(await isAuthed())) redirect("/login");

  const t = tr(await getLang());
  const both = (x: readonly [string, string]) => t(x[0], x[1]);

  return (
    <>
      <Masthead left={t("Kit da marca", "Brand kit")} />

      <main className="wrap kit">
        <a className="back" href="/">
          ← {t("Voltar às notícias", "Back to the news")}
        </a>

        <section className="kit-intro">
          <div>
            <p className="kit-eyebrow mono">{t("// kit da marca", "// brand kit")}</p>
            <h1>{t("Tudo da The Daily Byte para baixar", "Everything from The Daily Byte to download")}</h1>
            <p className="kit-lede">
              {t(
                "Logos, ícones, cores e fontes oficiais. Use os arquivos como estão: não redesenhe, não mude as cores do logo. Regras completas no design system.",
                "Official logos, icons, colors and fonts. Use the files as they are: don't redraw the logo or change its colors. Full rules in the design system.",
              )}
            </p>
          </div>
          <div className="kit-actions">
            <a className="btn solid" href="/brand/the-daily-byte-marca.zip" download>
              {t("Baixar tudo", "Download all")} (.zip)
            </a>
            <a className="btn" href={BRAND_URL} target="_blank" rel="noopener noreferrer">
              {t("Ver design system", "See design system")}
            </a>
          </div>
        </section>

        <h2 className="kit-h">
          <span className="mono">01</span> Logos
        </h2>
        <div className="kit-grid">
          {LOGOS.map((l) => (
            <article key={l.src} className={`kit-card${"wide" in l && l.wide ? " wide" : ""}`}>
              <div className={`kit-prev${"wide" in l && l.wide ? " s-red grid-bg" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.src} alt={both(l.name)} />
              </div>
              <div className="kit-meta">
                <h3>{both(l.name)}</h3>
                <p>{both(l.note)}</p>
                <span className="mono kit-size">{l.size} px</span>
                <div className="kit-dl">
                  {l.files.map(([fmt, href]) => (
                    <a key={href} className="btn" href={href} download>
                      ↓ {fmt}
                    </a>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>

        <h2 className="kit-h">
          <span className="mono">02</span> {t("Ícones do app", "App icons")}
        </h2>
        <div className="kit-grid icons">
          {ICONS.map(([name, href, size]) => (
            <article key={href} className="kit-card">
              <div className="kit-prev">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={href} alt={both(name)} className="kit-icon" />
              </div>
              <div className="kit-meta">
                <h3>{both(name)}</h3>
                <span className="mono kit-size">{size} px</span>
                <div className="kit-dl">
                  <a className="btn" href={href} download>
                    ↓ PNG
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>

        <h2 className="kit-h">
          <span className="mono">03</span> {t("Cores", "Colors")}
        </h2>
        <div className="kit-colors">
          {COLORS.map((c) => (
            <article key={c.hex} className="kit-color">
              <div className="kit-swatch" style={{ background: c.hex, color: c.fg }}>
                <b>{both(c.name)}</b>
              </div>
              <div className="kit-meta">
                <span className="mono">{c.hex}</span>
                <span className="mono kit-size">RGB {c.rgb}</span>
                <p>{both(c.use)}</p>
                <CopyButton text={c.hex} label={t("Copiar HEX", "Copy HEX")} />
              </div>
            </article>
          ))}
        </div>
        <p className="kit-note">
          <a href="/brand/cores.txt" download>
            ↓ {t("Baixar a paleta em texto", "Download the palette as text")} (cores.txt)
          </a>
        </p>

        <h2 className="kit-h">
          <span className="mono">04</span> {t("Fontes", "Fonts")}
        </h2>
        <div className="kit-fonts">
          {FONTS.map((f) => (
            <article key={f.name} className="kit-font">
              <p className={`kit-sample ${f.cls}`}>{both(f.sample)}</p>
              <div className="kit-meta">
                <h3>{f.name}</h3>
                <p>{both(f.role)}</p>
                <div className="kit-dl">
                  {f.weights.map((w) => (
                    <a key={w} className="btn" href={`/brand/fonts/${f.file}-${w}.ttf`} download>
                      ↓ {w}
                    </a>
                  ))}
                  <a className="btn" href={`https://fonts.google.com/specimen/${f.gf}`} target="_blank" rel="noopener noreferrer">
                    Google Fonts ↗
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="kit-note">
          {t(
            "Fontes do Google Fonts, licença SIL Open Font License: uso livre, inclusive comercial. Instagram oficial:",
            "Fonts from Google Fonts, SIL Open Font License: free to use, commercially too. Official Instagram:",
          )}{" "}
          <a href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer">
            @{INSTAGRAM}
          </a>
        </p>

        <h2 className="kit-h">
          <span className="mono">05</span> {t("Capa e carrossel", "Cover and carousel")}
        </h2>
        <div className="kit-grid">
          <article className="kit-card wide">
            <div className="kit-prev tall">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/modelos/reels-capa.webp" width={810} height={1440} loading="lazy" alt={t("Capa de Reels", "Reels cover")} />
            </div>
            <div className="kit-meta">
              <h3>{t("Capa de Reels", "Reels cover")}</h3>
              <p>
                {t(
                  "Modelo aprovado em 24.12.2026. A cada edição mudam as fotos, os títulos, os resumos e a data.",
                  "Template approved on 24.12.2026. Each edition changes the photos, titles, summaries and date.",
                )}
              </p>
              <span className="mono kit-size">1080 × 1920 px</span>
              <div className="kit-dl">
                <a className="btn" href="/brand/modelos/reels-capa.png" download>
                  ↓ PNG
                </a>
                <a className="btn" href="/brand/modelos/the-daily-byte-modelos.zip" download>
                  ↓ {t("As 7 artes", "All 7 images")} (.zip)
                </a>
              </div>
            </div>
          </article>
          {CAROUSEL.map((c, i) => (
            <article key={c.name[0]} className="kit-card">
              <div className="kit-prev">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/brand/modelos/carrossel-${i + 1}.webp`} width={1080} height={1080} loading="lazy" alt={both(c.name)} />
              </div>
              <div className="kit-meta">
                <h3>{both(c.name)}</h3>
                <p>{both(c.note)}</p>
                <span className="mono kit-size">1080 × 1080 px</span>
                <div className="kit-dl">
                  <a className="btn" href={`/brand/modelos/carrossel-${i + 1}.png`} download>
                    ↓ PNG
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="kit-note">
          {t(
            "As artes são da edição de 24.12.2026 e servem de modelo. As fotos são de sites de notícia: ponha a fonte na legenda do post.",
            "These images are from the 24.12.2026 edition and serve as templates. The photos come from news sites: credit the source in the post caption.",
          )}
        </p>
      </main>
    </>
  );
}
