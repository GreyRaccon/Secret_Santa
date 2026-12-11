import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";

let transporter: nodemailer.Transporter | null = null;

export function smtpConfigured() {
  return Boolean(env.smtp.host);
}

export async function sendOtpEmail(email: string, code: string) {
  const subject = `Код для входа: ${code}`;
  const text =
    `Здравствуйте!\n\nВаш код для входа на сайт «Тайный Санта»: ${code}\n` +
    `Код действует 10 минут. Если вы не запрашивали код, просто проигнорируйте это письмо.\n\n${env.appUrl}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#222">
<p>Здравствуйте!</p><p>Ваш код для входа на сайт «Тайный Санта»:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:bold">${code}</p>
<p>Код действует 10 минут. Если вы не запрашивали код, просто проигнорируйте это письмо.</p></div>`;

  if (!smtpConfigured()) {
    console.log(`\n==============================\n[DEV] Код входа для ${email}: ${code}\n==============================\n`);
    return;
  }
  transporter ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
  await transporter.sendMail({ from: env.smtp.from, to: email, subject, text, html });
}
