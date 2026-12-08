// "База знаний": how the editing screens talk to the API, with the messages in the reader's language.

import { KB_FILE_MAX_BYTES } from "@/lib/kb";
import { fill } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n";
import { useI18n } from "@/components/i18n-provider";

const MAX_MB = Math.round(KB_FILE_MAX_BYTES / (1024 * 1024));

export const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
export const captionClass = "mb-1 block text-xs text-gray-500";
export const primaryButton =
  "rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50";
export const secondaryButton =
  "inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50";
export const linkButton = "text-sm text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300";
export const dangerButton = "text-sm text-red-600 hover:underline disabled:opacity-50 dark:text-red-400";
export const errorClass = "text-sm text-red-600 dark:text-red-400";

type Messages = Pick<Dictionary["kbEditor"], "networkError" | "rejectedBySize" | "somethingWrong">;

export type KbSendResult<T> = { data: T; error?: undefined } | { error: string; data?: undefined };

/** Why a request failed, in words for the editor. */
export async function errorText(res: Response | null, t: Messages): Promise<string> {
  if (!res) return t.networkError;
  if (res.status === 413) return fill(t.rejectedBySize, { mb: MAX_MB + 5 });
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const formErrors = body?.details?.formErrors as string[] | undefined;
  const first = (fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined) ?? formErrors?.[0];
  return first ?? body?.error ?? t.somethingWrong;
}

/** Sends a change; `{ data }` when it is saved, `{ error }` with the reason when not. */
export async function send<T = unknown>(
  t: Messages,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  body?: unknown
): Promise<KbSendResult<T>> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!res?.ok) return { error: await errorText(res, t) };
  return { data: (await res.json().catch(() => null)) as T };
}

/** `send` and `errorText` with the messages of the reader's language, and the texts of the editing screens. */
export function useKbApi() {
  const t = useI18n().dict.kbEditor;
  return {
    t,
    send: <T = unknown>(method: "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: unknown) =>
      send<T>(t, method, url, body),
    errorText: (res: Response | null) => errorText(res, t),
  };
}
