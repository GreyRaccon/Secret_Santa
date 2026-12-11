"use client";

import { createReport } from "@/app/actions/reports";
import { ActionForm, SubmitButton } from "./ActionForm";

export function ReportForm({ roomId, reportedUserId, label = "Пожаловаться" }: { roomId?: string; reportedUserId?: string; label?: string }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-red-700">⚑ {label}</summary>
      <ActionForm action={createReport} className="mt-2 space-y-2" resetOnSuccess>
        {roomId && <input type="hidden" name="roomId" value={roomId} />}
        {reportedUserId && <input type="hidden" name="reportedUserId" value={reportedUserId} />}
        <textarea name="reason" required minLength={5} maxLength={1000} rows={2} className="input" placeholder="Что не так? Например: оскорбительный текст, спам" />
        <SubmitButton className="btn-danger">Отправить жалобу</SubmitButton>
      </ActionForm>
    </details>
  );
}
