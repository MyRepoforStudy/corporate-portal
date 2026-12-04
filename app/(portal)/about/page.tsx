import { AboutBook } from "@/components/about/about-book";
import { loadAboutChapters } from "@/lib/about-data";
import { getDictionary, getLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

// «О нас»: the Welcome Book of the bank, edited in Админ -> О нас. The texts come in the language of the portal;
// which chapter is open lives in the URL (?chapter=<key>), see components/about/about-book.tsx.
export default async function AboutPage() {
  const locale = getLocale();
  const dict = getDictionary(locale);
  const chapters = await loadAboutChapters(locale);

  return <AboutBook chapters={chapters} locale={locale} dict={dict.about} />;
}
