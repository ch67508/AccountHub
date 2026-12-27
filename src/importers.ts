import type { VaultEntry } from "./types";
import { knownCategory, DEFAULT_CATEGORY } from "./categories";

type Row = Record<string, unknown>;
const normalize = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]/g, "");

const aliases: Record<keyof Pick<VaultEntry, "email"|"login"|"password"|"website"|"phone"|"recoveryEmail"|"title"|"category">, string[]> = {
  email: ["email","почта","почтаосновная","e-mail","mail","электроннаяпочта"],
  login: ["login","логин","username","user","имяпользователя","аккаунт"],
  password: ["password","пароль","pass","pwd","секрет","apikey","апиключ","ключ","token","токен"],
  website: ["website","site","url","сайт","ссылка","адрессайта"],
  phone: ["phone","телефон","номер","mobile","тел"],
  recoveryEmail: ["recoveryemail","резервнаяпочта","доппочта","запаснаяпочта","восстановление"],
  title: ["title","name","название","сервис","платформа","аккаунтназвание"],
  category: ["category","категория","раздел","группа","тип"]
};

function getValue(row: Row, field: keyof typeof aliases): string {
  const keys = Object.keys(row);
  const key = keys.find(k => aliases[field].some(alias => normalize(alias) === normalize(k)));
  const value = key ? row[key] : "";
  return value == null ? "" : String(value).trim();
}

function rowsToEntries(rows: Row[], source: string): VaultEntry[] {
  return rows.map((row, i) => {
    const email = getValue(row, "email");
    const login = getValue(row, "login");
    const password = getValue(row, "password");
    const website = getValue(row, "website");
    const title = getValue(row, "title") || website || email || login || `${source} ${i + 1}`;
    return {
      id: crypto.randomUUID(), title, email, login, password, website,
      phone: getValue(row, "phone"), recoveryEmail: getValue(row, "recoveryEmail"),
      category: knownCategory(getValue(row, "category")) ?? knownCategory(source) ?? (/(api|ключ)/i.test(source) ? "API-ключи" : /(crypto|крипт|coin|wallet)/i.test(source) ? "Крипта" : DEFAULT_CATEGORY),
      updatedAt: Date.now()
    };
  }).filter(e => e.title || e.email || e.login || e.password);
}

export async function importSpreadsheet(file: File): Promise<VaultEntry[]> {
  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array", cellDates: true });
  const result: VaultEntry[] = [];
  workbook.SheetNames.forEach(name => {
    const rows = XLSX.utils.sheet_to_json<Row>(workbook.Sheets[name], { defval: "" });
    result.push(...rowsToEntries(rows, name));
  });
  return result;
}

export async function importAccess(file: File): Promise<VaultEntry[]> {
  const [{ default: MDBReader }, { Buffer }] = await Promise.all([import("mdb-reader"), import("buffer")]);
  const data = new Uint8Array(await file.arrayBuffer());
  const reader = new MDBReader(Buffer.from(data));
  const result: VaultEntry[] = [];
  reader.getTableNames().forEach(name => {
    const table = reader.getTable(name);
    result.push(...rowsToEntries(table.getData() as Row[], name));
  });
  return result;
}