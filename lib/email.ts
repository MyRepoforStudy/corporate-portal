import nodemailer from "nodemailer";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_PORT === "465",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
  }
  return transporter;
}

/** Whether the server can send e-mail at all (SMTP_HOST is set). */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

/** The mail server's host name, for the admin pages (no credentials). */
export function emailServerHost(): string | null {
  return process.env.SMTP_HOST || null;
}

/** The From address. docker-compose passes an unset SMTP_FROM as "", so empty counts as not set. */
export function emailSender(): string | null {
  return process.env.SMTP_FROM || process.env.SMTP_USER || null;
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("SMTP is not configured (SMTP_HOST is empty)");
  }
}

/** Newer Node adds a hint about --use-system-ca to TLS errors; it means nothing to the portal's administrator. */
const withoutNodeHint = (message: string) => message.replace(/;\s*if the root CA is installed locally[\s\S]*$/i, "").trim();

/**
 * A mail error in words an administrator can act on: shown in Admin -> Вакансии after "Отправить тестовое письмо"
 * and written to the server log. nodemailer replaces the TLS error code with its own (ESOCKET), so the text of the
 * message is checked as well.
 */
export function describeEmailError(error: unknown): string {
  if (error instanceof EmailNotConfiguredError) {
    return "Почтовый сервер не настроен: задайте SMTP_HOST и остальные SMTP_* в .env сервера.";
  }
  const code =
    typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = withoutNodeHint(error instanceof Error ? error.message : String(error ?? "")).slice(0, 300);

  if (/unable to verify the first certificate|unable to get (local )?issuer certificate|self[- ]signed certificate|certificate chain/i.test(message)) {
    return (
      "Портал не доверяет сертификату почтового сервера: сертификат выдан центром сертификации банка, которого нет " +
      "в контейнере портала. Положите сертификат центра в папку certs рядом с docker-compose.yml и укажите его в " +
      "NODE_EXTRA_CA_CERTS (docs/vacancies.md, раздел «Сертификат почтового сервера»)."
    );
  }
  if (/certificate has expired/i.test(message)) {
    return "Сертификат почтового сервера просрочен: его нужно обновить на почтовом сервере.";
  }
  if (/altnames|altname/i.test(message)) {
    return `Сертификат почтового сервера выдан на другое имя: SMTP_HOST (сейчас ${process.env.SMTP_HOST ?? "не задан"}) должен совпадать с именем в сертификате.`;
  }
  if (code === "EAUTH") {
    return "Почтовый сервер не принял логин и пароль (SMTP_USER, SMTP_PASSWORD).";
  }
  if (code === "EENVELOPE") {
    return `Почтовый сервер отклонил адрес отправителя или получателя: ${message}`;
  }
  if (
    code === "ECONNECTION" ||
    code === "ETIMEDOUT" ||
    code === "EDNS" ||
    /ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNRESET|EHOSTUNREACH|ENETUNREACH/.test(message)
  ) {
    return `Почтовый сервер недоступен с сервера портала: проверьте SMTP_HOST, SMTP_PORT и доступ по сети (${message}).`;
  }
  return `Почтовый сервер не принял письмо: ${message}`;
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

/**
 * Sends an e-mail. Without SMTP_HOST it is a no-op, so notifications can call it unconditionally - unless
 * `required` is set: then a missing mail server is an error (a resume must not vanish silently).
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
  required?: boolean;
}): Promise<void> {
  const client = getTransporter();
  if (!client) {
    if (params.required) throw new EmailNotConfiguredError();
    console.debug(`[email] SMTP not configured, skipping email to ${params.to}: ${params.subject}`);
    return;
  }

  await client.sendMail({
    from: emailSender() ?? undefined,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
    replyTo: params.replyTo,
    attachments: params.attachments,
  });
}
