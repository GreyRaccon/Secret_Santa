import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { resolveReport } from "@/app/actions/reports";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { isSiteAdmin } from "@/lib/site-admin";

export const metadata: Metadata = { title: "Жалобы" };

export default async function AdminReportsPage() {
  const user = await requireUser("/admin/reports");
  if (!isSiteAdmin(user.email)) notFound();
  const reports = await prisma.report.findMany({
    where: { status: "NEW" },
    include: {
      reporter: { select: { email: true, displayName: true } },
      reportedUser: { select: { email: true, displayName: true } },
      room: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="space-y-4">
      <h1 className="h1">Жалобы пользователей · {reports.length}</h1>
      {reports.length === 0 && <p className="card text-sm text-muted">Новых жалоб нет.</p>}
      <ul className="space-y-3">
        {reports.map((r) => (
          <li key={r.id} className="card space-y-2 text-sm">
            <p className="hint">{r.createdAt.toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })} (МСК)</p>
            <p>От: {r.reporter.displayName || "—"} ({r.reporter.email})</p>
            {r.reportedUser && <p>На пользователя: {r.reportedUser.displayName || "—"} ({r.reportedUser.email})</p>}
            {r.room && <p>Комната: {r.room.name} ({r.room.id})</p>}
            <p className="whitespace-pre-line">{r.reason}</p>
            <form action={resolveReport}>
              <input type="hidden" name="reportId" value={r.id} />
              <button className="btn-secondary" type="submit">Отметить как рассмотренную</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
