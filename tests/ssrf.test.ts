import { describe, expect, it } from "vitest";
import { assertSafeUrl, assertSafeUrlSyntax, isBlockedIp, sanitizeLink, UnsafeUrlError } from "../src/lib/ssrf";

describe("isBlockedIp", () => {
  it.each([
    "127.0.0.1", "127.1.2.3", "10.0.0.5", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1",
    "::ffff:7f00:1", "::ffff:a9fe:a9fe", "64:ff9b::7f00:1", "not-an-ip",
  ])("блокирует %s", (ip) => expect(isBlockedIp(ip)).toBe(true));

  it.each(["8.8.8.8", "77.88.55.242", "172.32.0.1", "2a02:6b8::2:242", "::ffff:8.8.8.8"])(
    "пропускает публичный %s",
    (ip) => expect(isBlockedIp(ip)).toBe(false),
  );
});

describe("assertSafeUrlSyntax", () => {
  it.each([
    "file:///etc/passwd", "ftp://example.com", "javascript:alert(1)", "gopher://x.ru",
    "http://localhost/", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data",
    "http://user:pass@example.com/", "http://example.com:8080/", "http://intranet/", "http://printer.local/",
    "not a url",
  ])("отклоняет %s", (u) => expect(() => assertSafeUrlSyntax(u)).toThrow(UnsafeUrlError));

  it("принимает обычные ссылки", () => {
    expect(assertSafeUrlSyntax("https://www.ozon.ru/product/123").hostname).toBe("www.ozon.ru");
    expect(assertSafeUrlSyntax("http://example.com:80/a").hostname).toBe("example.com");
  });
});

describe("assertSafeUrl (DNS)", () => {
  const resolver = (map: Record<string, string[]>) => async (host: string) =>
    (map[host] ?? []).map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));

  it("пропускает домен с публичными адресами", async () => {
    const url = await assertSafeUrl("https://shop.example.com/x", resolver({ "shop.example.com": ["93.184.216.34"] }));
    expect(url.hostname).toBe("shop.example.com");
  });

  it("блокирует домен, указывающий на приватный адрес", async () => {
    await expect(assertSafeUrl("https://evil.example.com/", resolver({ "evil.example.com": ["10.0.0.1"] }))).rejects.toThrow(UnsafeUrlError);
  });

  it("блокирует, если хоть одна запись приватная", async () => {
    await expect(
      assertSafeUrl("https://mixed.example.com/", resolver({ "mixed.example.com": ["93.184.216.34", "169.254.169.254"] })),
    ).rejects.toThrow(UnsafeUrlError);
  });

  it("блокирует домен без записей", async () => {
    await expect(assertSafeUrl("https://nx.example.com/", resolver({}))).rejects.toThrow(UnsafeUrlError);
  });
});

describe("sanitizeLink", () => {
  it("оставляет только http(s)", () => {
    expect(sanitizeLink("javascript:alert(1)")).toBeNull();
    expect(sanitizeLink("data:text/html,x")).toBeNull();
    expect(sanitizeLink("https://a.ru/b")).toBe("https://a.ru/b");
    expect(sanitizeLink("")).toBeNull();
  });
});
