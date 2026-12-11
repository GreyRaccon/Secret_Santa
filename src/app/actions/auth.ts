"use server";

import { redirect } from "next/navigation";
import { ActionState, done, fail, str } from "@/lib/action-state";
import { clientIp } from "@/lib/client-ip";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sendOtpEmail } from "@/lib/mail";
import {
  generateOtp, hashOtp, isOtpExpired, isValidEmail, normalizeEmail,
  OTP_MAX_ATTEMPTS, OTP_TTL_MS, verifyOtpHash,
} from "@/lib/otp";
import { hitLimit } from "@/lib/rate-limit";
import { createSession, destroySession, safeNextPath } from "@/lib/session";

const HOUR = 60 * 60 * 1000;

export async function requestCode(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = normalizeEmail(str(fd, "email", 254));
  if (!isValidEmail(email)) return fail("Проверьте адрес почты");
  const ip = await clientIp();

  const since = new Date(Date.now() - HOUR);
  const [last, perEmail, perIp] = await Promise.all([
    prisma.otpCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" } }),
    prisma.otpCode.count({ where: { email, createdAt: { gte: since } } }),
    prisma.otpCode.count({ where: { ip, createdAt: { gte: since } } }),
  ]);
  if (last && Date.now() - last.createdAt.getTime() < 60_000) {
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    return { ...fail("Код уже отправлен. Повторно запросить можно через минуту."), data: { email, isNew: !exists } };
  }
  if (perEmail >= 5 || perIp >= 20) return fail("Слишком много запросов. Попробуйте через час.");

  // изредка чистим устаревшие коды и сессии
  if (Math.random() < 0.02) {
    const day = new Date(Date.now() - 24 * HOUR);
    await prisma.otpCode.deleteMany({ where: { createdAt: { lt: day } } });
    await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }

  const code = generateOtp();
  await prisma.otpCode.create({
    data: { email, ip, codeHash: hashOtp(email, code, env.authSecret), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  try {
    await sendOtpEmail(email, code);
  } catch (e) {
    console.error("[mail] Ошибка отправки письма:", (e as Error).message);
    return fail("Не удалось отправить письмо. Попробуйте позже.");
  }
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  return done("Мы отправили код на вашу почту", { email, isNew: !existing });
}

export async function verifyCode(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = normalizeEmail(str(fd, "email", 254));
  const code = str(fd, "code", 20).replace(/\s+/g, "");
  const next = safeNextPath(str(fd, "next", 300));
  const consent = fd.get("consent") === "on";
  const keep = { email, isNew: fd.get("isNew") === "true" };
  if (!isValidEmail(email)) return fail("Проверьте адрес почты");
  if (hitLimit(`verify:${await clientIp()}`, 30, HOUR)) return { ...fail("Слишком много попыток. Попробуйте позже."), data: keep };

  const otp = await prisma.otpCode.findFirst({ where: { email, usedAt: null }, orderBy: { createdAt: "desc" } });
  if (!otp || isOtpExpired(otp.expiresAt)) return { ...fail("Код истёк. Запросите новый."), data: keep };
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return { ...fail("Превышено число попыток. Запросите новый код."), data: keep };

  await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
  if (!verifyOtpHash(email, code, otp.codeHash, env.authSecret)) {
    const left = OTP_MAX_ATTEMPTS - otp.attempts - 1;
    return { ...fail(left > 0 ? `Неверный код. Осталось попыток: ${left}` : "Неверный код. Запросите новый."), data: keep };
  }

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    if (!consent) return { ...fail("Для регистрации нужно согласие на обработку персональных данных"), data: keep };
    user = await prisma.user.create({ data: { email, consentAt: new Date() } });
  }
  await prisma.otpCode.updateMany({ where: { email, usedAt: null }, data: { usedAt: new Date() } });
  await createSession(user.id);
  redirect(user.displayName ? next : `/profile?welcome=1&next=${encodeURIComponent(next)}`);
}

export async function logout() {
  await destroySession();
  redirect("/");
}
