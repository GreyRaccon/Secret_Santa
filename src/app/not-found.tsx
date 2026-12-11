import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md space-y-3 text-center">
      <div className="text-4xl" aria-hidden>🦝</div>
      <h1 className="h1">Страница не найдена</h1>
      <p className="text-sm text-muted">Возможно, комнату удалили или у вас нет к ней доступа.</p>
      <Link href="/" className="btn-secondary">На главную</Link>
    </div>
  );
}
