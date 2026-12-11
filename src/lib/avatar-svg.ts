import { extractKeywords } from "./avatar-keywords";

/** FNV-1a 32-bit — детерминированный хэш строки. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 0x100000000;
  };
}

const BACKGROUNDS = ["#dff1ff", "#e6f7ec", "#fff1dc", "#f3e8ff", "#ffe6ea", "#e8ecff"];
const SCARVES = ["#d63a3a", "#2f9e5b", "#2f5fd6", "#f2c230", "#8a4fd1", "#e86aa6"];
const FURS: Record<string, [string, string]> = {
  default: ["#8e949c", "#5f656d"],
  fox: ["#e58a3a", "#b35f1d"],
  bear: ["#9b6b45", "#6e4628"],
  panda: ["#f1f1f1", "#2b2b33"],
  cat: ["#b0a69a", "#7d7368"],
  squirrel: ["#c47a42", "#8c4f22"],
};
const FUR_BY_ANIMAL: Record<string, string> = { fox: "fox", bear: "bear", panda: "panda", cat: "cat", squirrel: "squirrel" };
const HATS = ["santa", "beanie", "elf", "antlers", "crown"] as const;
const ACCESSORIES = ["snow", "gift", "candy", "tree", "mug", "none"] as const;

function hat(type: string, color: string): string {
  switch (type) {
    case "beanie":
      return `<path d="M70 92 Q128 20 186 92 Z" fill="${color}"/><rect x="64" y="84" width="128" height="20" rx="10" fill="#ffffff" opacity=".9"/><path d="M88 70h80M98 56h60" stroke="#ffffff" stroke-width="5" opacity=".55"/><circle cx="128" cy="34" r="13" fill="#ffffff"/>`;
    case "elf":
      return `<path d="M72 94 L150 14 L184 94 Z" fill="#2f9e5b"/><rect x="66" y="86" width="124" height="16" rx="8" fill="#d63a3a"/><circle cx="150" cy="14" r="9" fill="#f2c230"/>`;
    case "antlers":
      return `<g stroke="#8a5a32" stroke-width="7" stroke-linecap="round" fill="none"><path d="M92 82 L80 40 M84 54 L66 46 M82 46 L92 30"/><path d="M164 82 L176 40 M172 54 L190 46 M174 46 L164 30"/></g><path d="M82 84 Q128 66 174 84" stroke="${color}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    case "crown":
      return `<g><ellipse cx="100" cy="80" rx="16" ry="9" fill="#2f9e5b" transform="rotate(-25 100 80)"/><ellipse cx="156" cy="80" rx="16" ry="9" fill="#2f9e5b" transform="rotate(25 156 80)"/><ellipse cx="128" cy="72" rx="16" ry="9" fill="#3fb36d"/><circle cx="118" cy="78" r="7" fill="#d63a3a"/><circle cx="132" cy="82" r="7" fill="#d63a3a"/><circle cx="125" cy="70" r="7" fill="#e04848"/></g>`;
    default: // santa
      return `<path d="M70 94 Q110 18 176 40 Q160 60 186 94 Z" fill="${color === "#f4f4f4" ? "#d63a3a" : color}"/><rect x="62" y="86" width="132" height="20" rx="10" fill="#ffffff"/><circle cx="178" cy="40" r="13" fill="#ffffff"/>`;
  }
}

function accessory(type: string, r: () => number): string {
  switch (type) {
    case "snow": {
      let s = "";
      for (let i = 0; i < 7; i++) {
        const x = Math.round(16 + r() * 224), y = Math.round(14 + r() * 120), sz = Math.round(3 + r() * 4);
        s += `<circle cx="${x}" cy="${y}" r="${sz}" fill="#ffffff" opacity=".9"/>`;
      }
      return s;
    }
    case "gift":
      return `<rect x="186" y="196" width="46" height="40" rx="4" fill="#d63a3a"/><rect x="205" y="196" width="8" height="40" fill="#f2c230"/><rect x="186" y="210" width="46" height="8" fill="#f2c230"/><path d="M209 196 q-14 -16 -20 -4 q6 6 20 4 q14 -16 20 -4 q-6 6 -20 4" fill="#f2c230"/>`;
    case "candy":
      return `<path d="M210 240 V184 a14 14 0 0 1 28 0" stroke="#ffffff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M210 232 V184 a14 14 0 0 1 28 0" stroke="#d63a3a" stroke-width="10" fill="none" stroke-dasharray="8 8" stroke-linecap="butt"/>`;
    case "tree":
      return `<path d="M30 236 L52 186 L74 236 Z" fill="#2f9e5b"/><path d="M36 210 L52 170 L68 210 Z" fill="#3fb36d"/><circle cx="52" cy="166" r="5" fill="#f2c230"/><rect x="48" y="236" width="8" height="10" fill="#8a5a32"/>`;
    case "mug":
      return `<rect x="190" y="200" width="36" height="38" rx="6" fill="#ffffff" stroke="#c9c9c9" stroke-width="2"/><path d="M226 208 a10 10 0 0 1 0 20" stroke="#c9c9c9" stroke-width="5" fill="none"/><path d="M200 190 q4 -8 0 -14 M214 190 q4 -8 0 -14" stroke="#ffffff" stroke-width="3" fill="none" opacity=".9"/>`;
    default:
      return "";
  }
}

/**
 * Детерминированная новогодняя SVG-аватарка енота.
 * Описание влияет на шапку, шарф, цвета и аксессуары; сам текст в SVG не попадает.
 */
