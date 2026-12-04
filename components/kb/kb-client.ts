// "База знаний": how the editing screens talk to the API (Russian only, like the admin panel).

import { KB_FILE_MAX_BYTES } from "@/lib/kb";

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

/** Why a request failed, in words for the editor. */
export async function errorText(res: Response | null): Promise<string> {
  if (!res) return "Нет связи с сервером. Проверьте сеть и попробуйте ещё раз.";
  if (res.status === 413) {
    return `Сервер не принял файл: он больше, чем разрешает веб-сервер. Администратору: в Nginx нужен client_max_body_size не меньше ${MAX_MB + 5}m.`;
  }
  const body = await res.json().catch(() => null);
  const fieldErrors = body?.details?.fieldErrors as Record<string, string[]> | undefined;
  const formErrors = body?.details?.formErrors as string[] | undefined;
  const first = (fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined) ?? formErrors?.[0];
  return first ?? body?.error ?? "Что-то пошло не так";
}

/** Sends a change; `{ data }` when it is saved, `{ error }` with the reason when not. */
export async function send<T = unknown>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  body?: unknown
): Promise<{ data: T; error?: undefined } | { error: string; data?: undefined }> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!res?.ok) return { error: await errorText(res) };
  return { data: (await res.json().catch(() => null)) as T };
}
