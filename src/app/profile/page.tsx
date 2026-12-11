import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccount, generateAvatarAction, removeAvatar, updateProfile, uploadAvatar } from "@/app/actions/profile";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Avatar } from "@/components/Avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUser, safeNextPath } from "@/lib/session";

export const metadata: Metadata = { title: "Профиль" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const user = await requireUser("/profile");
  const { welcome, next } = await searchParams;
  const memberships = await prisma.roomMember.findMany({
    where: { userId: user.id },
    include: { room: { select: { id: true, name: true, status: true, adminId: true } }, _count: { select: { items: true } } },
    orderBy: { joinedAt: "desc" },
  });
  const gensLeft = Math.max(0, env.avatarGenerationLimit - user.avatarGenerations);
  const continueTo = safeNextPath(next);

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="card border-brand/40 text-sm">
          <b>Добро пожаловать!</b> Укажите имя, чтобы друзья вас узнали. {next && <Link href={continueTo} className="link">Продолжить →</Link>}
        </div>
      )}

      <h1 className="h1">Профиль</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-4">
          <h2 className="h2">Основная информация</h2>
          <ActionForm action={updateProfile}>
            <div>
              <label className="label" htmlFor="displayName">Имя или никнейм *</label>
              <input id="displayName" name="displayName" required minLength={2} maxLength={60} className="input" defaultValue={user.displayName ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="bio">О себе и подсказки для Санты</label>
              <textarea id="bio" name="bio" rows={5} maxLength={1000} className="input" placeholder="Что любите, чем увлекаетесь, что точно не дарить…" defaultValue={user.bio ?? ""} />
              <p className="hint mt-1">Не указывайте здесь адрес, телефон и другие лишние персональные данные.</p>
            </div>
            <p className="hint">Почта: {user.email} (видна только вам)</p>
            <SubmitButton>Сохранить</SubmitButton>
          </ActionForm>
        </section>

        <section className="card space-y-4">
          <h2 className="h2">Аватарка</h2>
          <div className="flex items-center gap-4">
            <Avatar user={user} size={96} />
            {user.avatarFile && (
              <form action={removeAvatar}>
                <button className="btn-ghost" type="submit">Убрать</button>
              </form>
            )}
          </div>
          <ActionForm action={uploadAvatar} encType="multipart/form-data">
            <label className="label" htmlFor="avatar">Загрузить фото</label>
            <input id="avatar" name="avatar" type="file" accept="image/png,image/jpeg,image/webp" required className="block w-full text-sm" />
            <p className="hint">PNG, JPEG или WebP, до 2 МБ.</p>
            <SubmitButton className="btn-secondary">Загрузить</SubmitButton>
          </ActionForm>
          <div className="border-t border-line pt-4">
            <ActionForm action={generateAvatarAction} resetOnSuccess>
              <label className="label" htmlFor="description">Или сгенерировать новогоднюю аватарку по описанию</label>
              <input id="description" name="description" required minLength={3} maxLength={300} className="input" placeholder="Например: енот в зелёном шарфе, очки, кружка какао" />
              <p className="hint">Осталось попыток: {gensLeft} из {env.avatarGenerationLimit}. Имя и почта в генератор не передаются.</p>
              <SubmitButton className="btn-secondary" pendingText="Рисуем…" disabled={gensLeft === 0}>✨ Сгенерировать</SubmitButton>
            </ActionForm>
          </div>
        </section>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="h2 mr-auto">Мои комнаты</h2>
          <Link href="/rooms" className="btn-secondary">Создать или открыть комнату</Link>
        </div>
        {memberships.length === 0 ? (
          <p className="text-sm text-muted">Вы пока не участвуете ни в одной комнате. Создайте свою или попросите у друзей ссылку-приглашение.</p>
        ) : (
          <ul className="divide-y divide-line">
            {memberships.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="mr-auto min-w-0">
                  <Link href={`/rooms/${m.room.id}`} className="font-medium hover:text-brand">{m.room.name}</Link>
                  <p className="hint">
                    {m.room.adminId === user.id ? "Вы администратор · " : ""}
                    {m.wishlistUrl ? "есть ссылка на вишлист · " : ""}подарков в списке: {m._count.items}
                  </p>
                </div>
                {m.room.status === "DRAWN" ? (
                  <span className="badge bg-brand/10 text-brand">Жеребьёвка проведена</span>
                ) : (
                  <StatusBadge ready={m.isReady} />
                )}
                <Link href={`/profile/rooms/${m.room.id}`} className="btn-secondary">
                  {m.room.status === "DRAWN" ? "Кому я дарю →" : "Мой вишлист →"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="card">
        <summary className="cursor-pointer text-sm font-medium text-red-700">Удалить аккаунт</summary>
        <ActionForm action={deleteAccount} className="mt-3 space-y-2">
          <p className="text-sm text-muted">
            Будут удалены профиль, аватарка, вишлисты, участие в комнатах и созданные вами комнаты. Действие необратимо.
          </p>
          <input name="confirm" className="input max-w-xs" placeholder="Введите «удалить»" />
          <SubmitButton className="btn-danger">Удалить навсегда</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
