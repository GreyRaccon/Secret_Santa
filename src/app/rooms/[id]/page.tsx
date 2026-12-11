import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveReport } from "@/app/actions/reports";
import { deleteRoom, leaveRoom, removeMember, runDraw } from "@/app/actions/rooms";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar } from "@/components/Avatar";
import { CopyButton } from "@/components/CopyButton";
import { RecipientCard } from "@/components/RecipientCard";
import { ReportForm } from "@/components/ReportForm";
import { StatusBadge } from "@/components/StatusBadge";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getRecipient } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Комната" };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/rooms/${id}`);
  const room = await prisma.room.findUnique({
    where: { id },
    include: {
      members: {
        include: { user: { select: { id: true, displayName: true, avatarFile: true } }, _count: { select: { items: true } } },
        orderBy: { joinedAt: "asc" },
      },
    },
  });
  if (!room) notFound();
  const me = room.members.find((m) => m.userId === user.id);
  if (!me) notFound();

  const isAdmin = room.adminId === user.id;
  const isOpen = room.status === "OPEN";
  const readyCount = room.members.filter((m) => m.isReady).length;
  const canDraw = isAdmin && isOpen && room.members.length >= 2 && readyCount === room.members.length;
  const inviteUrl = `${env.appUrl}/join/${room.inviteCode}`;
  const recipient = !isOpen ? await getRecipient(id, user.id) : null;
  const reports = isAdmin
    ? await prisma.report.findMany({
        where: { roomId: id, status: "NEW", OR: [{ reportedUserId: null }, { reportedUserId: { not: user.id } }] },
        include: { reporter: { select: { displayName: true } }, reportedUser: { select: { displayName: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/rooms" className="link text-sm">← Все комнаты</Link>
        <h1 className="h1">{room.name}</h1>
        <div className="flex flex-wrap gap-2 text-sm text-muted">
          {room.budget && <span className="badge bg-paper border border-line">Бюджет: {room.budget}</span>}
          {room.exchangeDate && (
            <span className="badge bg-paper border border-line">
              Обмен: {room.exchangeDate.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
            </span>
          )}
          {isOpen ? (
            <span className="badge bg-green-100 text-green-800">Идёт сбор вишлистов</span>
          ) : (
            <span className="badge bg-brand/10 text-brand">Жеребьёвка проведена</span>
          )}
        </div>
      </div>

      {recipient && <RecipientCard roomId={id} recipient={recipient} />}

      {isOpen && (
        <section className="card space-y-2">
          <h2 className="h2">Ссылка-приглашение</h2>
          <p className="text-sm text-muted">Отправьте её друзьям — после входа они попадут в комнату.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly value={inviteUrl} className="input font-mono text-xs" aria-label="Ссылка-приглашение" />
            <CopyButton text={inviteUrl} />
          </div>
        </section>
      )}

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="h2 mr-auto">Участники · {room.members.length}</h2>
          {isOpen && <span className="hint">Готовы: {readyCount} из {room.members.length}</span>}
          <Link href={`/profile/rooms/${id}`} className="btn-secondary">Мой вишлист →</Link>
        </div>
        <ul className="divide-y divide-line">
          {room.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar user={m.user} size={40} />
              <div className="mr-auto min-w-0">
                <p className="font-medium">
                  {m.user.displayName || "Без имени"}
                  {m.userId === room.adminId && <span className="hint"> · админ</span>}
                  {m.userId === user.id && <span className="hint"> · это вы</span>}
                </p>
              </div>
              <StatusBadge ready={m.isReady} />
              {isAdmin && isOpen && m.userId !== user.id && (
                <form action={removeMember}>
                  <input type="hidden" name="roomId" value={id} />
                  <input type="hidden" name="memberId" value={m.id} />
                  <button type="submit" className="text-xs text-red-700 hover:underline">Удалить</button>
                </form>
              )}
              {m.userId !== user.id && (
                <div className="w-full sm:w-auto">
                  <ReportForm roomId={id} reportedUserId={m.userId} label="Жалоба" />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isAdmin && isOpen && (
        <section className="card space-y-3">
          <h2 className="h2">Жеребьёвка</h2>
          <p className="text-sm text-muted">
            Запустить можно, когда в комнате минимум 2 участника и все нажали «Готово». Результат фиксируется один раз,
            никто не вытянет сам себя, а распределение не увидит даже администратор.
          </p>
          <ActionForm action={runDraw}>
            <input type="hidden" name="roomId" value={id} />
            <SubmitButton disabled={!canDraw} pendingText="Тянем жребий…">🎲 Запустить жеребьёвку</SubmitButton>
            {!canDraw && (
              <p className="hint">
                {room.members.length < 2 ? "Нужно минимум 2 участника." : `Ждём готовности: ${room.members.length - readyCount}.`}
              </p>
            )}
          </ActionForm>
        </section>
      )}

      {isAdmin && reports.length > 0 && (
        <section className="card space-y-3">
          <h2 className="h2">Жалобы в комнате · {reports.length}</h2>
          <ul className="divide-y divide-line text-sm">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 py-2">
                <div className="mr-auto min-w-0">
                  <p>
                    <b>{r.reporter.displayName || "Участник"}</b>
                    {r.reportedUser ? <> → на <b>{r.reportedUser.displayName || "участника"}</b></> : " → на комнату"}
                  </p>
                  <p className="whitespace-pre-line text-muted">{r.reason}</p>
                </div>
                <form action={resolveReport}>
                  <input type="hidden" name="reportId" value={r.id} />
                  <button className="btn-secondary" type="submit">Рассмотрено</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-wrap items-center gap-4">
        <ReportForm roomId={id} label="Пожаловаться на комнату" />
        {!isAdmin && isOpen && (
          <form action={leaveRoom} className="ml-auto">
            <input type="hidden" name="roomId" value={id} />
            <button className="btn-ghost" type="submit">Покинуть комнату</button>
          </form>
        )}
        {isAdmin && (
          <details className="ml-auto text-sm">
            <summary className="cursor-pointer text-red-700">Удалить комнату</summary>
            <form action={deleteRoom} className="mt-2">
              <input type="hidden" name="roomId" value={id} />
              <button className="btn-danger" type="submit">Да, удалить комнату и все вишлисты в ней</button>
            </form>
          </details>
        )}
      </section>
    </div>
  );
}
