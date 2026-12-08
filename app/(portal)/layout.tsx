import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Header } from "@/components/layout/header";
import { IconSidebar } from "@/components/layout/icon-sidebar";
import { SideDecoration } from "@/components/layout/side-decoration";
import { PortalBackground } from "@/components/layout/portal-background";
import { NewYearHang } from "@/components/layout/new-year-hang";
import { ToastProvider } from "@/components/ui/toast-provider";
import { I18nProvider } from "@/components/i18n-provider";
import { SuggestionProvider } from "@/components/layout/suggestion-button";
import { getAppearance } from "@/lib/appearance-db";
import { resolveLayers } from "@/lib/appearance";
import { getLocale, getDictionary } from "@/lib/i18n";
import { getTheme } from "@/lib/theme";
import { hasBookingAccess } from "@/lib/booking-access";
import { localize } from "@/lib/i18n/content";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }

  const locale = getLocale();
  const dict = getDictionary(locale);
  const theme = getTheme();
  const [resourceRows, user, appearance] = await Promise.all([
    prisma.resourceLink.findMany({ orderBy: [{ order: "asc" }, { title: "asc" }] }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: { employee: { include: { department: true } } },
    }),
    getAppearance(),
  ]);

  // The links (sidebar) and the department (header) in the reader's language.
  const resourceLinks = resourceRows.map((link) => localize(link, ["title", "description"], locale));
  const department = user?.employee ? localize(user.employee.department, ["name"], locale) : null;

  const canBook = hasBookingAccess({ role: session.user.role, canBookRooms: user?.canBookRooms });
  // What is drawn today: the New Year set only within its period (Admin -> Оформление).
  const layers = resolveLayers(appearance);

  return (
    <I18nProvider locale={locale} dict={dict}>
      <ToastProvider>
        <SuggestionProvider dict={dict.suggestion}>
          <PortalBackground layers={layers} />
          <SideDecoration left={!layers.tower && !layers.baubles} right={!layers.baubles} />
          <div className="min-h-screen">
            {/* relative: the New Year garland and ornaments hang from the bottom edge of the header */}
            <div className="relative">
              <Header
                session={session}
                dict={dict}
                locale={locale}
                theme={theme}
                photoUrl={user?.employee?.photoUrl ?? null}
                departmentName={department?.name ?? null}
              />
              <NewYearHang garland={layers.garland} baubles={layers.baubles} />
            </div>
            <div data-page-shell className="page-shell mx-auto flex">
              <IconSidebar dict={dict} canBook={canBook} resourceLinks={resourceLinks} />
              <main className="min-w-0 flex-1 px-6 py-6 lg:px-10">{children}</main>
            </div>
          </div>
        </SuggestionProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
