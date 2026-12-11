import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import type { LookupFunction } from "node:net";
import { assertSafeUrl, isBlockedIp, UnsafeUrlError } from "./ssrf";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/**
 * DNS-lookup, который проверяет адрес прямо при подключении —
 * защита от DNS rebinding (между проверкой и запросом адрес не подменить).
 */
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => isBlockedIp(a.address))) {
      return callback(new UnsafeUrlError("Адрес недоступен"), "", 4);
    }
    if ((options as dns.LookupOptions).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export interface FetchedPage {
  url: string;
  status: number;
  contentType: string;
  body: string;
}

function requestOnce(url: URL): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup,
        timeout: TIMEOUT_MS,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; SecretSantaPreview/1.0)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.6",
          "Accept-Encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, headers: res.headers, body: Buffer.alloc(0) });
        }
        const declared = Number(res.headers["content-length"]);
        if (declared > MAX_BYTES) {
          res.destroy();
          return reject(new Error("Страница слишком большая"));
        }
        const enc = String(res.headers["content-encoding"] || "").toLowerCase();
        let stream: NodeJS.ReadableStream = res;
        if (enc === "gzip" || enc === "x-gzip") stream = res.pipe(zlib.createGunzip());
        else if (enc === "deflate") stream = res.pipe(zlib.createInflate());
        else if (enc === "br") stream = res.pipe(zlib.createBrotliDecompress());
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_BYTES) {
            res.destroy();
            reject(new Error("Страница слишком большая"));
            return;
          }
          chunks.push(c);
        });
        stream.on("end", () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("Сайт не ответил вовремя")));
    req.on("error", reject);
    req.end();
  });
}

function decode(body: Buffer, contentType: string): string {
  let charset = contentType.match(/charset=([\w-]+)/i)?.[1];
  if (!charset) {
    const head = body.subarray(0, 4096).toString("latin1");
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

/** Безопасная загрузка HTML-страницы по пользовательской ссылке. */
export async function safeFetchHtml(rawUrl: string): Promise<FetchedPage> {
  let url = await assertSafeUrl(rawUrl);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const res = await requestOnce(url);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.location;
      if (!loc) throw new Error("Некорректное перенаправление");
      url = await assertSafeUrl(new URL(loc, url).toString());
      continue;
    }
    const contentType = String(res.headers["content-type"] || "");
    if (res.status >= 400) throw new Error(`Сайт ответил ошибкой ${res.status}`);
    if (contentType && !/html|xml/i.test(contentType)) throw new Error("По ссылке не веб-страница");
    return { url: url.toString(), status: res.status, contentType, body: decode(res.body, contentType) };
  }
  throw new Error("Слишком много перенаправлений");
}
