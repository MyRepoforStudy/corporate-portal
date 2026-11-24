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
import { getCompassHelp, legacyHelpDepartments } from "@/lib/compass-help-db";
import { findManager } from "@/lib/compass-manager";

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

  const employee = user.employee;

  const [colleagues, helpSettings, manager, resourceLinks, tips, faqItems] = await Promise.all([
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
    const byId = new Map(people.map((person) => [person.id, person]));
    helpContacts = helpSettings.cards
      .map((card) => ({
        label: card.title,
        employee: card.employeeId ? byId.get(card.employeeId) ?? null : null,
        text: card.text,
        email: card.email,
        phone: card.phone,
      }))
      // a card whose only content was an employee who has since left disappears instead of showing an empty box
      .filter((card) => card.employee || card.text || card.email || card.phone);
    if (helpSettings.showManager) helpContacts.push(managerContact);
  } else {
    const { hrHead, itHead } = await legacyHelpDepartments();
    helpContacts = [
      { label: dict.compass.helpHrLabel, employee: hrHead, fallbackText: dict.compass.helpHrFallback },
      { label: dict.compass.helpItLabel, employee: itHead, fallbackText: dict.compass.helpItFallback },
      managerContact,
    ];
  }

  return (
    <div className="max-w-4xl space-y-6">
      {employee ? (
        <WelcomeHero
          fullName={employee.fullName}
          positionTitle={employee.position.title}
          departmentName={employee.department.name}
          hireDate={employee.hireDate}
          photoUrl={employee.photoUrl}
          locale={locale}
          title={dict.compass.title}
          subtitle={dict.compass.subtitle}
          hireDateLabel={dict.compass.hireDateLabel}
          openPhotoLabel={dict.common.openPhoto}
          closePhotoLabel={dict.common.close}
        />
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h1 className="text-lg font-semibold text-gray-900">{dict.compass.title.replace("{name}", user.displayName)}</h1>
          <p className="mt-2 text-sm text-gray-500">{dict.compass.notLinked}</p>
        </div>
      )}

      <TeamSection
        colleagues={colleagues}
        locale={locale}
        dict={dict.orgStructure.employeeModal}
        title={dict.compass.teamTitle}
        emptyText={dict.compass.teamEmpty}
      />

      <TipsGrid tips={tips} title={dict.compass.tipsTitle} emptyText={dict.compass.tipsEmpty} />

      <ResourceSection
        resources={resourceLinks}
        title={dict.compass.resourcesTitle}
        emptyText={dict.compass.resourcesEmpty}
        openLabel={dict.compass.openButton}
      />

      {helpContacts.length > 0 && (
        <HelpSection
          contacts={helpContacts}
          title={dict.compass.helpTitle}
          subtitle={dict.compass.helpSubtitle}
          contactLabel={dict.compass.contactButton}
        />
      )}

      <FaqSection items={faqItems} title={dict.compass.faqTitle} emptyText={dict.compass.faqEmpty} />
    </div>
  );
}
