import { SOCIAL } from "@/lib/format";
import { tr, type Lang } from "@/lib/i18n";

const ICON: Record<(typeof SOCIAL)[number]["name"], React.ReactNode> = {
  YouTube: (
    <path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.8 15V9l5.7 3-5.7 3Z" />
  ),
  Instagram: (
    <path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9-.1-1.3-.1-1.6-.1-4.8s0-3.6.1-4.8C2.4 4 3.9 2.4 7.2 2.3c1.2-.1 1.6-.1 4.8-.1ZM12 0C8.7 0 8.3 0 7.1.1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7 1.2.1 1.6.1 4.9.1s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0Zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9Z" />
  ),
  TikTok: (
    <path d="M16.6 0h-4v16.2a3.5 3.5 0 1 1-3.5-3.5c.3 0 .7 0 1 .1V8.7a7.6 7.6 0 1 0 6.5 7.5V8a9.6 9.6 0 0 0 5.6 1.8v-4A5.6 5.6 0 0 1 16.6 0Z" />
  ),
};

/** YouTube, Instagram e TikTok do projeto, ao lado do logotipo. */
export default function SocialLinks({ lang }: { lang: Lang }) {
  const t = tr(lang);
  const links = SOCIAL.filter((s) => s.href);
  if (!links.length) return null;
  return (
    <ul className="hero-social" aria-label={t("The Daily Byte nas redes", "The Daily Byte on social media")}>
      {links.map((s) => (
        <li key={s.name}>
          <a href={s.href!} target="_blank" rel="noopener noreferrer" aria-label={`${s.name} (${t("abre em nova aba", "opens in a new tab")})`}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
              {ICON[s.name]}
            </svg>
            <span>{s.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
