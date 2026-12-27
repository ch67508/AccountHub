import { useEffect, useMemo, useRef, useState } from "react";
import { openVault, sealVault, readStoredVault, writeStoredVault } from "./crypto";
import { IMPORT_ACCEPT, isImportFile, importAccess, importSpreadsheet } from "./importers";
import type { VaultEntry } from "./types";

import { CATEGORIES, categoryOf, recordCount } from "./categories";
import CategoryIcon from "./CategoryIcon";

const emptyEntry = (category = "Другие сайты"): VaultEntry => ({
  id: crypto.randomUUID(), title: "Новый аккаунт", email: "", login: "", password: "",
  website: "", phone: "", recoveryEmail: "", category, updatedAt: Date.now()
});

function Icon({ name }: { name: "logo"|"search"|"plus"|"lock"|"trash"|"copy"|"upload"|"image"|"back" }) {
  const paths: Record<string, React.ReactNode> = {
    logo: <><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6"/><path d="M10 10v7m4-7v7"/></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
    back: <><path d="m15 18-6-6 6-6"/><path d="M9 12h12"/></>
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

export default function App() {
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [hasVault, setHasVault] = useState(false);
  const [checkingVault, setCheckingVault] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<VaultEntry>(() => emptyEntry());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [dragCategory, setDragCategory] = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState("");
  const dragDepth = useRef(0);
  const importing = useRef(false);
  const noticeTimer = useRef<number | undefined>(undefined);
  const importRef = useRef<HTMLInputElement>(null);
  const screenshotRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const active = entries.find(e => e.id === selected) ?? null;
  const filtered = useMemo(() => entries.filter(e =>
    (!selectedCategory || categoryOf(e.category) === selectedCategory) &&
    `${e.title} ${e.email} ${e.login} ${e.website} ${categoryOf(e.category)}`.toLowerCase().includes(query.trim().toLowerCase())
  ), [entries, query, selectedCategory]);

  useEffect(() => {
    void readStoredVault().then(value => setHasVault(Boolean(value))).catch(() => setError("Не удалось прочитать локальное хранилище.")).finally(() => setCheckingVault(false));
  }, []);

  async function persist(next: VaultEntry[]) {
    if (!password) throw new Error("Хранилище заблокировано.");
    await writeStoredVault(await sealVault(password, next));
    setEntries(next);
  }

  async function unlock() {
    setError("");
    if (password.length < 4) { setError("Введите мастер-пароль (не менее 4 символов)."); return; }
    setBusy(true);
    try {
      const stored = await readStoredVault();
      if (stored) {
        const value = await openVault(password, stored);
        if (!Array.isArray(value)) throw new Error("Неверный формат хранилища.");
        setEntries((value as VaultEntry[]).map(entry => ({ ...entry, category: categoryOf(entry.category) })));
      } else {
        await writeStoredVault(await sealVault(password, []));
        setHasVault(true);
      }
      setUnlocked(true);
    } catch { setError("Не удалось открыть хранилище. Проверь мастер-пароль."); }
    finally { setBusy(false); }
  }

  function lockVault() {
    setUnlocked(false); setPassword(""); setSelected(null); setSelectedCategory(null);
    setEntries([]); setEditing(false); setDraft(emptyEntry()); setQuery(""); setError(""); setNotice("");
    setDraggingFiles(false); setDragCategory(null); dragDepth.current = 0;
  }

  useEffect(() => {
    if (!unlocked) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || busy) return;
    let timer: number;
    const lock = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { lockVault(); }, 10 * 60 * 1000); };
    ["pointerdown", "keydown", "mousemove"].forEach(event => window.addEventListener(event, lock));
    lock();
    return () => { ["pointerdown", "keydown", "mousemove"].forEach(event => window.removeEventListener(event, lock)); window.clearTimeout(timer); };
  }, [unlocked, busy]);

  function beginAdd() { const e = emptyEntry(selectedCategory || "Другие сайты"); setDraft(e); setSelected(e.id); setEditing(true); setError(""); }
  function beginEdit() { if (active) { setDraft({ ...active }); setEditing(true); } }
  async function saveDraft() {
    const next = entries.some(e => e.id === draft.id) ? entries.map(e => e.id === draft.id ? { ...draft, updatedAt: Date.now() } : e) : [...entries, { ...draft, updatedAt: Date.now() }];
    setBusy(true); setError("");
    try {
      await persist(next);
      setSelectedCategory(categoryOf(draft.category)); setSelected(draft.id); setEditing(false); setQuery("");
    } catch { setError("Не удалось сохранить запись. Проверь доступное место в браузере."); }
    finally { setBusy(false); }
  }
  async function removeEntry() {
    if (!active || !confirm("Удалить эту запись?")) return;
    setBusy(true); setError("");
    try { await persist(entries.filter(e => e.id !== active.id)); setSelected(null); }
    catch { setError("Не удалось удалить запись."); }
    finally { setBusy(false); }
  }
  async function copy(value: string) {
    if (!value) return;
    try { await navigator.clipboard.writeText(value); } catch { setError("Не удалось скопировать значение."); return; }
    setNotice("Скопировано"); window.setTimeout(() => setNotice(""), 1600);
  }
  async function handleImport(files: File[], destination?: string) {
    if (!files.length) return;
    if (!unlocked) { setError("Сначала открой хранилище мастер-паролем."); return; }
    if (busy || importing.current) { setError("Дождись завершения текущей операции."); return; }
    importing.current = true;
    setBusy(true); setError(""); setNotice("");
    window.clearTimeout(noticeTimer.current);
    const imported: VaultEntry[] = [];
    const failed: string[] = [];
    const fallbackCategory = destination || (editing ? draft.category : active?.category || selectedCategory) || undefined;
    try {
      for (const [index, file] of files.entries()) {
        setImportProgress(`Импорт ${index + 1} из ${files.length}…`);
        if (!isImportFile(file)) { failed.push(`${file.name}: неподдерживаемый формат.`); continue; }
        try {
          const ext = file.name.toLowerCase().split(".").pop();
          const rows = ext === "mdb" || ext === "accdb"
            ? await importAccess(file, fallbackCategory)
            : await importSpreadsheet(file, fallbackCategory);
          if (!rows.length) {
            failed.push(`${file.name}: нет данных с распознанными заголовками (почта, логин, пароль и т. д.).`);
            continue;
          }
          imported.push(...rows);
        } catch {
          failed.push(`${file.name}: не удалось прочитать файл. Проверь формат, целостность и защиту паролем.`);
        }
      }
      if (imported.length) {
        setImportProgress("Сохраняем записи…");
        await persist([...entries, ...imported]);
        setNotice(`Импортировано записей: ${imported.length}`);
        noticeTimer.current = window.setTimeout(() => setNotice(""), 6000);
      }
      if (failed.length) setError(failed.join("\n"));
    } catch { setError("Не удалось сохранить импортированные записи. Исходные данные не изменены."); }
    finally {
      importing.current = false; setBusy(false); setImportProgress("");
      if (importRef.current) importRef.current.value = "";
    }
  }

  // Глобальные события перетаскивания, включая шапку, карточки и пустое место.
  // Обычное перетаскивание выделенного текста не перехватываем.
  useEffect(() => {
    const isFileDrag = (event: DragEvent) => Array.from(event.dataTransfer?.types || []).includes("Files");
    const findCategory = (event: DragEvent) => event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-import-category]")?.dataset.importCategory || null
      : null;
    const clearDrag = () => {
      dragDepth.current = 0; setDraggingFiles(false); setDragCategory(null);
    };
    const enter = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      dragDepth.current++;
      if (unlocked && !busy) { setDraggingFiles(true); setDragCategory(findCategory(event)); }
    };
    const over = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = unlocked && !busy ? "copy" : "none";
      if (unlocked && !busy) { setDraggingFiles(true); setDragCategory(findCategory(event)); }
    };
    const leave = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0 || (event.relatedTarget === null && (event.clientX <= 0 || event.clientY <= 0 || event.clientX >= window.innerWidth || event.clientY >= window.innerHeight))) clearDrag();
    };
    const drop = (event: DragEvent) => {
      if (!isFileDrag(event) && !event.dataTransfer?.files.length) return;
      event.preventDefault();
      const destination = findCategory(event) || undefined;
      const files = Array.from(event.dataTransfer?.files || []);
      clearDrag();
      void handleImport(files, destination);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("dragenter", enter); window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop);
      window.removeEventListener("blur", clearDrag);
    };
  });

  function updateDraft<K extends keyof VaultEntry>(key: K, value: VaultEntry[K]) { setDraft(d => ({ ...d, [key]: value })); }
  async function attachScreenshot(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Выбери файл изображения."); return; }
    if (file.size > 8 * 1024 * 1024) { setError("Размер скриншота не должен превышать 8 МБ."); return; }
    const reader = new FileReader();
    reader.onload = () => updateDraft("screenshot", String(reader.result));
    reader.readAsDataURL(file);
  }

  if (checkingVault) return <main className="unlock-screen"><div className="unlock-card"><div className="brand-mark large"><Icon name="logo"/></div><h1>AccountHub</h1><p>Загрузка хранилища…</p></div></main>;

  if (!unlocked) return <main className="unlock-screen"><div className="unlock-card"><div className="brand-mark large"><Icon name="logo"/></div><h1>AccountHub</h1><p>{hasVault ? "Введите мастер-пароль, чтобы открыть хранилище" : "Создай мастер-пароль для своего хранилища"}</p><form onSubmit={e => { e.preventDefault(); void unlock(); }}><input autoFocus type="password" placeholder="Мастер-пароль" value={password} onChange={e => setPassword(e.target.value)}/><button className="primary full" disabled={busy}>{busy ? "Открываем..." : "Продолжить"}</button></form>{error && <div className="error">{error}</div>}</div></main>;

  return <div className={`app-shell${draggingFiles ? " file-drag-active" : ""}`}>
    {draggingFiles && <div className="file-drop-outline" aria-hidden="true"><div className="file-drop-hint"><Icon name="upload"/><div><strong>Отпусти файлы для импорта</strong><small>{dragCategory ? `Раздел: ${dragCategory}` : "Excel и Access — данные разнесутся по полям автоматически"}</small></div></div></div>}
    <header className="topbar">
      <button className="brand brand-button" disabled={busy || editing} onClick={() => { setSelected(null); setSelectedCategory(null); setQuery(""); }}><div className="brand-mark"><Icon name="logo"/></div><span>AccountHub</span></button>
      <div className="searchbox"><Icon name="search"/><input ref={searchRef} disabled={busy || editing} placeholder="Найти аккаунт, почту, сайт, проект..." value={query} onChange={e => { setQuery(e.target.value); setSelected(null); setSelectedCategory(null); }}/><kbd>Ctrl K</kbd></div>
      <div className="top-actions"><span className="saved">{importProgress || (busy ? "Обработка…" : notice || "Сохранено")}</span><button className="icon-button" title="Импорт Excel / Access" disabled={busy} onClick={() => importRef.current?.click()}><Icon name="upload"/></button><button className="primary" disabled={busy || editing} onClick={beginAdd}><Icon name="plus"/>Добавить</button><button className="icon-button" title="Заблокировать" disabled={busy} onClick={lockVault}><Icon name="lock"/></button><input ref={importRef} hidden type="file" multiple accept={IMPORT_ACCEPT} onChange={e => void handleImport(Array.from(e.target.files || []))}/></div>
    </header>
    <div className="workspace">
      <main className="content">
        {error && <div className="error banner import-error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
        {importProgress && <div className="import-status" role="status">{importProgress}</div>}
        {!importProgress && notice.startsWith("Импортировано") && <div className="import-status import-success" role="status">{notice}</div>}
        {!active && !editing && !selectedCategory && !query.trim() && <section className="sections-home">
          <div className="sections-heading"><h1>Разделы</h1><p>{entries.length ? "Выбери раздел, чтобы открыть записи." : "Пока пусто. Открой раздел и добавь первую запись через «Добавить»."}</p></div>
          <div className="category-grid">{CATEGORIES.map(category => {
            const count = entries.filter(e => categoryOf(e.category) === category.name).length;
            return <button className={`category-card${draggingFiles && dragCategory === category.name ? " drop-category-target" : ""}`} data-import-category={category.name} key={category.name} onClick={() => { setSelectedCategory(category.name); setQuery(""); }}>
              <span className="category-icon" style={{ color: category.color }}><CategoryIcon name={category.icon}/></span>
              <strong>{category.name}</strong><small>{category.name === "API-ключи" && !count ? "Каталог сервисов и ключей" : recordCount(count)}</small>
            </button>;
          })}</div>
        </section>}
        {!active && !editing && (selectedCategory || query.trim()) && <section className="category-contents">
          <div className="sections-heading category-title-row"><div><button className="back-link" onClick={() => { setSelectedCategory(null); setQuery(""); }}><Icon name="back"/> Разделы</button><h1>{selectedCategory || "Результаты поиска"}</h1><p>{recordCount(filtered.length)}</p></div></div>
          {filtered.length ? <div className="home-list">{filtered.map(e => <button className="home-entry" key={e.id} onClick={() => { setSelected(e.id); }}><span>{e.title}</span><small>{e.email || e.login || e.website || categoryOf(e.category)}</small></button>)}</div> : <div className="category-empty"><p>{query.trim() ? "Ничего не найдено. Измени поисковый запрос." : "Пока пусто. Добавь первую запись через «Добавить»."}</p></div>}
        </section>}
        {editing && <section className="detail">
          <div className="detail-heading"><div className="detail-title-wrap"><button className="back-link" disabled={busy} onClick={() => { setEditing(false); setSelected(null); }}><Icon name="back"/> {draft.category || selectedCategory || "Разделы"}</button><input className="title-input" value={draft.title} onChange={e => updateDraft("title", e.target.value)} aria-label="Название аккаунта"/></div><div className="heading-actions"><button className="secondary" disabled={busy} onClick={() => setEditing(false)}>Отмена</button><button className="primary" disabled={busy} onClick={() => void saveDraft()}>Сохранить</button></div></div>
          <label className="category-select-row"><span>Раздел</span><select value={draft.category || "Другие сайты"} onChange={e => updateDraft("category", e.target.value)}>{CATEGORIES.map(c => <option key={c.name}>{c.name}</option>)}</select></label>
          <div className="fields">
            {([
              ["email","Почта","name@example.com"],["login","Логин","Если отличается от почты"],["password","Пароль","Пароль"],["website","Сайт","https://..."],["phone","Телефон","+..."],["recoveryEmail","Резервная почта","name@example.com"]
            ] as const).map(([key,label,placeholder]) => <label className="field-row" key={key}><span>{key === "password" && draft.category === "API-ключи" ? "API-ключ" : label}</span><input type="text" placeholder={key === "password" && draft.category === "API-ключи" ? "API-ключ" : placeholder} value={draft[key]} onChange={e => updateDraft(key, e.target.value)}/></label>)}
          </div>
          <div className="screenshot-panel"><div className="panel-title">Скриншот</div>{draft.screenshot ? <div className="screenshot-preview"><img src={draft.screenshot} alt="Прикреплённый скриншот"/><button className="secondary" onClick={() => updateDraft("screenshot", undefined)}>Убрать скриншот</button></div> : <button className="screenshot-drop" onClick={() => screenshotRef.current?.click()}><Icon name="image"/><span>Добавить скриншот</span><small>PNG, JPG или WEBP · до 8 МБ</small></button>}<input ref={screenshotRef} hidden type="file" accept="image/*" onChange={e => void attachScreenshot(e.target.files?.[0])}/></div>
        </section>}
        {active && !editing && <section className="detail">
          <div className="detail-heading"><div className="detail-title-wrap"><button className="back-link" onClick={() => { setSelected(null); setSelectedCategory(categoryOf(active.category)); setQuery(""); }}><Icon name="back"/> {categoryOf(active.category)}</button><h1>{active.title}</h1></div><div className="heading-actions"><button className="danger-button" disabled={busy} onClick={() => void removeEntry()}><Icon name="trash"/>Удалить</button><button className="secondary" disabled={busy} onClick={beginEdit}>Изменить</button></div></div>
          <div className="category-read-row"><span>Раздел</span><strong>{active.category || "Другие сайты"}</strong></div>
          <div className="fields">
            {([
              ["email","Почта"],["login","Логин"],["password","Пароль"],["website","Сайт"],["phone","Телефон"],["recoveryEmail","Резервная почта"]
            ] as const).map(([key,label]) => <div className="field-row" key={key}><span>{key === "password" && active.category === "API-ключи" ? "API-ключ" : label}</span><div className="field-value">{active[key] || <span className="placeholder">—</span>}{active[key] && <button className="copy-button" title="Копировать" onClick={() => void copy(active[key])}><Icon name="copy"/></button>}</div></div>)}
          </div>
          {active.screenshot && <div className="screenshot-panel"><div className="panel-title">Скриншот</div><a href={active.screenshot} target="_blank" rel="noreferrer"><img className="saved-screenshot" src={active.screenshot} alt="Скриншот аккаунта"/></a></div>}
        </section>}
      </main>
    </div>
  </div>;
}