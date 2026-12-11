import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

export function newInviteCode(): string {
  return randomBytes(9).toString("base64url");
}

export async function getMembership(roomId: string, userId: string) {
  return prisma.roomMember.findUnique({ where: { roomId_userId: { roomId, userId } }, include: { room: true } });
}

/** Блокирует строку комнаты до конца транзакции и возвращает её статус. */
export async function lockRoom(tx: Prisma.TransactionClient, roomId: string) {
  const rows = await tx.$queryRaw<{ status: string; adminId: string }[]>`
    SELECT "status"::text AS status, "adminId" FROM "Room" WHERE "id" = ${roomId} FOR UPDATE`;
  return rows[0] ?? null;
}

export function displayName(u: { displayName: string | null }) {
  return u.displayName || "Без имени";
}
