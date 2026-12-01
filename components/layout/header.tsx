import Link from "next/link";
import type { Session } from "next-auth";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationsBell } from "@/components/layout/notifications-bell";
import { SuggestionHeaderButton } from "@/components/layout/suggestion-button";
import { AdminPanelLink } from "@/components/layout/admin-panel-link";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Theme } from "@/lib/theme";

export function Header({
  session,
  dict,
  locale,
  theme,
  photoUrl,
  departmentName,
}: {
  session: Session;
  dict: Dictionary;
  locale: Locale;
  theme: Theme;
  photoUrl: string | null;
  departmentName: string | null;
}) {
  // The admin pages themselves check the role again (app/(portal)/admin/layout.tsx, middleware.ts).
  const canAccessAdmin = session.user.role === "ADMIN" || session.user.role === "HR";

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-3 lg:px-10">
        <Link href="/" className="flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="BNK Commercial Bank" className="h-7 w-auto" />
        </Link>
        {/* min-w-0: the search narrows (down to what is left beside the buttons) instead of pushing the page wider. */}
        <div className="hidden min-w-0 flex-1 justify-center px-4 md:flex lg:px-6">
          <GlobalSearch dict={dict.search} />
        </div>
        <div className="flex items-center gap-3">
          <SuggestionHeaderButton label={dict.suggestion.button} />
          <NotificationsBell dict={dict.notifications} />
          <ThemeToggle theme={theme} dict={dict.common} />
          <LanguageSwitcher locale={locale} />
          {canAccessAdmin && <AdminPanelLink label={dict.nav.admin} />}
          <ProfileMenu
            name={session.user.name ?? ""}
            departmentName={departmentName}
            photoUrl={photoUrl}
            profileLabel={dict.nav.profile}
            adminLabel={canAccessAdmin ? dict.nav.admin : null}
            suggestLabel={dict.suggestion.button}
            signOutLabel={dict.nav.signOut}
          />
        </div>
      </div>
    </header>
  );
}
