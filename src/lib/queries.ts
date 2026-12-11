import "server-only";
import { prisma } from "./db";

/** Получатель подарка для пользователя в комнате (после жеребьёвки). */
export async function getRecipient(roomId: string, giverId: string) {
  const a = await prisma.assignment.findUnique({
    where: { roomId_giverId: { roomId, giverId } },
    include: { receiver: { select: { id: true, displayName: true, bio: true, avatarFile: true } } },
  });
  if (!a) return null;
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: a.receiverId } },
    include: { items: { orderBy: { createdAt: "asc" } } },
  });
  return { user: a.receiver, wishlistUrl: member?.wishlistUrl ?? null, items: member?.items ?? [] };
}
