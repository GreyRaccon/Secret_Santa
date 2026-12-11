import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinRoom } from "@/app/actions/rooms";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Приглашение" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const safeCode = code.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/join/${safeCode}`)}`);

  const room = await prisma.room.findUnique({
    where: { inviteCode: safeCode },
    include: { admin: { select: { displayName: true } }, _count: { select: { members: true } } },
  });
  if (!room) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <h1 className="h1">Приглашение не найдено</h1>
        <p className="text-sm text-muted">Проверьте ссылку или попросите новую у организатора.</p>
        <Link href="/rooms" className="btn-secondary">К моим комнатам</Link>
      </div>
    );
  }
  const already = await prisma.roomMember.findUnique({ where: { roomId_userId: { roomId: room.id, userId: user.id } } });
  if (already) redirect(`/rooms/${room.id}`);

  return (
    <div className="card mx-auto max-w-md space-y-4 text-center">
      <div className="text-4xl" aria-hidden>🎁</div>
      <h1 className="h1">{room.name}</h1>
      <p className="text-sm text-muted">
        Организатор: {room.admin.displayName || "без имени"} · участников: {room._count.members}
        {room.budget ? ` · бюджет: ${room.budget}` : ""}
      </p>
      {room.status === "OPEN" ? (
        <form action={joinRoom}>
          <input type="hidden" name="code" value={safeCode} />
          <button className="btn-primary" type="submit">Присоединиться</button>
        </form>
      ) : (
        <p className="text-sm text-red-700">В этой комнате жеребьёвка уже проведена — присоединиться нельзя.</p>
      )}
    </div>
  );
}
