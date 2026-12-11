import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { AvatarExt, isSafeAvatarName, newAvatarName } from "./upload-names";

function avatarDir() {
  return path.resolve(env.uploadDir, "avatars");
}

export async function saveAvatar(data: Buffer | string, ext: AvatarExt): Promise<string> {
  const dir = avatarDir();
  await mkdir(dir, { recursive: true });
  const name = newAvatarName(ext);
  await writeFile(path.join(dir, name), data, { mode: 0o644 });
  return name;
}

export async function readAvatar(name: string): Promise<Buffer | null> {
  if (!isSafeAvatarName(name)) return null;
  const dir = avatarDir();
  const full = path.join(dir, name);
  if (path.dirname(full) !== dir) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function deleteAvatar(name: string | null | undefined) {
  if (!name || !isSafeAvatarName(name)) return;
  await unlink(path.join(avatarDir(), name)).catch(() => {});
}
