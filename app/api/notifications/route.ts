import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/rbac";
import { getLocale } from "@/lib/i18n";
import { translateApiMessage } from "@/lib/i18n/api-messages";

export async function GET() {
  try {
    const session = await requireSession();
    const rows = await prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const unreadCount = await prisma.notification.count({
      where: { userId: session.user.id, isRead: false },
    });
    // Stored in Russian when they were made (the reader's language is not known then): translated on the way out.
    // What people typed (a meeting topic, a greeting, a suggestion) stays as it was written.
    const locale = getLocale();
    const notifications = rows.map((row) => ({
      ...row,
      title: translateApiMessage(row.title, locale),
      message: translateApiMessage(row.message, locale),
    }));
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}
