"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ActionState, done, fail, str } from "@/lib/action-state";
import { prisma } from "@/lib/db";
import { drawPairs } from "@/lib/derangement";
import { hitLimit } from "@/lib/rate-limit";
import { lockRoom, newInviteCode } from "@/lib/rooms";
import { requireUser } from "@/lib/session";

class UserError extends Error {}

export async function createRoom(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = str(fd, "name", 80);
  const budget = str(fd, "budget", 60);
  const dateRaw = str(fd, "exchangeDate", 20);
  if (name.length < 2) return fail("Название комнаты слишком короткое");
  let exchangeDate: Date | null = null;
  if (dateRaw) {
    exchangeDate = new Date(`${dateRaw}T12:00:00Z`);
    if (Number.isNaN(exchangeDate.getTime())) return fail("Некорректная дата");
  }
  if (hitLimit(`room:${user.id}`, 10, 60 * 60 * 1000)) return fail("Слишком много комнат за час");
  const room = await prisma.room.create({
    data: {
      name, budget: budget || null, exchangeDate, inviteCode: newInviteCode(), adminId: user.id,
      members: { create: { userId: user.id } },
    },
  });
  redirect(`/rooms/${room.id}`);
}

export async function joinRoom(fd: FormData) {
  const code = str(fd, "code", 40);
  const user = await requireUser(`/join/${code}`);
  const room = await prisma.room.findUnique({ where: { inviteCode: code } });
  if (!room) redirect("/rooms");
  await prisma.$transaction(async (tx) => {
    const locked = await lockRoom(tx, room.id);
    if (!locked || locked.status !== "OPEN") return;
    await tx.roomMember.upsert({
      where: { roomId_userId: { roomId: room.id, userId: user.id } },
      create: { roomId: room.id, userId: user.id },
      update: {},
    });
  });
  redirect(`/rooms/${room.id}`);
}

export async function leaveRoom(fd: FormData) {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40);
  await prisma.$transaction(async (tx) => {
    const locked = await lockRoom(tx, roomId);
    if (!locked || locked.status !== "OPEN" || locked.adminId === user.id) return;
    await tx.roomMember.deleteMany({ where: { roomId, userId: user.id } });
  });
  revalidatePath("/", "layout");
  redirect("/rooms");
}

export async function removeMember(fd: FormData) {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40);
  const memberId = str(fd, "memberId", 40);
  await prisma.$transaction(async (tx) => {
    const locked = await lockRoom(tx, roomId);
    if (!locked || locked.status !== "OPEN" || locked.adminId !== user.id) return;
    await tx.roomMember.deleteMany({ where: { id: memberId, roomId, NOT: { userId: user.id } } });
  });
  revalidatePath(`/rooms/${roomId}`);
}

export async function deleteRoom(fd: FormData) {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40);
  await prisma.room.deleteMany({ where: { id: roomId, adminId: user.id } });
  revalidatePath("/", "layout");
  redirect("/rooms");
}

export async function runDraw(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40);
  try {
    await prisma.$transaction(async (tx) => {
      // updateMany по статусу OPEN блокирует строку и гарантирует однократный запуск
      const upd = await tx.room.updateMany({
        where: { id: roomId, adminId: user.id, status: "OPEN" },
        data: { status: "DRAWN", drawnAt: new Date() },
      });
      if (upd.count !== 1) throw new UserError("Жеребьёвка уже проведена или недоступна");
      const members = await tx.roomMember.findMany({ where: { roomId }, orderBy: { joinedAt: "asc" } });
      if (members.length < 2) throw new UserError("Нужно минимум 2 участника");
      if (!members.every((m) => m.isReady)) throw new UserError("Не все участники нажали «Готов»");
      const pairs = drawPairs(members.map((m) => m.userId));
      await tx.assignment.createMany({
        data: pairs.map((p) => ({ roomId, giverId: p.giver, receiverId: p.receiver })),
      });
    });
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    throw e;
  }
  revalidatePath("/", "layout");
  return done("Жеребьёвка проведена! Каждый увидит, кому дарит подарок.");
}
