"use server";

import { revalidatePath } from "next/cache";
import { ActionState, done, fail, str } from "@/lib/action-state";
import { prisma } from "@/lib/db";
import { isSiteAdmin } from "@/lib/site-admin";
import { hitLimit } from "@/lib/rate-limit";
import { getMembership } from "@/lib/rooms";
import { requireUser } from "@/lib/session";

export async function createReport(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40) || null;
  const reportedUserId = str(fd, "reportedUserId", 40) || null;
  const reason = str(fd, "reason", 1000);
  if (reason.length < 5) return fail("Опишите, что не так (минимум 5 символов)");
  if (!roomId && !reportedUserId) return fail("Не указано, на что жалоба");
  if (roomId && !(await getMembership(roomId, user.id))) return fail("Вы не участник этой комнаты");
  if (reportedUserId && reportedUserId === user.id) return fail("Нельзя пожаловаться на себя");
  if (reportedUserId && roomId) {
    const target = await getMembership(roomId, reportedUserId);
    if (!target) return fail("Пользователь не найден в комнате");
  }
  if (hitLimit(`report:${user.id}`, 10, 60 * 60 * 1000)) return fail("Слишком много жалоб за час");
  await prisma.report.create({ data: { reporterId: user.id, roomId, reportedUserId, reason } });
  return done("Спасибо! Жалоба отправлена администратору.");
}

export async function resolveReport(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "reportId", 40);
  const report = await prisma.report.findUnique({ where: { id }, include: { room: true } });
  if (!report) return;
  const allowed = isSiteAdmin(user.email) || (report.room && report.room.adminId === user.id);
  if (!allowed) return;
  await prisma.report.update({ where: { id }, data: { status: "RESOLVED" } });
  if (report.roomId) revalidatePath(`/rooms/${report.roomId}`);
  revalidatePath("/admin/reports");
}
