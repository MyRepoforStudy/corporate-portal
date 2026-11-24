import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SuggestionsAdmin } from "@/components/admin/suggestions-admin";

export const dynamic = "force-dynamic";

// Admin -> Предложения: what employees sent with "Предложить улучшение". Admins only (HR does not see it).
export default async function AdminSuggestionsPage() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") redirect("/admin");
  return <SuggestionsAdmin />;
}
