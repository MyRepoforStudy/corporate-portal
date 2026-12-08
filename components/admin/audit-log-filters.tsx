"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAdminI18n } from "@/components/admin/admin-i18n";

const ACTION_OPTIONS = ["CREATE", "UPDATE", "DELETE", "EXPORT"] as const;

export function AuditLogFilters({
  entityTypes,
  actors,
}: {
  entityTypes: string[];
  actors: { id: string; displayName: string }[];
}) {
  const { t, locale } = useAdminI18n();
  const router = useRouter();
  const entityNames: Record<string, string> = t.audit.entities;
  const sections = entityTypes
    .map((type) => ({ type, label: entityNames[type] ?? type }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  const hasFilters = ["action", "entityType", "actorId", "from", "to"].some((key) =>
    searchParams.get(key)
  );

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <label className="mb-1 block text-xs text-gray-500">{t.audit.action}</label>
        <select
          value={searchParams.get("action") ?? ""}
          onChange={(e) => updateParam("action", e.target.value)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">{t.audit.allActions}</option>
          {ACTION_OPTIONS.map((action) => (
            <option key={action} value={action}>
              {t.audit.actions[action]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs text-gray-500">{t.audit.section}</label>
        <select
          value={searchParams.get("entityType") ?? ""}
          onChange={(e) => updateParam("entityType", e.target.value)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">{t.audit.allSections}</option>
          {sections.map(({ type, label }) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs text-gray-500">{t.audit.user}</label>
        <select
          value={searchParams.get("actorId") ?? ""}
          onChange={(e) => updateParam("actorId", e.target.value)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">{t.audit.allUsers}</option>
          {actors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.displayName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs text-gray-500">{t.audit.from}</label>
        <input
          type="date"
          value={searchParams.get("from") ?? ""}
          onChange={(e) => updateParam("from", e.target.value)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-gray-500">{t.audit.to}</label>
        <input
          type="date"
          value={searchParams.get("to") ?? ""}
          onChange={(e) => updateParam("to", e.target.value)}
          className="rounded-md border border-gray-300 bg-white text-gray-900 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {hasFilters && (
        <button
          type="button"
          onClick={() => router.push(pathname)}
          className="rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
        >
          {t.audit.reset}
        </button>
      )}
    </div>
  );
}
