import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileForm } from "@/components/profile/profile-form";
import { getLocale, getDictionary } from "@/lib/i18n";
import { formatDateLong, formatTenure } from "@/lib/i18n/format";
import { getProfileTeam } from "@/lib/profile-team";
import { localizeStaff } from "@/lib/i18n/content";
import { tenureSince } from "@/lib/tenure";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session!.user.id },
    include: {
      employee: {
        include: { department: true, position: true, workplace: true },
      },
    },
  });

  const { employee: employeeRow, ...account } = user;
  const locale = getLocale();
  const employee = employeeRow ? localizeStaff(employeeRow, locale) : null;
  const dict = getDictionary(locale);

  const team = employee ? await getProfileTeam(employee.id, employee.departmentId, locale) : null;
  const hired = employee?.hireDate ? tenureSince(employee.hireDate) : null;
  const tenure =
    employee?.hireDate && hired
      ? {
          text: formatTenure(hired.years, hired.months, locale),
          since: dict.profile.tenureSince.replace("{date}", formatDateLong(employee.hireDate, locale, true)),
        }
      : null;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{dict.profile.pageTitle}</h1>
      <ProfileForm
        dict={dict.profile}
        card={employee}
        team={team}
        tenure={tenure}
        locale={locale}
        orgDict={dict.orgStructure.employeeModal}
        account={{
          displayName: account.displayName,
          email: account.email,
          ldapUid: account.ldapUid,
          role: account.role,
          canBookRooms: account.canBookRooms,
        }}
        employee={
          employee
            ? {
                fullName: employee.fullName,
                email: employee.email,
                phone: employee.phone,
                photoUrl: employee.photoUrl,
                activityArea: employee.activityArea,
                location: employee.location,
                department: employee.department.name,
                position: employee.position.title,
                workplace: employee.workplace
                  ? {
                      building: employee.workplace.building,
                      floor: employee.workplace.floor,
                      room: employee.workplace.room,
                      deskNumber: employee.workplace.deskNumber,
                    }
                  : null,
              }
            : null
        }
      />
    </div>
  );
}
