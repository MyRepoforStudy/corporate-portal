import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APPEARANCE_KEY, DEFAULT_APPEARANCE, parseAppearance, type Appearance } from "@/lib/appearance";

/**
 * The options of the page background. Never throws: until the migration that creates the SiteSetting table
 * has run (or if the database hiccups) the portal must still open, just with the default decoration.
 * Read once per request: the layout and the home page (its greeting) both need it.
 */
export const getAppearance = cache(async (): Promise<Appearance> => {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: APPEARANCE_KEY } });
    return row ? parseAppearance(row.value) : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
});

export async function saveAppearance(value: Appearance): Promise<Appearance> {
  const ny = value.newYear;
  const json = {
    glow: value.glow,
    mountains: value.mountains,
    tower: value.tower,
    snow: value.snow,
    newYear: {
      mode: ny.mode,
      from: ny.from,
      to: ny.to,
      garland: ny.garland,
      baubles: ny.baubles,
      spruces: ny.spruces,
      towerLights: ny.towerLights,
      greeting: ny.greeting,
    },
  } satisfies Prisma.InputJsonObject;
  const row = await prisma.siteSetting.upsert({
    where: { key: APPEARANCE_KEY },
    create: { key: APPEARANCE_KEY, value: json },
    update: { value: json },
  });
  return parseAppearance(row.value);
}
