import type { CSSProperties } from "react";
import { Mail, Phone } from "lucide-react";
import type { Employee, Position } from "@prisma/client";
import { telHref } from "@/lib/compass-help-types";

export interface HelpContact {
  label: string;
  employee: (Employee & { position: Position }) | null;
  /** Set in Admin -> Компас новичка: "Отдел кадров, 3 этаж, каб. 305". */
  text?: string | null;
  /** Shown instead of the employee's own e-mail / phone. */
  email?: string | null;
  phone?: string | null;
  /** Shown when the card has nothing else (e.g. "Ваш руководитель" without a manager). */
  fallbackText?: string;
}

function HelpCard({ contact, contactLabel, index }: { contact: HelpContact; contactLabel: string; index: number }) {
  const email = contact.email ?? contact.employee?.email ?? null;
  const phone = contact.phone ?? contact.employee?.phone ?? null;
  const phoneLink = phone ? telHref(phone) : null;
  const isEmpty = !contact.employee && !contact.text && !email && !phone;

  return (
    <div
      data-appear=""
      style={{ "--reveal-i": index } as CSSProperties}
      className="rounded-lg border border-gray-200 bg-white p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{contact.label}</p>
      {contact.employee && (
        <>
          <p className="mt-1 font-medium text-gray-900">{contact.employee.fullName}</p>
          <p className="text-sm text-gray-500">{contact.employee.position.title}</p>
        </>
      )}
      {contact.text && <p className="mt-1 whitespace-pre-line text-sm text-gray-600">{contact.text}</p>}
      {(email || phone) && (
        <div className="mt-2 flex flex-col items-start gap-1 text-sm">
          {email && (
            <a
              href={`mailto:${email}`}
              className="inline-flex max-w-full items-center gap-1.5 text-brand-700 hover:underline dark:text-brand-300"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{contact.email ?? contactLabel}</span>
            </a>
          )}
          {phone &&
            (phoneLink ? (
              <a
                href={phoneLink}
                className="inline-flex items-center gap-1.5 text-brand-700 hover:underline dark:text-brand-300"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {phone}
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {phone}
              </span>
            ))}
        </div>
      )}
      {isEmpty && contact.fallbackText && <p className="mt-1 text-sm text-gray-500">{contact.fallbackText}</p>}
    </div>
  );
}

export function HelpSection({
  contacts,
  title,
  subtitle,
  contactLabel,
}: {
  contacts: HelpContact[];
  title: string;
  subtitle: string;
  contactLabel: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="font-medium text-gray-900">{title}</h2>
      <p className="mb-3 text-sm text-gray-500">{subtitle}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {contacts.map((contact, index) => (
          <HelpCard key={`${index}-${contact.label}`} contact={contact} contactLabel={contactLabel} index={index} />
        ))}
      </div>
    </div>
  );
}
