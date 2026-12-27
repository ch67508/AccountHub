import type { VaultEntry } from "./types";
import { knownCategory, DEFAULT_CATEGORY } from "./categories";

type Row = Record<string, unknown>;
const normalize = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]/g, "");

const aliases = {
  email: ["email","почта","почтаосновная","основнаяпочта","e-mail","mail","электроннаяпочта","адреспочты","emailaddress"],
  login: ["login","логин","username","user","имяпользователя","аккаунт","ник","nickname"],
  password: ["password","пароль","pass","pwd","секрет","apikey","апиключ","ключ","token","токен"],
  website: ["website","site","url","сайт","ссылка","адрессайта","ссылканасайт"],
  phone: ["phone","телефон","номер","mobile","тел","phonenumber","номертелефона"],
  recoveryEmail: ["recoveryemail","резервнаяпочта","доппочта","дополнительнаяпочта","запаснаяпочта","восстановление","почтадлявосстановления","backupemail"],
  title: ["title","name","название","сервис","платформа","аккаунтназвание","названиеаккаунта","названиесайта","имяаккаунта","проект"],
  category: ["category","категория","раздел","группа","тип"]
};

type Field = keyof typeof aliases;
const normalizedAliases = new Map<string, Field>();
for (const [field, names] of Object.entries(aliases)) {
  for (const name of names) normalizedAliases.set(normalize(name), field as Field);
}
const fieldFor = (header: unknown) => normalizedAliases.get(normalize(String(header ?? "")));

function getValue(row: Row, field: Field): string {
  const keys = Object.keys(row).filter(k => fieldFor(k) === field);
  for (const key of keys) {
    const value = row[key];
    if (value == null || String(value).trim() === "") continue;
    // Пароли и ключи могут содержать значимые пробелы.
    return field === "password" ? String(value) : String(value).trim();
  }
  return "";
}

function sourceCategory(source: string) {
  return knownCategory(source) ?? (/(api|ключ)/i.test(source) ? "API-ключи" : /(crypto|крипт|coin|wallet)/i.test(source) ? "Крипта" : undefined);
}

function rowsToEntries(rows: Row[], source: string, fileName: string, fallbackCategory?: string): VaultEntry[] {
  const result: VaultEntry[] = [];
  rows.forEach((row, i) => {
    const email = getValue(row, "email");
    const login = getValue(row, "login");
    const password = getValue(row, "password");
    const website = getValue(row, "website");
    const phone = getValue(row, "phone");
    const recoveryEmail = getValue(row, "recoveryEmail");
    const explicitTitle = getValue(row, "title");
    // Не создаём пустые записи из строк без распознанных данных.
    if (![email, login, password, website, phone, recoveryEmail, explicitTitle].some(Boolean)) return;
    result.push({
      id: crypto.randomUUID(),
      title: explicitTitle || website || email || login || `${source} ${i + 1}`,
      email, login, password, website, phone, recoveryEmail,
      category: knownCategory(getValue(row, "category")) ?? sourceCategory(source) ??
        knownCategory(fallbackCategory) ?? sourceCategory(fileName.replace(/\.[^.]+$/, "")) ?? DEFAULT_CATEGORY,
      updatedAt: Date.now()
    });
  });
  return result;
}

export const IMPORT_ACCEPT = ".xlsx,.xls,.xlsm,.xlsb,.csv,.ods,.mdb,.accdb";

export function isImportFile(file: File): boolean {
  const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];
  return Boolean(extension && IMPORT_ACCEPT.split(",").includes(extension));
}

export async function importSpreadsheet(file: File, fallbackCategory?: string): Promise<VaultEntry[]> {
  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  let workbook;
  if (/\.csv$/i.test(file.name)) {
    const bytes = new Uint8Array(data);
    let csv: string;
    if (bytes[0] === 255 && bytes[1] === 254) csv = new TextDecoder("utf-16le").decode(bytes);
    else if (bytes[0] === 254 && bytes[1] === 255) csv = new TextDecoder("utf-16be").decode(bytes);
    else {
      try { csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
      catch { csv = new TextDecoder("windows-1251").decode(bytes); }
    }
    workbook = XLSX.read(csv, { type: "string", raw: true });
  } else workbook = XLSX.read(data, { type: "array", raw: true });
  const result: VaultEntry[] = [];
  workbook.SheetNames.forEach(name => {
    // Распознаём заголовок даже после нескольких строк с названием таблицы.
    // raw:false сохраняет отображаемые номера телефонов и ведущие нули.
    const grid = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], {
      header: 1, defval: "", raw: false, blankrows: false
    });
    let bestIndex = -1, bestScore = 0;
    for (let index = 0; index < Math.min(grid.length, 20); index++) {
      const fields = new Set(grid[index].map(fieldFor).filter(Boolean));
      fields.delete("category");
      const score = fields.size;
      if (score > bestScore) { bestIndex = index; bestScore = score; }
    }
    if (bestIndex < 0) return;
    const headers = grid[bestIndex].map(value => String(value ?? ""));
    const rows = grid.slice(bestIndex + 1).map(values => Object.fromEntries(
      headers.map((header, i) => [header, values[i] ?? ""])
    ));
    result.push(...rowsToEntries(rows, name, file.name, fallbackCategory));
  });
  return result;
}

export async function importAccess(file: File, fallbackCategory?: string): Promise<VaultEntry[]> {
  const [{ default: MDBReader }, { Buffer }] = await Promise.all([import("mdb-reader"), import("buffer")]);
  const data = new Uint8Array(await file.arrayBuffer());
  const reader = new MDBReader(Buffer.from(data));
  const result: VaultEntry[] = [];
  reader.getTableNames().forEach(name => {
    const table = reader.getTable(name);
    result.push(...rowsToEntries(table.getData() as Row[], name, file.name, fallbackCategory));
  });
  return result;
}
