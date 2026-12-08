import { z } from "zod";
import { translationsSchema } from "@/lib/validations/translations";

export const compassTipSchema = z.object({
  title: z.string().trim().min(2, "Минимум 2 символа").max(100),
  content: z.string().trim().min(2, "Минимум 2 символа").max(2000),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  translations: translationsSchema({ title: 100, content: 2000 }),
});

export type CompassTipInput = z.infer<typeof compassTipSchema>;
