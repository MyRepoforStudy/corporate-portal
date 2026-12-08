import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { COMPASS_HELP_KEY, parseCompassHelp, type CompassHelpSettings } from "@/lib/compass-help";

/** The saved "Тебе помогут" cards, or null when nothing was saved yet. Never throws: the Compass page must open. */
export async function getCompassHelp(): Promise<CompassHelpSettings | null> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: COMPASS_HELP_KEY } });
    return row ? parseCompassHelp(row.value) : null;
  } catch {
    return null;
  }
}

export async function saveCompassHelp(value: CompassHelpSettings): Promise<CompassHelpSettings> {
  const json = {
    showManager: value.showManager,
    cards: value.cards.map((card) => ({
      title: card.title,
      employeeId: card.employeeId,
      text: card.text,
      email: card.email,
      phone: card.phone,
      translations: card.translations ?? {},
    })),
  } satisfies Prisma.InputJsonObject;
  await prisma.siteSetting.upsert({
    where: { key: COMPASS_HELP_KEY },
    create: { key: COMPASS_HELP_KEY, value: json },
    update: { value: json },
  });
  return value;
}

/** The departments the page used before the cards could be edited: the first one named "...HR..." / "...IT...". */
export async function legacyHelpDepartments() {
  const include = { headEmployee: { include: { position: true } } } as const;
  const [hr, it] = await Promise.all([
    prisma.department.findFirst({ where: { name: { contains: "HR", mode: "insensitive" } }, include }),
    prisma.department.findFirst({ where: { name: { contains: "IT", mode: "insensitive" } }, include }),
  ]);
  return { hrHead: hr?.headEmployee ?? null, itHead: it?.headEmployee ?? null };
}
