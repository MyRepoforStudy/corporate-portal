import { z } from "zod";
import { SUGGESTION_MAX, SUGGESTION_MIN } from "@/lib/suggestions";

export const suggestionSchema = z.object({
  kind: z.enum(["IDEA", "BUG"]).default("IDEA"),
  text: z
    .string()
    .trim()
    .min(SUGGESTION_MIN, `Опишите подробнее: минимум ${SUGGESTION_MIN} символов`)
    .max(SUGGESTION_MAX, `Не длиннее ${SUGGESTION_MAX} символов`),
  // The page the author was on; anything that is not a path of this site is dropped: no "//host", no
  // backslash (browsers read "/\host" as "//host"), no spaces - it becomes a link in Admin -> Предложения.
  pagePath: z
    .string()
    .trim()
    .max(300)
    .regex(/^\/(?![/\\])[^\\\s]*$/)
    .nullable()
    .optional()
    .catch(null)
    .transform((value) => value ?? null),
});

export const suggestionStatusSchema = z.object({
  status: z.enum(["NEW", "DONE"]),
});
