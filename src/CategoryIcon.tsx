import type { CategoryIconName } from "./categories";

export default function CategoryIcon({ name }: { name: CategoryIconName }) {
  if (name === "google") return <span className="category-letter">G</span>;
  if (name === "bingx") return <span className="category-letter">B</span>;
  const icons: Record<Exclude<CategoryIconName, "google" | "bingx">, React.ReactNode> = {
    steam: <><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><g stroke="#48464a"><circle cx="15.7" cy="8.2" r="3.1"/><circle cx="8.1" cy="15.1" r="2.4"/><path d="m10 13.5 3.5-3.1M6.5 13.4 2.8 12M9.6 16.9l-4.9-2.1"/></g></>,
    tiktok: <path fill="currentColor" stroke="none" d="M14 2h3c.4 3 2 4.7 5 5v3.2a9.5 9.5 0 0 1-5-1.6v8.2a6 6 0 1 1-6-6v3.2a2.8 2.8 0 1 0 2.8 2.8z"/>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".7" fill="currentColor"/></>,
    twitter: <><path d="M4 3h4.5L20 21h-4.5L4 3z" strokeWidth="1.5"/><path d="M20 3 4 21" strokeWidth="1.7"/></>,
    crypto: <><path d="m10 8 2-2a5 5 0 0 1 7 7l-2 2M14 16l-2 2a5 5 0 0 1-7-7l2-2"/><path d="m8 16 8-8"/></>,
    key: <><circle cx="15.5" cy="8.5" r="5.5"/><path d="m11.5 12.5-8 8v-4h3v-3h3l2-2"/><circle cx="16.5" cy="7.5" r="1" fill="currentColor"/></>,
    bot: <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M2 12v4m20-4v4M9 16h6"/><circle cx="8.5" cy="12" r=".6" fill="currentColor"/><circle cx="15.5" cy="12" r=".6" fill="currentColor"/></>,
    globe: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{icons[name]}</svg>;
}
