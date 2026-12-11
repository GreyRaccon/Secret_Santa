import { describe, expect, it } from "vitest";
import { buildAnonymizedPrompt, extractKeywords } from "../src/lib/avatar-keywords";
import { generateRaccoonSvg } from "../src/lib/avatar-svg";

describe("generateRaccoonSvg", () => {
  it("возвращает валидный самодостаточный SVG", () => {
    const svg = generateRaccoonSvg("енот в красной шапке");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trim().endsWith("</svg>")).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).not.toMatch(/<script|href=|url\(|on\w+=/i);
  });

  it("детерминирован", () => {
    expect(generateRaccoonSvg("Котик с гитарой")).toBe(generateRaccoonSvg("  котик с гитарой "));
  });

  it("разные описания дают разные аватарки", () => {
    const set = new Set(["снег", "подарок", "очки", "олень", "эльф", "шапка", "зелёный", "синий"].map(generateRaccoonSvg));
    expect(set.size).toBeGreaterThan(5);
  });

  it("учитывает ключевые слова", () => {
    expect(generateRaccoonSvg("в очках")).toContain('stroke="#1d1d22" stroke-width="4"');
    expect(generateRaccoonSvg("олень")).toContain("#8a5a32");
    expect(generateRaccoonSvg("зелёный шарф")).toContain("#2f9e5b");
  });

  it("не вставляет текст пользователя в SVG", () => {
    const svg = generateRaccoonSvg('<script>alert(1)</script> Иван ivan@mail.ru');
    expect(svg).not.toContain("Иван");
    expect(svg).not.toContain("ivan@mail.ru");
    expect(svg).not.toContain("<script");
  });
});

describe("buildAnonymizedPrompt", () => {
  it("содержит только слова из белого списка", () => {
    const prompt = buildAnonymizedPrompt("Меня зовут Иван Петров, ivan@mail.ru, люблю кофе, синий цвет и котов");
    expect(prompt).not.toMatch(/Иван|Петров|ivan|mail/i);
    expect(prompt).toContain("cat");
    expect(prompt).toContain("coffee");
    expect(prompt).toContain("blue");
    expect(prompt).toMatch(/New Year/);
  });

  it("по умолчанию — енот в шапке Санты", () => {
    const prompt = buildAnonymizedPrompt("что-нибудь");
    expect(prompt).toContain("raccoon");
    expect(prompt).toContain("santa hat");
  });

  it("extractKeywords различает типы", () => {
    const k = extractKeywords("Лиса в эльфийской шапке, красный и золотой, подарок");
    expect(k.animal).toBe("fox");
    expect(k.hat).toBe("elf");
    expect(k.colors.map((c) => c.en)).toEqual(["red", "gold"]);
    expect(k.items.map((i) => i.key)).toEqual(["gift"]);
  });
});
