import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { Avatar } from "@/components/Avatar";
import { CookieBanner } from "@/components/CookieBanner";
import { getCurrentUser } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Тайный Санта", template: "%s · Тайный Санта" },
  description: "Тайный Санта для друзей: комнаты, вишлисты и честная жеребьёвка",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c62f3a" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="ru">
      <body className="flex min-h-screen flex-col antialiased">
        <header className="border-b border-line bg-paper">
          <nav className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3">
            <Link href="/" className="mr-auto flex items-center gap-2 font-bold">
              <span aria-hidden>🎅</span> Тайный Санта
            </Link>
            {user ? (
              <>
                <Link href="/rooms" className="btn-ghost">Комнаты</Link>
                <Link href="/profile" className="btn-ghost">
                  <Avatar user={user} size={24} />
                  <span className="hidden sm:inline">Профиль</span>
                </Link>
                <form action={logout}>
                  <button className="btn-ghost" type="submit">Выйти</button>
                </form>
              </>
            ) : (
              <Link href="/login" className="btn-primary">Войти</Link>
            )}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">{children}</main>
        <footer className="border-t border-line bg-paper">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-4 text-sm text-muted">
            <span>© {new Date().getFullYear()} Тайный Санта</span>
            <Link href="/privacy" className="link">Политика обработки персональных данных</Link>
          </div>
        </footer>
        <CookieBanner />
      </body>
    </html>
  );
}
