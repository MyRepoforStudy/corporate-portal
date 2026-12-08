import { loadOrgData } from "@/lib/org-data";
import { OrgExplorer } from "@/components/org-structure/org-explorer";
import { getLocale, getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function OrgStructureDepartmentPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { highlight?: string };
}) {
  const locale = getLocale();
  const data = await loadOrgData(locale);
  const dict = getDictionary(locale);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{dict.orgStructure.title}</h1>
        <p className="text-sm text-gray-500">{dict.orgStructure.subtitle}</p>
      </div>
      <OrgExplorer
        data={data}
        locale={locale}
        dict={dict.orgStructure}
        start={{ unitId: params.id, leaderId: null, highlightId: searchParams.highlight ?? null }}
      />
    </div>
  );
}
