import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { parseWishlistHtml, ParsedPreview } from "./preview-parser";
import { safeFetchHtml } from "./safe-fetch";
import { assertSafeUrlSyntax } from "./ssrf";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

/** Получить превью вишлиста: сначала из кэша, иначе безопасно скачать и разобрать. */
export async function getUrlPreview(rawUrl: string): Promise<ParsedPreview> {
  const url = assertSafeUrlSyntax(rawUrl).toString();
  const cached = await prisma.urlPreviewCache.findUnique({ where: { url } });
  if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
    return cached.data as unknown as ParsedPreview;
  }
  const page = await safeFetchHtml(url);
  const preview = parseWishlistHtml(page.body, page.url);
  const data = preview as unknown as Prisma.InputJsonValue;
  await prisma.urlPreviewCache.upsert({
    where: { url },
    create: { url, data },
    update: { data, fetchedAt: new Date() },
  });
  return preview;
}
