import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/rbac";
import { suggestionSchema } from "@/lib/validations/suggestion";
import { notifyUser } from "@/lib/notifications";
import { allowAction } from "@/lib/rate-limit";

// "Предложить улучшение": any signed-in employee; the admins get a notification and see the list in the admin.
export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const data = suggestionSchema.parse(await request.json().catch(() => null));
    if (!allowAction(`suggestion:${session.user.id}`, 10, 60 * 60_000)) {
      throw new ApiError(429, "Слишком много предложений подряд. Попробуйте позже.");
    }

    const suggestion = await prisma.suggestion.create({
      data: { kind: data.kind, text: data.text, pagePath: data.pagePath, authorId: session.user.id },
    });

    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true, email: true } });
    const preview = data.text.length > 140 ? `${data.text.slice(0, 140)}…` : data.text;
    await Promise.all(
      admins.map((admin) =>
        notifyUser({
          userId: admin.id,
          email: admin.email,
          type: "SUGGESTION_SUBMITTED",
          title: data.kind === "BUG" ? "Сообщение об ошибке на портале" : "Новое предложение по порталу",
          message: `${session.user.name ?? "Сотрудник"}: ${preview}`,
          link: "/admin/suggestions",
        })
      )
    );

    return NextResponse.json({ id: suggestion.id }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
