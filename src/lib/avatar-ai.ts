import "server-only";
import { buildAnonymizedPrompt } from "./avatar-keywords";
import { generateRaccoonSvg } from "./avatar-svg";
import { env } from "./env";
import { detectImageType } from "./upload-names";
import { saveAvatar } from "./uploads";

export interface GeneratedAvatar {
  file: string;
  source: "ai" | "svg";
}

async function generateWithCloudflare(description: string): Promise<Buffer | null> {
  const { accountId, apiToken } = env.cloudflare;
  if (!accountId || !apiToken) return null;
  const prompt = buildAnonymizedPrompt(description); // без имени, почты и прочих ПДн
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, steps: 4 }),
        signal: ctrl.signal,
      },
    );
    if (!res.ok) {
      console.warn(`[avatar] Cloudflare AI ответил ${res.status}, используем SVG-енота`);
      return null;
    }
    const json = (await res.json()) as { result?: { image?: string } };
    const b64 = json.result?.image;
    if (!b64) return null;
    const buf = Buffer.from(b64, "base64");
    return buf.length > 0 && buf.length < 5 * 1024 * 1024 && detectImageType(buf) ? buf : null;
  } catch (e) {
    console.warn("[avatar] Ошибка Cloudflare AI, используем SVG-енота:", (e as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateAvatar(description: string): Promise<GeneratedAvatar> {
  const img = await generateWithCloudflare(description);
  if (img) {
    const ext = detectImageType(img)!;
    return { file: await saveAvatar(img, ext), source: "ai" };
  }
  const svg = generateRaccoonSvg(description);
  return { file: await saveAvatar(svg, "svg"), source: "svg" };
}
