import type { Metadata } from "next";
import Link from "next/link";
import { createRoom } from "@/app/actions/rooms";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Комнаты" };

export default async function RoomsPage() {
  const user = await requireUser("/rooms");
  const rooms = await prisma.room.findMany({
    where: { members: { some: { userId: user.id } } },
    include: { _count: { select: { members: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-4">
        <h1 className="h1">Мои комнаты</h1>
        {rooms.length === 0 ? (
          <p className="card text-sm text-muted">Пока нет комнат. Создайте первую справа или откройте ссылку-приглашение от друзей.</p>
        ) : (
          <ul className="space-y-3">
            {rooms.map((r) => (
              <li key={r.id}>
                <Link href={`/rooms/${r.id}`} className="card flex flex-wrap items-center gap-3 hover:border-brand/50">
                  <span className="mr-auto font-medium">{r.name}</span>
                  <span className="hint">участников: {r._count.members}</span>
                  {r.adminId === user.id && <span className="badge bg-bg text-muted">админ</span>}
                  {r.status === "DRAWN" ? (
                    <span className="badge bg-brand/10 text-brand">Жеребьёвка проведена</span>
                  ) : (
                    <span className="badge bg-green-100 text-green-800">Идёт сбор</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card h-fit space-y-3">
        <h2 className="h2">Новая комната</h2>
        <ActionForm action={createRoom}>
          <div>
            <label className="label" htmlFor="name">Название *</label>
            <input id="name" name="name" required minLength={2} maxLength={80} className="input" placeholder="Новый год у Пети" />
          </div>
          <div>
            <label className="label" htmlFor="budget">Бюджет подарка</label>
            <input id="budget" name="budget" maxLength={60} className="input" placeholder="до 2000 ₽" />
          </div>
          <div>
            <label className="label" htmlFor="exchangeDate">Дата обмена подарками</label>
            <input id="exchangeDate" name="exchangeDate" type="date" className="input" />
          </div>
          <SubmitButton>Создать комнату</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
