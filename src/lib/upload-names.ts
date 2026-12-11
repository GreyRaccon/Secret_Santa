import { randomBytes } from "node:crypto";

export const AVATAR_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
} as const;
export type AvatarExt = keyof typeof AVATAR_TYPES;

const NAME_RE = /^[a-f0-9]{32}\.(png|jpg|webp|svg)$/;

export function isSafeAvatarName(name: string): boolean {
  return NAME_RE.test(name);
}

export function newAvatarName(ext: AvatarExt): string {
  return `${randomBytes(16).toString("hex")}.${ext}`;
}

/** Определяем формат по сигнатуре файла (не доверяем имени и MIME из браузера). */
export function detectImageType(buf: Uint8Array): "png" | "jpg" | "webp" | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length >= 12 &&
    String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === "RIFF" &&
    String.fromCharCode(buf[8], buf[9], buf[10], buf[11]) === "WEBP"
  ) return "webp";
  return null;
}
