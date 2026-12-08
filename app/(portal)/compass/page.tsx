import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocale, getDictionary } from "@/lib/i18n";
import { WelcomeHero } from "@/components/compass/welcome-hero";
import { TeamSection } from "@/components/compass/team-section";
import { TipsGrid } from "@/components/compass/tips-grid";
import { ResourceSection } from "@/components/compass/resource-section";
import { HelpSection, type HelpContact } from "@/components/compass/help-section";
import { FaqSection } from "@/components/compass/faq-section";
import { CompassRoute, type RouteStop } from "@/components/compass/compass-route";
import { AppearScope } from "@/components/ui/appear-scope";
import { daysSince } from "@/lib/tenure";
import { getCompassHelp, legacyHelpDepartments } from "@/lib/compass-help-db";
import { findManager } from "@/lib/compass-manager";
import { localize, localizeStaff, pickText } from "@/lib/i18n/content";

export const dynamic = "force-dynamic";

export default async function CompassPage() {
  const session = await getServerSession(authOptions);
  const locale = getLocale();
  const dict = getDictionary(locale);

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session!.user.id },
    include: {
      employee: { include: { department: true, position: true, workplace: true } },
    },
  });

  // Positions, department names and what HR typed (tips, FAQ, links, help cards) in the reader's language.
  const employee = localizeStaff(user.employee, locale);

  const [colleagueRows, helpSettings, managerRow, resourceRows, tipRows, faqRows] = await Promise.all([
    employee
      ? prisma.employee.findMany({
          where: { departmentId: employee.departmentId, id: { not: employee.id } },
          include: { position: true },
          orderBy: [{ position: { rank: "desc" } }, { fullName: "asc" }],
          take: 6,
        })
      : Promise.resolve([]),
    getCompassHelp(),
    employee ? findManager(employee) : Promise.resolve(null),
    prisma.resourceLink.findMany({ orderBy: [{ order: "asc" }, { title: "asc" }] }),
    prisma.compassTip.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.faqItem.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
  ]);
  const colleagues = colleagueRows.map((colleague) => localizeStaff(colleague, locale));
  const manager = localizeStaff(managerRow, locale);
  const resourceLinks = resourceRows.map((link) => localize(link, ["title", "description"], locale));
  const tips = tipRows.map((tip) => localize(tip, ["title", "content"], locale));
  const faqItems = faqRows.map((item) => localize(item, ["question", "answer"], locale));

  // "Тебе помогут": the cards set in Admin -> Компас новичка; until they are saved - HR and IT found by department
  // name, as before. "Ваш руководитель" is always automatic (see lib/compass-manager.ts).
  const managerContact: HelpContact = {
    label: dict.compass.helpManagerLabel,
    employee: manager,
    fallbackText: dict.compass.helpManagerFallback,
  };
  let helpContacts: HelpContact[];
  if (helpSettings) {
    const ids = helpSettings.cards.map((card) => card.employeeId).filter((id): id is string => Boolean(id));
    const people = ids.length
      ? await prisma.employee.findMany({ where: { id: { in: ids } }, include: { position: true } })
      : [];
    const byId = new Map(people.map((person) => [person.id, localizeStaff(person, locale)]));
    helpContacts = helpSettings.cards
      .map((card) => ({
        label: pickText(card.translations, "title", card.title, locale),
        employee: card.employeeId ? byId.get(card.employeeId) ?? null : null,
        text: pickText(card.translations, "text", card.text, locale),
        email: card.email,
        phone: card.phone,
      }))
      // a card whose only content was an employee who has since left disappears instead of showing an empty box
      .filter((card) => card.employee || card.text || card.email || card.phone);
    if (helpSettings.showManager) helpContacts.push(managerContact);
  } else {
    const { hrHead, itHead } = await legacyHelpDepartments();
    helpContacts = [
      { label: dict.compass.helpHrLabel, employee: localizeStaff(hrHead, locale), fallbackText: dict.compass.helpHrFallback },
      { label: dict.compass.helpItLabel, employee: localizeStaff(itHead, locale), fallbackText: dict.compass.helpItFallback },
      managerContact,
    ];
  }

  // «Маршрут новичка»: the blocks of the page as stops on the line beside it (wide screens).
  const routeStops: RouteStop[] = [
    { id: "compass-start", label: dict.compass.routeStart },
    { id: "compass-team", label: dict.compass.teamTitle },
    { id: "compass-tips", label: dict.compass.tipsTitle },
    { id: "compass-resources", label: dict.compass.resourcesTitle },
    ...(helpContacts.length > 0 ? [{ id: "compass-help", label: dict.compass.helpTitle }] : []),
    { id: "compass-faq", label: dict.compass.faqTitle },
  ];

  return (
    <div className="flex items-start gap-8">
      <CompassRoute title={dict.compass.routeTitle} stops={routeStops} />

      <AppearScope className="min-w-0 max-w-4xl flex-1 space-y-6">
        <div id="compass-start" className="scroll-mt-6">
          {employee ? (
            <WelcomeHero
              fullName={employee.fullName}
              positionTitle={employee.position.title}
              departmentName={employee.department.name}
              hireDate={employee.hireDate}
              daysInBank={employee.hireDate ? daysSince(employee.hireDate) : null}
              photoUrl={employee.photoUrl}
              locale={locale}
              title={dict.compass.title}
              subtitle={dict.compass.subtitle}
              hireDateLabel={dict.compass.hireDateLabel}
              daysInBankForms={dict.compass.daysInBank}
              firstDayText={dict.compass.firstDay}
              openPhotoLabel={dict.common.openPhoto}
              closePhotoLabel={dict.common.close}
            />
          ) : (
            <div className="rounded-lg border border-gray-200 bg-white p-5">
              <h1 className="text-lg font-semibold text-gray-900">
                {dict.compass.title.replace("{name}", user.displayName)}
              </h1>
              <p className="mt-2 text-sm text-gray-500">{dict.compass.notLinked}</p>
            </div>
          )}
        </div>

        <div id="compass-team" className="scroll-mt-6">
          <TeamSection
            colleagues={colleagues}
            locale={locale}
            dict={dict.orgStructure.employeeModal}
            title={dict.compass.teamTitle}
            emptyText={dict.compass.teamEmpty}
          />
        </div>

        <div id="compass-tips" className="scroll-mt-6">
          <TipsGrid tips={tips} title={dict.compass.tipsTitle} emptyText={dict.compass.tipsEmpty} />
        </div>

        <div id="compass-resources" className="scroll-mt-6">
          <ResourceSection
            resources={resourceLinks}
            title={dict.compass.resourcesTitle}
            emptyText={dict.compass.resourcesEmpty}
            openLabel={dict.compass.openButton}
          />
        </div>

        {helpContacts.length > 0 && (
          <div id="compass-help" className="scroll-mt-6">
            <HelpSection
              contacts={helpContacts}
              title={dict.compass.helpTitle}
              subtitle={dict.compass.helpSubtitle}
              contactLabel={dict.compass.contactButton}
            />
          </div>
        )}

        <div id="compass-faq" className="scroll-mt-6">
          <FaqSection
            items={faqItems.map(({ id, question, answer }) => ({ id, question, answer }))}
            title={dict.compass.faqTitle}
            emptyText={dict.compass.faqEmpty}
          />
        </div>
      </AppearScope>
    </div>
  );
}
