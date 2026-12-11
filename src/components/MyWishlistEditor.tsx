import { addItem, deleteItem, importWishlist, saveWishlistUrl, setReady, updateItem } from "@/app/actions/wishlist";
import { ActionForm, SubmitButton } from "./ActionForm";
import { StatusBadge } from "./StatusBadge";
import { WishlistFolder } from "./WishlistFolder";

type Item = { id: string; title: string; url: string | null; imageUrl: string | null; price: string | null; note: string | null };

function ItemFields({ item }: { item?: Item }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <input name="title" required maxLength={300} className="input sm:col-span-2" placeholder="Название *" defaultValue={item?.title} />
      <input name="url" type="url" maxLength={2048} className="input" placeholder="Ссылка на товар" defaultValue={item?.url ?? ""} />
      <input name="imageUrl" type="url" maxLength={2048} className="input" placeholder="Ссылка на картинку" defaultValue={item?.imageUrl ?? ""} />
      <input name="price" maxLength={60} className="input" placeholder="Цена (необязательно)" defaultValue={item?.price ?? ""} />
      <input name="note" maxLength={500} className="input" placeholder="Заметка: размер, цвет…" defaultValue={item?.note ?? ""} />
    </div>
  );
}

export function MyWishlistEditor({
  roomId, roomOpen, wishlistUrl, isReady, items,
}: { roomId: string; roomOpen: boolean; wishlistUrl: string | null; isReady: boolean; items: Item[] }) {
  const canBeReady = Boolean(wishlistUrl) || items.length > 0;
  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="h2 mr-auto">Мой вишлист в этой комнате</h2>
        <StatusBadge ready={isReady} />
      </div>

      <ActionForm action={saveWishlistUrl} className="space-y-2">
        <input type="hidden" name="roomId" value={roomId} />
        <label className="label" htmlFor={`wl-${roomId}`}>Ссылка на внешний вишлист</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id={`wl-${roomId}`} name="wishlistUrl" type="url" maxLength={2048} className="input" placeholder="https://…" defaultValue={wishlistUrl ?? ""} />
          <SubmitButton className="btn-secondary">Сохранить</SubmitButton>
        </div>
        <p className="hint">Подойдёт ссылка на вишлист-сервис, подборку или товар в магазине. Оставьте поле пустым, чтобы удалить ссылку.</p>
      </ActionForm>

      {wishlistUrl && (
        <ActionForm action={importWishlist}>
          <input type="hidden" name="roomId" value={roomId} />
          <SubmitButton className="btn-secondary" pendingText="Загружаем страницу…">⤓ Вытянуть товары по ссылке</SubmitButton>
          <p className="hint">Попробуем достать названия, картинки и цены. Некоторые магазины не отдают данные — тогда добавьте подарки вручную.</p>
        </ActionForm>
      )}

      <WishlistFolder
        items={items}
        wishlistUrl={wishlistUrl}
        empty="Добавьте подарки вручную или вытяните их по ссылке."
        renderActions={(item) => (
          <div className="flex flex-col gap-1">
            <details className="text-xs">
              <summary className="cursor-pointer text-muted hover:text-ink">Изменить</summary>
              <ActionForm action={updateItem} className="mt-2 space-y-2">
                <input type="hidden" name="roomId" value={roomId} />
                <input type="hidden" name="itemId" value={item.id} />
                <ItemFields item={item} />
                <SubmitButton className="btn-secondary">Сохранить</SubmitButton>
              </ActionForm>
            </details>
            <form action={deleteItem}>
              <input type="hidden" name="roomId" value={roomId} />
              <input type="hidden" name="itemId" value={item.id} />
              <button type="submit" className="text-xs text-red-700 hover:underline">Удалить</button>
            </form>
          </div>
        )}
      />

      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium">+ Добавить подарок вручную</summary>
        <ActionForm action={addItem} className="mt-3 space-y-2" resetOnSuccess>
          <input type="hidden" name="roomId" value={roomId} />
          <ItemFields />
          <SubmitButton>Добавить</SubmitButton>
        </ActionForm>
      </details>

      <div className="border-t border-line pt-4">
        {roomOpen ? (
          <ActionForm action={setReady} className="space-y-2">
            <input type="hidden" name="roomId" value={roomId} />
            <input type="hidden" name="ready" value={String(!isReady)} />
            {isReady ? (
              <SubmitButton className="btn-secondary">Снять «Готов»</SubmitButton>
            ) : (
              <SubmitButton disabled={!canBeReady}>✓ Готово</SubmitButton>
            )}
            {!canBeReady && <p className="hint">Кнопка станет активной, когда появится ссылка на вишлист или хотя бы один подарок.</p>}
          </ActionForm>
        ) : (
          <p className="text-sm text-muted">Жеребьёвка проведена — статус зафиксирован. Вишлист можно дополнять: Санта увидит изменения.</p>
        )}
      </div>
    </section>
  );
}
