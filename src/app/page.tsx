import Link from "next/link";
import { getCurrentUser } from "@/lib/session";

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await getCurrentUser();
  const { deleted } = await searchParams;
  return (
    <div className="space-y-10">
      {deleted && <p className="card text-sm">Аккаунт и все связанные данные удалены.</p>}
      <section className="card space-y-4 py-10 text-center">
        <div className="text-5xl" aria-hidden>🦝🎁</div>
        <h1 className="h1">Тайный Санта для своей компании</h1>
        <p className="mx-auto max-w-xl text-muted">
          Создайте комнату, позовите друзей по ссылке, соберите вишлисты — и запустите честную жеребьёвку.
          Каждый узнает, кому дарит подарок, и сразу увидит его пожелания.
        </p>
        <Link href={user ? "/rooms" : "/login"} className="btn-primary">
          {user ? "Мои комнаты" : "Начать — вход по почте"}
        </Link>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1. Комната", "Создайте комнату и отправьте друзьям ссылку-приглашение."],
          ["2. Вишлисты", "Каждый прикрепляет ссылку на вишлист или добавляет подарки вручную и жмёт «Готов»."],
          ["3. Жеребьёвка", "Администратор запускает рандомайзер — никто не вытянет сам себя."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <h2 className="h2">{t}</h2>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
