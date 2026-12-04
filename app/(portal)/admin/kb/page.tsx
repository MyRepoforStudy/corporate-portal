import { KbAdmin } from "@/components/admin/kb-admin";

export const dynamic = "force-dynamic";

// Admin only (middleware.ts ADMIN_ONLY_SEGMENTS, and requireAdmin() in /api/admin/kb).
export default function AdminKbPage() {
  return <KbAdmin />;
}
