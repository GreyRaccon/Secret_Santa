import { AVATAR_TYPES, AvatarExt, isSafeAvatarName } from "@/lib/upload-names";
import { readAvatar } from "@/lib/uploads";

export async function GET(_req: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!isSafeAvatarName(filename)) return new Response("Not found", { status: 404 });
  const data = await readAvatar(filename);
  if (!data) return new Response("Not found", { status: 404 });
  const ext = filename.split(".").pop() as AvatarExt;
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": AVATAR_TYPES[ext],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // SVG генерируем сами, но на всякий случай запрещаем в нём скрипты
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