export function generateRaccoonSvg(description: string): string {
  const norm = description.trim().toLowerCase();
  const seed = hashString(norm || "енот");
  const r = rng(seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];
  const kw = extractKeywords(norm);

  const bg = pick(BACKGROUNDS);
  const scarf = kw.colors[0]?.hex ?? pick(SCARVES);
  const hatColor = kw.colors[1]?.hex ?? kw.colors[0]?.hex ?? "#d63a3a";
  const hatType = kw.hat ?? pick(HATS);
  const itemKeys = kw.items.map((i) => i.key);
  const acc = itemKeys.find((k) => (ACCESSORIES as readonly string[]).includes(k)) ?? pick(ACCESSORIES);
  const glasses = itemKeys.includes("glasses") || (!kw.items.length && r() < 0.2);
  const [fur, furDark] = FURS[FUR_BY_ANIMAL[kw.animal ?? ""] ?? "default"];
  const blush = r() < 0.6;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="Новогодний енот">
<rect width="256" height="256" rx="32" fill="${bg}"/>
${acc === "snow" ? accessory("snow", r) : ""}
<path d="M40 256 Q48 190 128 186 Q208 190 216 256 Z" fill="${fur}"/>
<path d="M58 206 Q128 236 198 206 L204 228 Q128 258 52 228 Z" fill="${scarf}"/>
<rect x="150" y="214" width="24" height="42" rx="6" fill="${scarf}" transform="rotate(-8 162 230)"/>
<path d="M64 214 Q128 240 192 214" stroke="#ffffff" stroke-width="4" fill="none" opacity=".45" stroke-dasharray="6 8"/>
<circle cx="78" cy="86" r="24" fill="${furDark}"/><circle cx="178" cy="86" r="24" fill="${furDark}"/>
<circle cx="78" cy="88" r="12" fill="#f3d6cf"/><circle cx="178" cy="88" r="12" fill="#f3d6cf"/>
<ellipse cx="128" cy="134" rx="74" ry="64" fill="${fur}"/>
<path d="M58 128 Q92 104 122 130 Q128 134 134 130 Q164 104 198 128 Q190 156 160 150 Q138 146 128 156 Q118 146 96 150 Q66 156 58 128 Z" fill="#2b2b33"/>
<ellipse cx="128" cy="166" rx="34" ry="26" fill="#f4f1ec"/>
<circle cx="100" cy="132" r="9" fill="#ffffff"/><circle cx="156" cy="132" r="9" fill="#ffffff"/>
<circle cx="101" cy="133" r="5" fill="#1d1d22"/><circle cx="157" cy="133" r="5" fill="#1d1d22"/>
<circle cx="103" cy="131" r="1.8" fill="#ffffff"/><circle cx="159" cy="131" r="1.8" fill="#ffffff"/>
${glasses ? `<g fill="none" stroke="#1d1d22" stroke-width="4"><circle cx="100" cy="132" r="17"/><circle cx="156" cy="132" r="17"/><path d="M117 132 Q128 126 139 132"/></g>` : ""}
<ellipse cx="128" cy="156" rx="10" ry="7" fill="#1d1d22"/>
<path d="M118 170 Q128 180 138 170" stroke="#1d1d22" stroke-width="3.5" fill="none" stroke-linecap="round"/>
${blush ? `<ellipse cx="88" cy="164" rx="9" ry="5" fill="#f28b9b" opacity=".55"/><ellipse cx="168" cy="164" rx="9" ry="5" fill="#f28b9b" opacity=".55"/>` : ""}
${hat(hatType, hatColor)}
${acc !== "snow" ? accessory(acc, r) : ""}
</svg>`;
}
