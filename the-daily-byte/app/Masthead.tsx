import { DELIVERY_HOUR, INSTAGRAM } from "@/lib/format";
import { tagline, tr } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import Countdown from "./Countdown";
import LangSwitch from "./LangSwitch";
import RunButton from "./RunButton";
import SocialLinks from "./SocialLinks";
import { logout } from "./login/actions";

export default async function Masthead({
  left,
  ticker,
  children,
}: {
  left: string;
  /** Manchetes do dia para a faixa que corre embaixo do cabeçalho. */
  ticker?: string[];
  /** Barra de seções. */
  children?: React.ReactNode;
}) {
  const lang = await getLang();
  const t = tr(lang);
  const hour = DELIVERY_HOUR;
  const items = (ticker ?? []).filter(Boolean).slice(0, 10);
  return (
    <header className="mast">
      {/* Barra fina: status, data, contagem, Instagram e ações */}
      <div className="util s-ink">
        <div className="wrap util-in">
          <span className="live mono">
            <i aria-hidden="true" /> {t("ao vivo", "live")}
          </span>
          <span className="util-date mono">{left}</span>
          <Countdown hour={hour} tz={process.env.DIGEST_TZ || "Europe/Dublin"} />
          <a className="util-ig mono" href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer">
            @{INSTAGRAM}
          </a>
          <div className="mast-actions">
            <LangSwitch />
            <RunButton />
            <form action={logout}>
              <button className="btn">{t("Sair", "Log out")}</button>
            </form>
          </div>
        </div>
      </div>

      {/* Hero: logotipo, canais do projeto e subtítulo */}
      <div className="hero s-red grid-bg">
        <div className="wrap hero-in">
          <div className="hero-top">
            <a href="/" className="hero-logo" aria-label={t("The Daily Byte, início", "The Daily Byte, home")}>
              {/* Arquivo oficial do logotipo: não redesenhar. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-horizontal.webp" alt="The Daily Byte" width={1008} height={262} />
            </a>
            <SocialLinks lang={lang} />
          </div>
          <p className="hero-sub">{tagline(lang)}</p>
        </div>
      </div>

      {items.length > 0 && (
        <div className="ticker s-ink" aria-label={t("Manchetes do dia", "Today's headlines")}>
          <div className="ticker-track">
            {[0, 1].map((k) => (
              <div className="ticker-set" key={k} aria-hidden={k === 1}>
                {items.map((t, i) => (
                  <span key={i}>{t}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {children && (
        <nav className="mast-nav s-ink" aria-label={t("Seções", "Sections")}>
          <div className="wrap nav-in">{children}</div>
        </nav>
      )}
    </header>
  );
}
