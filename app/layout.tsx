import type { Metadata } from "next";
import { SessionProvider } from "@/components/providers/session-provider";
import { getTheme } from "@/lib/theme";
// IBM Plex Sans from the project itself (no Google Fonts at build time): defines --font-sans.
import "./fonts/ibm-plex-sans.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "BNK Corporate Portal",
  description: "Внутренний корпоративный портал BNK Commercial Bank",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = getTheme();

  return (
    <html lang="ru" className={theme === "dark" ? "dark" : undefined}>
      <body className="bg-white text-gray-900 antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
