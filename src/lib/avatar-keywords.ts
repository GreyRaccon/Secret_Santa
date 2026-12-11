/**
 * Извлечение ключевых слов из описания аватарки по белому списку.
 * В промпт для внешнего ИИ попадают ТОЛЬКО слова из этого списка (на английском),
 * поэтому имя, почта и любые другие персональные данные туда не уходят (152-ФЗ).
 */
type Kind = "animal" | "color" | "item" | "hat";
interface Entry { stems: string[]; en: string; kind: Kind; key: string }

const DICT: Entry[] = [
  // животные (длинные основы — раньше коротких)
  { stems: ["белк", "squirrel"], en: "squirrel", kind: "animal", key: "squirrel" },
  { stems: ["енот", "raccoon"], en: "raccoon", kind: "animal", key: "raccoon" },
  { stems: ["кот", "кош", "cat", "kitt"], en: "cat", kind: "animal", key: "cat" },
  { stems: ["собак", "пес", "пёс", "щен", "dog", "pupp"], en: "dog", kind: "animal", key: "dog" },
  { stems: ["лиса", "лис", "лисен", "fox"], en: "fox", kind: "animal", key: "fox" },
  { stems: ["медвед", "мишк", "bear"], en: "bear", kind: "animal", key: "bear" },
  { stems: ["панд", "panda"], en: "panda", kind: "animal", key: "panda" },
  { stems: ["пингвин", "penguin"], en: "penguin", kind: "animal", key: "penguin" },
  { stems: ["сова", "совен", "owl"], en: "owl", kind: "animal", key: "owl" },
  { stems: ["заяц", "зайч", "зайк", "кролик", "bunny", "rabbit"], en: "bunny", kind: "animal", key: "bunny" },
  // головные уборы
  { stems: ["олен", "рог", "reindeer", "antler"], en: "reindeer antlers headband", kind: "hat", key: "antlers" },
  { stems: ["эльф", "elf"], en: "green elf hat", kind: "hat", key: "elf" },
  { stems: ["шапк", "beanie"], en: "knitted beanie with pompom", kind: "hat", key: "beanie" },
  { stems: ["корон", "crown"], en: "holly crown", kind: "hat", key: "crown" },
  { stems: ["санта", "дед", "santa"], en: "santa hat", kind: "hat", key: "santa" },
  // цвета
  { stems: ["красн", "red"], en: "red", kind: "color", key: "#d63a3a" },
  { stems: ["оранж", "orange"], en: "orange", kind: "color", key: "#f08a24" },
  { stems: ["желт", "жёлт", "yellow"], en: "yellow", kind: "color", key: "#f2c230" },
  { stems: ["золот", "gold"], en: "gold", kind: "color", key: "#d4a72c" },
  { stems: ["зелен", "зелён", "green"], en: "green", kind: "color", key: "#2f9e5b" },
  { stems: ["голуб", "light-blue"], en: "light blue", kind: "color", key: "#5bb8e8" },
  { stems: ["син", "blue"], en: "blue", kind: "color", key: "#2f5fd6" },
  { stems: ["фиолет", "сирен", "purple", "violet"], en: "purple", kind: "color", key: "#8a4fd1" },
  { stems: ["розов", "pink"], en: "pink", kind: "color", key: "#e86aa6" },
  { stems: ["черн", "чёрн", "black"], en: "black", kind: "color", key: "#2b2b33" },
  { stems: ["серебр", "silver"], en: "silver", kind: "color", key: "#a9b3bf" },
  { stems: ["бел", "white"], en: "white", kind: "color", key: "#f4f4f4" },
  // предметы
  { stems: ["очк", "очки", "glasses"], en: "round glasses", kind: "item", key: "glasses" },
  { stems: ["шарф", "scarf"], en: "cozy scarf", kind: "item", key: "scarf" },
  { stems: ["подар", "gift", "present"], en: "gift box", kind: "item", key: "gift" },
  { stems: ["конфет", "леден", "candy"], en: "candy cane", kind: "item", key: "candy" },
  { stems: ["снеж", "снег", "snow"], en: "snowflakes", kind: "item", key: "snow" },
  { stems: ["гирлянд", "garland", "lights"], en: "string lights", kind: "item", key: "lights" },
  { stems: ["ёлк", "елк", "елоч", "ёлоч", "tree"], en: "small christmas tree", kind: "item", key: "tree" },
  { stems: ["кофе", "coffee"], en: "cup of coffee", kind: "item", key: "mug" },
  { stems: ["чай", "какао", "tea", "cocoa"], en: "mug of cocoa", kind: "item", key: "mug" },
  { stems: ["книг", "читат", "book"], en: "book", kind: "item", key: "book" },
  { stems: ["гитар", "guitar"], en: "guitar", kind: "item", key: "guitar" },
  { stems: ["игр", "геймп", "game"], en: "game controller", kind: "item", key: "game" },
  { stems: ["наушник", "музык", "headphone", "music"], en: "headphones", kind: "item", key: "headphones" },
  { stems: ["свитер", "sweater"], en: "cozy knitted sweater", kind: "item", key: "sweater" },
  { stems: ["лыж", "ski"], en: "skis", kind: "item", key: "ski" },
  { stems: ["коньк", "skate"], en: "ice skates", kind: "item", key: "skates" },
  { stems: ["фото", "камер", "camera"], en: "camera", kind: "item", key: "camera" },
  { stems: ["ноутбук", "компьют", "программ", "код", "laptop", "code"], en: "laptop", kind: "item", key: "laptop" },
  { stems: ["мандарин", "tangerine"], en: "tangerines", kind: "item", key: "tangerine" },
];

export interface AvatarKeywords {
  animal: string | null;
  hat: string | null;
  colors: { en: string; hex: string }[];
  items: { en: string; key: string }[];
  /** английские слова для промпта */
  hatEn: string | null;
}

export function extractKeywords(description: string): AvatarKeywords {
  const words = description.toLowerCase().split(/[^a-zа-яё-]+/i).filter(Boolean);
  const res: AvatarKeywords = { animal: null, hat: null, hatEn: null, colors: [], items: [] };
  for (const w of words) {
    const e = DICT.find((d) => d.stems.some((s) => w.startsWith(s)));
    if (!e) continue;
    if (e.kind === "animal" && !res.animal) res.animal = e.en;
    if (e.kind === "hat" && !res.hat) { res.hat = e.key; res.hatEn = e.en; }
    if (e.kind === "color" && res.colors.length < 3 && !res.colors.some((c) => c.en === e.en)) res.colors.push({ en: e.en, hex: e.key });
    if (e.kind === "item" && res.items.length < 4 && !res.items.some((i) => i.key === e.key)) res.items.push({ en: e.en, key: e.key });
  }
  return res;
}

/** Обезличенный промпт: только слова из белого списка + фиксированный стиль. */
export function buildAnonymizedPrompt(description: string): string {
  const k = extractKeywords(description);
  const animal = k.animal ?? "raccoon";
  const extras = [k.hatEn ?? "santa hat", ...k.items.map((i) => i.en)];
  const palette = k.colors.length ? `, ${k.colors.map((c) => c.en).join(" and ")} color accents` : "";
  return (
    `Cute festive New Year avatar portrait of a friendly cartoon ${animal} wearing ${extras.join(", ")}${palette}, ` +
    `flat vector illustration, clean bold shapes, soft snowy background, centered head and shoulders, no text, no letters`
  );
}
