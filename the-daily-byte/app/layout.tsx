import type { Metadata, Viewport } from "next";
import { Big_Shoulders, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { htmlLang, tagline } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import LangProvider from "./LangProvider";
import RegisterSW from "./RegisterSW";

// Fontes do design system: Big Shoulders (antiga Big Shoulders Display) nos títulos, IBM Plex Sans no texto, Plex Mono em números e horários.
const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "900"], variable: "--f-display" });
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--f-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-mono" });

const metadata: Metadata = {
  title: "The Daily Byte",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    shortcut: "/brand/avatar.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Daily Byte", statusBarStyle: "black-translucent" },
};

export async function generateMetadata(): Promise<Metadata> {
  return { ...metadata, description: tagline(await getLang()) };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#D92D14",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={htmlLang(lang)} className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <LangProvider lang={lang}>{children}</LangProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
