"use server";

import { revalidatePath } from "next/cache";
import { ActionState, done, fail, str } from "@/lib/action-state";
import { prisma } from "@/lib/db";
import { getUrlPreview } from "@/lib/preview";
import { hitLimit } from "@/lib/rate-limit";
import { getMembership, lockRoom } from "@/lib/rooms";
import { requireUser } from "@/lib/session";
import { assertSafeUrlSyntax, sanitizeLink, UnsafeUrlError } from "@/lib/ssrf";

const MAX_ITEMS = 60;

async function myMember(fd: FormData) {
  const user = await requireUser();
  const roomId = str(fd, "roomId", 40);
  const member = await getMembership(roomId, user.id);
  return member ? { user, member, roomId } : null;
}

function refresh(roomId: string) {
  revalidatePath(`/rooms/${roomId}`);
  revalidatePath(`/profile/rooms/${roomId}`);
  revalidatePath("/profile");
}

/** Если вишлист опустел — снимаем «Готов» (до жеребьёвки). */
async function syncReady(memberId: string) {
  const m = await prisma.roomMember.findUnique({
    where: { id: memberId },
    include: { room: { select: { status: true } }, _count: { select: { items: true } } },
  });
  if (m && m.isReady && m.room.status === "OPEN" && !m.wishlistUrl && m._count.items === 0) {
    await prisma.roomMember.update({ where: { id: memberId }, data: { isReady: false } });
  }
}

export async function saveWishlistUrl(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await myMember(fd);
  if (!ctx) return fail("Вы не участник этой комнаты");
  const raw = str(fd, "wishlistUrl", 2048);
  let wishlistUrl: string | null = null;
  if (raw) {
    try {
      wishlistUrl = assertSafeUrlSyntax(raw).toString();
    } catch (e) {
      return fail(e instanceof UnsafeUrlError ? e.message : "Некорректная ссылка");
    }
  }
  await prisma.roomMember.update({ where: { id: ctx.member.id }, data: { wishlistUrl } });
  if (!wishlistUrl) await syncReady(ctx.member.id);
  refresh(ctx.roomId);
  return done(wishlistUrl ? "Ссылка сохранена" : "Ссылка удалена");
}

export async function importWishlist(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await myMember(fd);
  if (!ctx) return fail("Вы не участник этой комнаты");
  const url = ctx.member.wishlistUrl;
  if (!url) return fail("Сначала сохраните ссылку на вишлист");
  if (hitLimit(`import:${ctx.user.id}`, 10, 10 * 60 * 1000)) return fail("Слишком часто. Попробуйте через несколько минут.");
  let preview;
  try {
    preview = await getUrlPreview(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return fail(`Не получилось загрузить страницу${msg ? ` (${msg})` : ""}. Добавьте товары вручную — это быстро.`);
  }
  if (!preview.items.length) return fail("На странице не нашлось товаров. Добавьте их вручную.");
  const manualCount = await prisma.wishlistItem.count({ where: { memberId: ctx.member.id, source: "manual" } });
  const items = preview.items.slice(0, Math.max(0, MAX_ITEMS - manualCount));
  await prisma.$transaction([
    prisma.wishlistItem.deleteMany({ where: { memberId: ctx.member.id, source: "auto" } }),
    prisma.wishlistItem.createMany({
      data: items.map((it) => ({
        memberId: ctx.member.id,
        source: "auto",
        title: it.title.slice(0, 300),
        url: sanitizeLink(it.url),
        imageUrl: sanitizeLink(it.imageUrl),
        price: it.price?.slice(0, 60) ?? null,
      })),
    }),
  ]);
  refresh(ctx.roomId);
  return done(`Добавлено товаров: ${items.length}`);
}

function itemFields(fd: FormData) {
  const title = str(fd, "title", 300);
  const rawUrl = str(fd, "url", 2048);
  const rawImage = str(fd, "imageUrl", 2048);
  const url = rawUrl ? sanitizeLink(rawUrl) : null;
  const imageUrl = rawImage ? sanitizeLink(rawImage) : null;
  if (title.length < 1) return { error: "Укажите название" } as const;
  if (rawUrl && !url) return { error: "Ссылка на товар должна начинаться с http:// или https://" } as const;
  if (rawImage && !imageUrl) return { error: "Ссылка на картинку должна начинаться с http:// или https://" } as const;
  return { title, url, imageUrl, price: str(fd, "price", 60) || null, note: str(fd, "note", 500) || null } as const;
}

export async function addItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await myMember(fd);
  if (!ctx) return fail("Вы не участник этой комнаты");
  const f = itemFields(fd);
  if ("error" in f) return fail(f.error!);
  const count = await prisma.wishlistItem.count({ where: { memberId: ctx.member.id } });
  if (count >= MAX_ITEMS) return fail(`Максимум ${MAX_ITEMS} позиций`);
  await prisma.wishlistItem.create({ data: { ...f, memberId: ctx.member.id, source: "manual" } });
  refresh(ctx.roomId);
  return done("Добавлено");
}

export async function updateItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await myMember(fd);
  if (!ctx) return fail("Вы не участник этой комнаты");
  const f = itemFields(fd);
  if ("error" in f) return fail(f.error!);
  const upd = await prisma.wishlistItem.updateMany({
    where: { id: str(fd, "itemId", 40), memberId: ctx.member.id },
    data: { ...f, source: "manual" },
  });
  if (!upd.count) return fail("Позиция не найдена");
  refresh(ctx.roomId);
  return done("Сохранено");
}

export async function deleteItem(fd: FormData) {
  const ctx = await myMember(fd);
  if (!ctx) return;
  await prisma.wishlistItem.deleteMany({ where: { id: str(fd, "itemId", 40), memberId: ctx.member.id } });
  await syncReady(ctx.member.id);
  refresh(ctx.roomId);
}

export async function setReady(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await myMember(fd);
  if (!ctx) return fail("Вы не участник этой комнаты");
  const ready = fd.get("ready") === "true";
  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockRoom(tx, ctx.roomId);
    if (!locked || locked.status !== "OPEN") return fail("Жеребьёвка уже проведена — статус изменить нельзя");
    if (ready) {
      const m = await tx.roomMember.findUnique({ where: { id: ctx.member.id }, include: { _count: { select: { items: true } } } });
      if (!m?.wishlistUrl && !m?._count.items) return fail("Добавьте ссылку на вишлист или хотя бы один подарок");
    }
    await tx.roomMember.update({ where: { id: ctx.member.id }, data: { isReady: ready } });
    return done(ready ? "Отлично, вы готовы!" : "Статус «Готов» снят");
  });
  refresh(ctx.roomId);
  return result;
}
