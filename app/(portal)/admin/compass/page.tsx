import { CompassTipsAdmin } from "@/components/admin/compass-tips-admin";
import { CompassHelpAdmin } from "@/components/admin/compass-help-admin";
import { FaqItemsAdmin } from "@/components/admin/faq-items-admin";
import { getLocale } from "@/lib/i18n";
import { getAdminDictionary } from "@/lib/i18n/admin";

export default function AdminCompassPage() {
  const t = getAdminDictionary(getLocale());
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">{t.compass.title}</h1>
        <p className="text-sm text-gray-500">{t.compass.subtitle}</p>
      </div>
      <CompassHelpAdmin />
      <CompassTipsAdmin />
      <FaqItemsAdmin />
    </div>
  );
}
