import { Avatar } from "./Avatar";
import { ReportForm } from "./ReportForm";
import { WishlistFolder } from "./WishlistFolder";
import type { getRecipient } from "@/lib/queries";

export function RecipientCard({ roomId, recipient }: { roomId: string; recipient: NonNullable<Awaited<ReturnType<typeof getRecipient>>> }) {
  const { user } = recipient;
  return (
    <section className="card space-y-4 border-brand/40">
      <h2 className="h2">🎁 Кому я дарю</h2>
      <div className="flex items-start gap-4">
        <Avatar user={user} size={72} />
        <div className="min-w-0 space-y-1">
          <p className="text-lg font-semibold">{user.displayName || "Без имени"}</p>
          {user.bio ? (
            <p className="whitespace-pre-line text-sm text-muted">{user.bio}</p>
          ) : (
            <p className="text-sm text-muted">Подсказок для Санты нет — ориентируйтесь на вишлист.</p>
          )}
        </div>
      </div>
      <WishlistFolder
        title={`Вишлист: ${user.displayName || "получатель"}`}
        items={recipient.items}
        wishlistUrl={recipient.wishlistUrl}
        empty={recipient.wishlistUrl ? "Позиции не загружены — откройте исходный вишлист по ссылке выше." : "Вишлист пуст."}
      />
      <ReportForm roomId={roomId} reportedUserId={user.id} label="Пожаловаться на профиль или вишлист" />
    </section>
  );
}
