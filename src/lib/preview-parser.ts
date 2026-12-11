export interface ParsedItem {
  title: string;
  url: string | null;
  imageUrl: string | null;
  price: string | null;
}

export interface ParsedPreview {
  title: string | null;
  description: string | null;
  image: string | null;
  items: ParsedItem[];
}

const MAX_ITEMS = 60;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function clean(s: unknown, max = 300): string | null {
  if (typeof s !== "string" && typeof s !== "number") return null;
  const v = decodeEntities(String(s)).replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
}

function absUrl(raw: unknown, base: string): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const u = new URL(decodeEntities(raw.trim()), base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString().slice(0, 2048);
  } catch {
    return null;
  }
}

function parseAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) attrs[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  return attrs;
}

function readMeta(html: string): Record<string, string> {
  const meta: Record<string, string> = {};
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const a = parseAttrs(m[0]);
    const key = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (key && a.content !== undefined && meta[key] === undefined) meta[key] = a.content;
  }
  return meta;
}

export function formatPrice(amount: unknown, currency?: unknown): string | null {
  const a = clean(amount, 40);
  if (!a) return null;
  const cur = typeof currency === "string" ? currency.toUpperCase() : "";
  const sym = cur === "RUB" || cur === "RUR" ? "₽" : cur;
  const n = Number(a.replace(",", "."));
  const num = Number.isFinite(n) ? n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }).replace(/[\u00a0\u202f]/g, " ") : a;
  return sym ? `${num} ${sym}` : num;
}

function firstImage(img: unknown, base: string): string | null {
  if (Array.isArray(img)) return firstImage(img[0], base);
  if (img && typeof img === "object") {
    const o = img as Record<string, unknown>;
    return absUrl(o.url ?? o.contentUrl, base);
  }
  return absUrl(img, base);
}

function priceFromOffers(offers: unknown): string | null {
  if (Array.isArray(offers)) return priceFromOffers(offers[0]);
  if (!offers || typeof offers !== "object") return null;
  const o = offers as Record<string, unknown>;
  return formatPrice(o.price ?? o.lowPrice, o.priceCurrency);
}

function hasType(node: Record<string, unknown>, type: string): boolean {
  const t = node["@type"];
  return Array.isArray(t) ? t.includes(type) : t === type;
}

function collectNodes(data: unknown, out: Record<string, unknown>[], depth = 0) {
  if (depth > 6 || !data) return;
  if (Array.isArray(data)) {
    for (const d of data) collectNodes(d, out, depth + 1);
    return;
  }
  if (typeof data === "object") {
    const o = data as Record<string, unknown>;
    out.push(o);
    if (o["@graph"]) collectNodes(o["@graph"], out, depth + 1);
  }
}

function productToItem(p: Record<string, unknown>, base: string): ParsedItem | null {
  const title = clean(p.name);
  if (!title) return null;
  return {
    title,
    url: absUrl(p.url, base),
    imageUrl: firstImage(p.image, base),
    price: priceFromOffers(p.offers),
  };
}

function readJsonLd(html: string): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      collectNodes(JSON.parse(m[1].trim()), nodes);
    } catch {
      /* битый JSON-LD пропускаем */
    }
  }
  return nodes;
}

/** Разбирает HTML страницы вишлиста/товара: JSON-LD (ItemList/Product) → Open Graph → <title>. */
export function parseWishlistHtml(html: string, pageUrl: string): ParsedPreview {
  const meta = readMeta(html);
  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = clean(meta["og:title"] ?? meta["twitter:title"] ?? titleTag);
  const description = clean(meta["og:description"] ?? meta["description"], 500);
  const image = absUrl(meta["og:image"] ?? meta["og:image:url"] ?? meta["twitter:image"], pageUrl);

  const items: ParsedItem[] = [];
  const seen = new Set<string>();
  const push = (it: ParsedItem | null) => {
    if (!it || items.length >= MAX_ITEMS) return;
    const key = `${it.url ?? ""}|${it.title}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(it);
  };

  for (const node of readJsonLd(html)) {
    if (hasType(node, "ItemList") && Array.isArray(node.itemListElement)) {
      for (const el of node.itemListElement as unknown[]) {
        if (!el || typeof el !== "object") continue;
        const e = el as Record<string, unknown>;
        const inner = e.item;
        if (inner && typeof inner === "object") push(productToItem(inner as Record<string, unknown>, pageUrl));
        else if (e.name) push(productToItem({ name: e.name, url: e.url ?? inner, image: e.image }, pageUrl));
      }
    } else if (hasType(node, "Product")) {
      push(productToItem(node, pageUrl));
    }
  }

  if (items.length === 0 && title) {
    push({
      title,
      url: pageUrl,
      imageUrl: image,
      price: formatPrice(
        meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta["price"],
        meta["product:price:currency"] ?? meta["og:price:currency"] ?? meta["pricecurrency"],
      ),
    });
  }

  return { title, description, image, items };
}
