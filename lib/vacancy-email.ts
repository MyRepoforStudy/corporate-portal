// The e-mail that carries an application for an internal vacancy to the HR mailbox.
// Pure (builds subject and bodies, sends nothing), so it can be tested on its own.

import { escapeHtml } from "@/lib/escape-html";

export interface Applicant {
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  department: string | null;
  location: string | null;
  login: string | null;
}

/** The user as stored in the portal -> what HR gets: the employee card first, the account as a fallback. */
export function applicantFromUser(user: {
  displayName: string;
  email: string;
  ldapUid: string;
  employee: {
    fullName: string;
    email: string;
    phone: string | null;
    location: string | null;
    position: { title: string };
    department: { name: string };
  } | null;
}): Applicant {
  return {
    fullName: user.employee?.fullName ?? user.displayName,
    email: user.employee?.email ?? user.email,
    phone: user.employee?.phone ?? null,
    position: user.employee?.position.title ?? null,
    department: user.employee?.department.name ?? null,
    location: user.employee?.location ?? null,
    login: user.ldapUid,
  };
}


/** One line for a mail header: no line breaks, no runs of spaces. */
const oneLine = (text: string) => text.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();

function sentAtText(date: Date): string {
  try {
    return date.toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "long", timeStyle: "short" });
  } catch {
    return date.toISOString();
  }
}

export function buildApplicationEmail(params: {
  posting: { title: string; department: string | null };
  applicant: Applicant;
  coverLetter: string | null;
  sentAt: Date;
}): { subject: string; html: string; text: string } {
  const { posting, applicant, coverLetter, sentAt } = params;
  const subject = `Отклик на вакансию «${oneLine(posting.title)}» — ${oneLine(applicant.fullName)}`;

  const rows: [string, string | null][] = [
    ["ФИО", applicant.fullName],
    ["Должность", applicant.position],
    ["Подразделение", applicant.department],
    ["E-mail", applicant.email],
    ["Телефон", applicant.phone],
    ["Локация", applicant.location],
    ["Логин", applicant.login],
  ];
  const filled = rows.filter((row): row is [string, string] => Boolean(row[1]));

  const cell = "padding:6px 12px 6px 0;vertical-align:top;";
  const tableRows = filled
    .map(([label, value]) => {
      const shown =
        label === "E-mail"
          ? `<a href="mailto:${escapeHtml(value)}" style="color:#d80010;">${escapeHtml(value)}</a>`
          : escapeHtml(value);
      return `<tr><td style="${cell}color:#6b7280;">${label}</td><td style="${cell}color:#111827;">${shown}</td></tr>`;
    })
    .join("");

  const letter = coverLetter?.trim() ? coverLetter.trim() : null;
  const when = sentAtText(sentAt);

  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#111827;max-width:640px;">
  <p>Сотрудник откликнулся на внутреннюю вакансию через корпоративный портал.</p>
  <h2 style="font-size:18px;margin:16px 0 4px;">${escapeHtml(posting.title)}</h2>
  ${posting.department ? `<p style="margin:0 0 16px;color:#6b7280;">${escapeHtml(posting.department)}</p>` : ""}
  <table style="border-collapse:collapse;margin:8px 0 16px;">${tableRows}</table>
  <h3 style="font-size:15px;margin:16px 0 4px;">Сопроводительное письмо</h3>
  <p style="margin:0;white-space:pre-wrap;">${letter ? escapeHtml(letter) : "—"}</p>
  <p style="margin-top:24px;font-size:12px;color:#6b7280;">Резюме во вложении. Ответить сотруднику можно прямо на это письмо.
  Портал не хранит ни резюме, ни сам факт отклика. Отправлено ${escapeHtml(when)}.</p>
</div>`;

  const text = [
    "Сотрудник откликнулся на внутреннюю вакансию через корпоративный портал.",
    "",
    `Вакансия: ${posting.title}${posting.department ? ` (${posting.department})` : ""}`,
    "",
    ...filled.map(([label, value]) => `${label}: ${value}`),
    "",
    "Сопроводительное письмо:",
    letter ?? "—",
    "",
    `Резюме во вложении. Ответить сотруднику можно прямо на это письмо. Отправлено ${when}.`,
  ].join("\n");

  return { subject, html, text };
}

export function buildTestEmail(hrEmail: string, sentAt: Date): { subject: string; html: string; text: string } {
  const when = sentAtText(sentAt);
  return {
    subject: "Проверка: отклики на вакансии будут приходить сюда",
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111827;">
  <p>Это тестовое письмо корпоративного портала.</p>
  <p>Отклики сотрудников на внутренние вакансии будут приходить на адрес <b>${escapeHtml(hrEmail)}</b> — с данными сотрудника и резюме во вложении.</p>
  <p style="font-size:12px;color:#6b7280;">Отправлено ${escapeHtml(when)}.</p>
</div>`,
    text: `Это тестовое письмо корпоративного портала. Отклики на внутренние вакансии будут приходить на ${hrEmail}. Отправлено ${when}.`,
  };
}
