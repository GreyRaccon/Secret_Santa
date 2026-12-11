import { describe, expect, it } from "vitest";
import { generateOtp, hashOtp, isOtpExpired, isValidEmail, normalizeEmail, verifyOtpHash } from "../src/lib/otp";
import { detectImageType, isSafeAvatarName, newAvatarName } from "../src/lib/upload-names";

const SECRET = "test-secret-test-secret-test-secret!";

describe("OTP", () => {
  it("генерирует 6 цифр", () => {
    for (let i = 0; i < 500; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  it("коды достаточно разнообразны", () => {
    expect(new Set(Array.from({ length: 200 }, generateOtp)).size).toBeGreaterThan(190);
  });

  it("хэш не содержит код и зависит от почты и секрета", () => {
    const h = hashOtp("a@b.ru", "123456", SECRET);
    expect(h).toMatch(/^[a-f0-9]{64}$/);
    expect(h).not.toContain("123456");
    expect(hashOtp("c@b.ru", "123456", SECRET)).not.toBe(h);
    expect(hashOtp("a@b.ru", "123456", SECRET + "x")).not.toBe(h);
    expect(hashOtp(" A@B.ru ", "123456", SECRET)).toBe(h);
  });

  it("проверяет код", () => {
    const h = hashOtp("a@b.ru", "042137", SECRET);
    expect(verifyOtpHash("a@b.ru", "042137", h, SECRET)).toBe(true);
    expect(verifyOtpHash("a@b.ru", "042 137", h, SECRET)).toBe(true);
    expect(verifyOtpHash("a@b.ru", "042138", h, SECRET)).toBe(false);
    expect(verifyOtpHash("x@b.ru", "042137", h, SECRET)).toBe(false);
    expect(verifyOtpHash("a@b.ru", "42137", h, SECRET)).toBe(false);
    expect(verifyOtpHash("a@b.ru", "abcdef", h, SECRET)).toBe(false);
    expect(verifyOtpHash("a@b.ru", "042137", "zz", SECRET)).toBe(false);
  });

  it("срок действия", () => {
    const now = new Date("2026-12-11T12:00:00Z");
    expect(isOtpExpired(new Date("2026-12-11T12:09:59Z"), now)).toBe(false);
    expect(isOtpExpired(new Date("2026-12-11T12:00:00Z"), now)).toBe(true);
  });

  it("почта", () => {
    expect(normalizeEmail("  Ivan@Mail.RU ")).toBe("ivan@mail.ru");
    expect(isValidEmail("ivan@mail.ru")).toBe(true);
    expect(isValidEmail("ivan@mail")).toBe(false);
    expect(isValidEmail("a b@c.ru")).toBe(false);
  });
});

describe("имена и типы файлов аватарок", () => {
  it("строгая проверка имени", () => {
    expect(isSafeAvatarName(newAvatarName("png"))).toBe(true);
    expect(isSafeAvatarName("../../etc/passwd")).toBe(false);
    expect(isSafeAvatarName("0123456789abcdef0123456789abcdef.html")).toBe(false);
    expect(isSafeAvatarName("0123456789abcdef0123456789abcdef.png/..")).toBe(false);
  });
  it("определяет формат по сигнатуре", () => {
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(detectImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});
