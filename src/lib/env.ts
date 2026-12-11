import "server-only";

function int(name: string, def: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : def;
}

const isProd = process.env.NODE_ENV === "production";

export const env = {
  isProd,
  appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  authSecret: (() => {
    const s = process.env.AUTH_SECRET;
    if (s && s.length >= 32) return s;
    if (isProd && process.env.NEXT_PHASE !== "phase-production-build") {
      console.warn("[auth] AUTH_SECRET не задан или короче 32 символов — задайте его в .env!");
    }
    return s || "dev-insecure-secret-change-me-please-0123456789";
  })(),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProd,
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
  avatarGenerationLimit: int("AVATAR_GENERATION_LIMIT", 3),
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: int("SMTP_PORT", 465),
    secure: (process.env.SMTP_SECURE ?? "true") === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASSWORD || "",
    from: process.env.SMTP_FROM || "Тайный Санта <no-reply@example.ru>",
  },
  cloudflare: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
    apiToken: process.env.CLOUDFLARE_API_TOKEN || "",
  },
};
