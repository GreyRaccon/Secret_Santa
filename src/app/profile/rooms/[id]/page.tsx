import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MyWishlistEditor } from "@/components/MyWishlistEditor";
import { RecipientCard } from "@/components/RecipientCard";
import { prisma } from "@/lib/db";
import { getRecipient } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Моя комната" };

export default async function ProfileRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/profile/rooms/${id}`);
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId: id, userId: user.id } },
    include: { room: true, items: { orderBy: { createdAt: "asc" } } },
  });
  if (!member) notFound();
  const recipient = member.room.status === "DRAWN" ? await getRecipient(id, user.id) : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/profile" className="link text-sm">← Профиль</Link>
        <h1 className="h1 mt-2">{member.room.name}</h1>
        <Link href={`/rooms/${id}`} className="link text-sm">Открыть страницу комнаты и участников</Link>
      </div>
      {recipient && <RecipientCard roomId={id} recipient={recipient} />}
      <MyWishlistEditor
        roomId={id}
        roomOpen={member.room.status === "OPEN"}
        wishlistUrl={member.wishlistUrl}
        isReady={member.isReady}
        items={member.items}
      />
    </div>
  );
}
