import type { CSSProperties } from "react";
import Link from "next/link";
import { CalendarClock, Compass, Search, TreePine } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatWelcome } from "@/lib/i18n/format";
import { BrandPattern } from "@/components/ui/brand-pattern";

/** Lights that read on the red banner (no red): gold, warm white, green, light blue. */
const HERO_LIGHT_COLORS = ["#f2b632", "#fff1bf", "#43b072", "#8cc8ff"];

/** A small string of lights along the top edge of the banner while the New Year greeting is on. */
function HeroLights() {
  return (
    <div aria-hidden="true" className="hero-lights">
      {Array.from({ length: 14 }, (_, i) => (
        <svg key={i} viewBox="0 0 100 20" focusable="false">
          <path className="hl-wire" d="M0 1 Q50 15 100 1" />
          {[0.2, 0.5, 0.8].map((t, j) => {
            const n = i * 3 + j;
            const y = 1 + 28 * t * (1 - t);
            return (
              <ellipse
                key={j}
                className="ny-bulb"
                cx={100 * t}
                cy={y + 4}
                rx="2.4"
                ry="3.3"
                style={
                  {
                    "--c": HERO_LIGHT_COLORS[n % HERO_LIGHT_COLORS.length],
                    "--d": `${-((n * 0.41) % 1.8)}s`,
                  } as CSSProperties
                }
              />
            );
          })}
        </svg>
      ))}
    </div>
  );
}

export function HeroBanner({
  displayName,
  locale,
  dict,
  canBook,
  greeting = null,
}: {
  displayName: string;
  locale: Locale;
  dict: Dictionary["home"];
  /** Only people with booking access get the "book a room" shortcut. */
  canBook: boolean;
  /** The New Year greeting (Admin -> Оформление), already worded; null - none. */
  greeting?: string | null;
}) {
  const actions = [
    ...(canBook ? [{ href: "/bookings", label: dict.quickActions.bookRoom, icon: CalendarClock }] : []),
    { href: "/org-structure", label: dict.quickActions.findEmployee, icon: Search },
    { href: "/compass", label: dict.quickActions.compass, icon: Compass },
  ];

  return (
    <div className="relative flex h-full flex-col justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-7 sm:px-10 sm:py-8">
      <BrandPattern variant="hero" />
      {greeting && <HeroLights />}
      <div className="relative">
        {greeting && (
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-sm font-medium text-white">
            <TreePine className="h-4 w-4 shrink-0" aria-hidden="true" />
            {greeting}
          </p>
        )}
        <p className="text-xl font-semibold text-white sm:text-2xl">{formatWelcome(displayName, locale)}</p>
        <p className="mt-2 max-w-lg text-sm text-brand-50">{dict.tagline}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-white/25 active:scale-[0.97]"
            >
              <action.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
