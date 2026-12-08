import type { Metadata } from "next";
import { SessionProvider } from "@/components/providers/session-provider";
import { getTheme } from "@/lib/theme";
import { getLocale } from "@/lib/i18n";
// IBM Plex Sans from the project itself (no Google Fonts at build time): defines --font-sans.
import "./fonts/ibm-plex-sans.css";
import "./globals.css";

const DESCRIPTION = {
  ru: "Внутренний корпоративный портал BNK Commercial Bank",
  kk: "BNK Commercial Bank ішкі корпоративтік порталы",
  ko: "BNK Commercial Bank 사내 포털",
};

export function generateMetadata(): Metadata {
  return { title: "BNK Corporate Portal", description: DESCRIPTION[getLocale()] };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = getTheme();

  return (
    // lang follows the language picked in the header: screen readers, hyphenation and spell checking use it.
    <html lang={getLocale()} className={theme === "dark" ? "dark" : undefined}>
      <body className="bg-white text-gray-900 antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
