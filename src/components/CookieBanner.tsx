"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "cookie-notice-accepted";

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(localStorage.getItem(KEY) !== "1");
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-line bg-paper p-4 text-sm shadow-lg sm:flex-row sm:items-center">
        <p className="flex-1 text-muted">
          Мы используем только технически необходимые cookie — чтобы вы оставались в аккаунте. Никаких рекламных и
          сторонних счётчиков. Подробнее — в <Link className="link" href="/privacy">политике обработки данных</Link>.
        </p>
        <button
          className="btn-primary"
          onClick={() => {
            try { localStorage.setItem(KEY, "1"); } catch {}
            setShow(false);
          }}
        >
          Понятно
        </button>
      </div>
    </div>
  );
}
