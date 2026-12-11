"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestCode, verifyCode } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/ActionForm";

export function LoginForm({ next }: { next: string }) {
  const [reqState, reqAction] = useActionState(requestCode, null);
  const [verState, verAction] = useActionState(verifyCode, null);
  const [restart, setRestart] = useState(0);

  const sent = Boolean(reqState?.data?.email) && restart === 0;
  const email = String(reqState?.data?.email ?? "");
  const isNew = Boolean(reqState?.data?.isNew);

  if (!sent) {
    return (
      <form action={(fd) => { setRestart(0); return reqAction(fd); }} className="space-y-3">
        <div>
          <label className="label" htmlFor="email">Электронная почта</label>
          <input id="email" name="email" type="email" required autoComplete="email" inputMode="email" className="input" placeholder="you@example.ru" defaultValue={email} />
        </div>
        <SubmitButton>Получить код</SubmitButton>
        <FormMessage state={reqState} />
      </form>
    );
  }

  return (
    <form action={verAction} className="space-y-3">
      {reqState?.error && <FormMessage state={reqState} />}
      <p className="text-sm">Код отправлен на <b>{email}</b>. Он действует 10 минут.</p>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="isNew" value={String(isNew)} />
      <div>
        <label className="label" htmlFor="code">Код из письма</label>
        <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} className="input text-center text-2xl tracking-[0.4em]" placeholder="••••••" autoFocus />
      </div>
      {isNew && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>
            Я даю согласие на обработку моих персональных данных (адрес почты, имя, аватар, описание, вишлисты) в соответствии с{" "}
            <Link href="/privacy" target="_blank" className="link">Политикой обработки персональных данных</Link>.
          </span>
        </label>
      )}
      <SubmitButton>{isNew ? "Зарегистрироваться" : "Войти"}</SubmitButton>
      <FormMessage state={verState} />
      <button type="button" className="btn-ghost px-0" onClick={() => setRestart((n) => n + 1)}>
        ← Другая почта или новый код
      </button>
    </form>
  );
}
