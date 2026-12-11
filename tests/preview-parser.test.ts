import { describe, expect, it } from "vitest";
import { parseWishlistHtml } from "../src/lib/preview-parser";

const base = "https://wish.example.ru/list/42";

describe("parseWishlistHtml", () => {
  it("достаёт товары из JSON-LD ItemList", () => {
    const html = `<html><head><title>Мой вишлист</title>
      <script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: [
          { "@type": "ListItem", position: 1, item: { "@type": "Product", name: "Плед &amp; подушка", url: "/p/1", image: ["/img/1.jpg"], offers: { price: "1990", priceCurrency: "RUB" } } },
          { "@type": "ListItem", position: 2, item: { "@type": "Product", name: "Книга", url: "https://shop.ru/book", image: { url: "https://shop.ru/b.png" } } },
          { "@type": "ListItem", position: 3, name: "Носки", url: "https://shop.ru/socks" },
        ],
      })}</script></head></html>`;
    const p = parseWishlistHtml(html, base);
    expect(p.title).toBe("Мой вишлист");
    expect(p.items).toHaveLength(3);
    expect(p.items[0]).toEqual({ title: "Плед & подушка", url: "https://wish.example.ru/p/1", imageUrl: "https://wish.example.ru/img/1.jpg", price: "1 990 ₽" });
    expect(p.items[1].imageUrl).toBe("https://shop.ru/b.png");
    expect(p.items[2]).toMatchObject({ title: "Носки", url: "https://shop.ru/socks" });
  });

  it("поддерживает @graph и одиночный Product", () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Product"],"name":"Кружка","image":"https://s.ru/m.jpg","offers":[{"price":450,"priceCurrency":"RUB"}]}]}</script>`;
    const p = parseWishlistHtml(html, base);
    expect(p.items).toEqual([{ title: "Кружка", url: null, imageUrl: "https://s.ru/m.jpg", price: "450 ₽" }]);
  });

  it("падает обратно на Open Graph", () => {
    const html = `<head>
      <meta property="og:title" content="Наушники &quot;Тишина&quot;">
      <meta content="//cdn.shop.ru/h.webp" property="og:image" />
      <meta property="product:price:amount" content="5490.5"><meta property="product:price:currency" content="RUB">
      <meta name="description" content="Беспроводные">
      <title>Не то</title></head>`;
    const p = parseWishlistHtml(html, "https://shop.ru/item/7");
    expect(p.title).toBe('Наушники "Тишина"');
    expect(p.description).toBe("Беспроводные");
    expect(p.items).toEqual([{ title: 'Наушники "Тишина"', url: "https://shop.ru/item/7", imageUrl: "https://cdn.shop.ru/h.webp", price: "5 490,5 ₽" }]);
  });

  it("использует <title>, если нет OG, и игнорирует битый JSON-LD", () => {
    const html = `<title>  Простая   страница </title><script type="application/ld+json">{oops</script>`;
    const p = parseWishlistHtml(html, base);
    expect(p.items).toEqual([{ title: "Простая страница", url: base, imageUrl: null, price: null }]);
  });

  it("отбрасывает javascript: ссылки и дубли", () => {
    const item = { "@type": "Product", name: "X", url: "javascript:alert(1)", image: "javascript:x" };
    const html = `<script type="application/ld+json">${JSON.stringify([item, item])}</script>`;
    const p = parseWishlistHtml(html, base);
    expect(p.items).toEqual([{ title: "X", url: null, imageUrl: null, price: null }]);
  });

  it("пустая страница — пустой список", () => {
    expect(parseWishlistHtml("<html></html>", base).items).toEqual([]);
  });
});
