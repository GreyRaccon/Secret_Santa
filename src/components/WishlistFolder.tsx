type Item = { id: string; title: string; url: string | null; imageUrl: string | null; price: string | null; note: string | null };

/** «Папка» с миниатюрами товаров. */
export function WishlistFolder({
  items, wishlistUrl, title = "Вишлист", empty = "Пока пусто", renderActions,
}: {
  items: Item[];
  wishlistUrl?: string | null;
  title?: string;
  empty?: string;
  renderActions?: (item: Item) => React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-bg/60">
      <div className="flex flex-wrap items-center gap-2 rounded-t-2xl border-b border-line bg-paper px-4 py-3">
        <span aria-hidden className="text-xl">📁</span>
        <h3 className="font-semibold">{title}</h3>
        <span className="hint">· {items.length}</span>
        {wishlistUrl && (
          <a href={wishlistUrl} target="_blank" rel="noopener noreferrer nofollow" className="link ml-auto text-sm break-all">
            Открыть исходный вишлист ↗
          </a>
        )}
      </div>
      {items.length === 0 ? (
        <p className="p-4 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => (
            <li key={it.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-paper">
              <div className="aspect-square w-full bg-bg">
                {it.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                ) : (
                  <div className="flex h-full items-center justify-center text-3xl" aria-hidden>🎁</div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-2.5">
                {it.url ? (
                  <a href={it.url} target="_blank" rel="noopener noreferrer nofollow" className="line-clamp-2 text-sm font-medium hover:text-brand">
                    {it.title}
                  </a>
                ) : (
                  <span className="line-clamp-2 text-sm font-medium">{it.title}</span>
                )}
                {it.price && <span className="text-sm text-muted">{it.price}</span>}
                {it.note && <span className="line-clamp-3 text-xs text-muted">{it.note}</span>}
                {renderActions && <div className="mt-auto pt-1">{renderActions(it)}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
