import { z } from "zod";
import {
  HELP_CARDS_MAX,
  HELP_PHONE_MAX,
  HELP_TEXT_MAX,
  HELP_TITLE_MAX,
  type CompassHelpSettings,
} from "@/lib/compass-help-types";
import { translationsSchema } from "@/lib/validations/translations";

// "Тебе помогут" on the Compass page, edited in Admin -> Компас новичка (HR and admin), stored in SiteSetting.
// The checks of what the admin sends and of what is stored. Pure (no database), so it can be tested on its own.

export * from "@/lib/compass-help-types";

const emptyToNull = (value: string | null | undefined) => (value ? value : null);

const helpCardSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Укажите заголовок карточки")
      .max(HELP_TITLE_MAX, `Заголовок карточки — не длиннее ${HELP_TITLE_MAX} символов`),
    employeeId: z.string().cuid().nullable().optional().or(z.literal("")).transform(emptyToNull),
    text: z
      .string()
      .trim()
      .max(HELP_TEXT_MAX, `Текст карточки — не длиннее ${HELP_TEXT_MAX} символов`)
      .nullable()
      .optional()
      .transform(emptyToNull),
    email: z
      .string()
      .trim()
      .max(200)
      .email("Некорректный e-mail в карточке")
      .nullable()
      .optional()
      .or(z.literal(""))
      .transform(emptyToNull),
    phone: z
      .string()
      .trim()
      .max(HELP_PHONE_MAX, `Телефон — не длиннее ${HELP_PHONE_MAX} символов`)
      .nullable()
      .optional()
      .transform(emptyToNull),
    translations: translationsSchema({ title: HELP_TITLE_MAX, text: HELP_TEXT_MAX }),
  })
  .refine((card) => card.employeeId || card.text || card.email || card.phone, {
    message: "Кроме заголовка нужен сотрудник, текст, e-mail или телефон",
  });

export const compassHelpInputSchema = z.object({
  cards: z.array(helpCardSchema).max(HELP_CARDS_MAX, `Не больше ${HELP_CARDS_MAX} карточек`),
  showManager: z.boolean(),
});

/** What is stored; null when there is nothing usable (then the page shows the default cards). */
export function parseCompassHelp(value: unknown): CompassHelpSettings | null {
  const parsed = compassHelpInputSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** One line for the audit log. */
export function describeCompassHelp(settings: CompassHelpSettings): string {
  const titles = settings.cards.map((card) => card.title).join(", ") || "без карточек";
  return `${settings.cards.length} карт. (${titles}); «Ваш руководитель» ${settings.showManager ? "показывается" : "скрыт"}`;
}
