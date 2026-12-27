export const CATEGORIES = [
  { name: "Google", icon: "google", color: "#8ab4f8" },
  { name: "Steam", icon: "steam", color: "#f4f4f4" },
  { name: "TikTok", icon: "tiktok", color: "#f4f4f4" },
  { name: "Instagram", icon: "instagram", color: "#f4f4f4" },
  { name: "X / Twitter", icon: "twitter", color: "#f4f4f4" },
  { name: "BingX", icon: "bingx", color: "#f4f4f4" },
  { name: "Крипта", icon: "crypto", color: "#f4f4f4" },
  { name: "API-ключи", icon: "key", color: "#f4f4f4" },
  { name: "Боты", icon: "bot", color: "#f4f4f4" },
  { name: "Другие сайты", icon: "globe", color: "#f4f4f4" }
] as const;

export type Category = typeof CATEGORIES[number]["name"];
export type CategoryIconName = typeof CATEGORIES[number]["icon"];
export const DEFAULT_CATEGORY: Category = "Другие сайты";

const normalize = (value: string) => value.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]/g, "");

export function knownCategory(value?: string): Category | undefined {
  const name = normalize(value || "");
  const exact = CATEGORIES.find(c => normalize(c.name) === name);
  if (exact) return exact.name;
  const aliases: Record<string, Category> = {
    gmail: "Google", гугл: "Google", стим: "Steam", тикток: "TikTok",
    инстаграм: "Instagram", twitter: "X / Twitter", x: "X / Twitter",
    криптовалюта: "Крипта", crypto: "Крипта", wallet: "Крипта",
    api: "API-ключи", apikey: "API-ключи", apikeys: "API-ключи",
    bot: "Боты", bots: "Боты", бот: "Боты", other: DEFAULT_CATEGORY
  };
  return Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : undefined;
}

export function categoryOf(value?: string): Category {
  return knownCategory(value) ?? DEFAULT_CATEGORY;
}

export function recordCount(count: number): string {
  const last = count % 10, lastTwo = count % 100;
  const word = lastTwo >= 11 && lastTwo <= 14 ? "записей" : last === 1 ? "запись" : last >= 2 && last <= 4 ? "записи" : "записей";
  return `${count} ${word}`;
}
