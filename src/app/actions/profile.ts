"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ActionState, done, fail, str } from "@/lib/action-state";
import { generateAvatar } from "@/lib/avatar-ai";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { hitLimit } from "@/lib/rate-limit";
import { destroySession, requireUser } from "@/lib/session";
import { detectImageType } from "@/lib/upload-names";
import { deleteAvatar, saveAvatar } from "@/lib/uploads";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const displayName = str(fd, "displayName", 60);
  const bio = str(fd, "bio", 1000);
  if (displayName.length < 2) return fail("Имя должно быть не короче 2 символов");
  await prisma.user.update({ where: { id: user.id }, data: { displayName, bio: bio || null } });
  revalidatePath("/", "layout");
  return done("Профиль сохранён");
}

export async function uploadAvatar(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) return fail("Выберите файл");
  if (file.size > MAX_AVATAR_BYTES) return fail("Файл больше 2 МБ");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = detectImageType(buf);
  if (!type) return fail("Поддерживаются только PNG, JPEG и WebP");
  const name = await saveAvatar(buf, type);
  await prisma.user.update({ where: { id: user.id }, data: { avatarFile: name } });
  await deleteAvatar(user.avatarFile);
  revalidatePath("/", "layout");
  return done("Аватарка обновлена");
}

export async function generateAvatarAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const description = str(fd, "description", 300);
  if (description.length < 3) return fail("Опишите аватарку хотя бы парой слов");
  if (user.avatarGenerations >= env.avatarGenerationLimit) {
    return fail(`Лимит генераций исчерпан (${env.avatarGenerationLimit}). Можно загрузить своё фото.`);
  }
  if (hitLimit(`gen:${user.id}`, 1, 10_000)) return fail("Подождите несколько секунд");
  // резервируем попытку атомарно, чтобы параллельные запросы не обошли лимит
  const reserved = await prisma.user.updateMany({
    where: { id: user.id, avatarGenerations: { lt: env.avatarGenerationLimit } },
    data: { avatarGenerations: { increment: 1 } },
  });
  if (reserved.count === 0) return fail("Лимит генераций исчерпан");
  const result = await generateAvatar(description);
  await prisma.user.update({ where: { id: user.id }, data: { avatarFile: result.file } });
  await deleteAvatar(user.avatarFile);
  revalidatePath("/", "layout");
  const left = env.avatarGenerationLimit - user.avatarGenerations - 1;
  return done(
    (result.source === "ai" ? "Готово! Новогодняя аватарка создана." : "Готово! Нарисовали для вас новогоднего енота.") +
      ` Осталось попыток: ${left}`,
  );
}

export async function removeAvatar() {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { avatarFile: null } });
  await deleteAvatar(user.avatarFile);
  revalidatePath("/", "layout");
}

export async function deleteAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (str(fd, "confirm", 20).toLowerCase() !== "удалить") return fail("Введите слово «удалить» для подтверждения");
  await deleteAvatar(user.avatarFile);
  await prisma.user.delete({ where: { id: user.id } });
  await destroySession();
  redirect("/?deleted=1");
}
