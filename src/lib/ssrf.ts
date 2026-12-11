import net from "node:net";
import dns from "node:dns";

const blockList = new net.BlockList();
const V4 = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const;
const V6 = [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64],
  ["2001::", 32], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10],
  ["fec0::", 10], ["ff00::", 8],
] as const;
for (const [a, p] of V4) blockList.addSubnet(a, p, "ipv4");
for (const [a, p] of V6) blockList.addSubnet(a, p, "ipv6");

/** true, если IP-адрес приватный, локальный, служебный или некорректный. */
export function isBlockedIp(ip: string): boolean {
  let addr = ip.trim().replace(/^\[|\]$/g, "");
  const zone = addr.indexOf("%");
  if (zone >= 0) addr = addr.slice(0, zone);
  const family = net.isIP(addr);
  if (family === 0) return true;
  if (family === 6) {
    // IPv4-mapped / IPv4-compatible адреса (::ffff:127.0.0.1, ::ffff:7f00:1)
    const lower = addr.toLowerCase();
    const mapped = lower.match(/^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/) || lower.match(/^::(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedIp(mapped[1]);
    const hexMapped = lower.match(/^(?:0*:)*:?ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16), lo = parseInt(hexMapped[2], 16);
      return isBlockedIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    if (blockList.check(addr, "ipv6")) return true;
    // весь ::ffff:0:0/96 считаем заблокированным, если не распознали выше
    return /^(?:0*:)*:?ffff:/.test(lower);
  }
  return blockList.check(addr, "ipv4");
}

export class UnsafeUrlError extends Error {}

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".intranet"];

/** Синтаксическая проверка URL (без DNS). Бросает UnsafeUrlError. */
export function assertSafeUrlSyntax(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new UnsafeUrlError("Некорректная ссылка");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Разрешены только ссылки http и https");
  }
  if (url.username || url.password) throw new UnsafeUrlError("Ссылки с логином и паролем не поддерживаются");
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new UnsafeUrlError("Нестандартные порты не поддерживаются");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) throw new UnsafeUrlError("Некорректная ссылка");
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new UnsafeUrlError("Адрес недоступен");
  } else {
    if (host === "localhost" || !host.includes(".") || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
      throw new UnsafeUrlError("Адрес недоступен");
    }
  }
  return url;
}

export type Resolver = (host: string) => Promise<{ address: string; family: number }[]>;

export const defaultResolver: Resolver = (host) => dns.promises.lookup(host, { all: true, verbatim: true });

/** Полная проверка: синтаксис + все DNS-записи должны быть публичными. */
export async function assertSafeUrl(raw: string, resolve: Resolver = defaultResolver): Promise<URL> {
  const url = assertSafeUrlSyntax(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) return url;
  let addrs: { address: string }[];
  try {
    addrs = await resolve(host);
  } catch {
    throw new UnsafeUrlError("Не удалось найти сайт по этой ссылке");
  }
  if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) {
    throw new UnsafeUrlError("Адрес недоступен");
  }
  return url;
}

/** Безопасная http(s)-ссылка для отображения (защита от javascript: и т.п.). */
export function sanitizeLink(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString().slice(0, 2048);
  } catch {
    return null;
  }
}
