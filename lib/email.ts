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
