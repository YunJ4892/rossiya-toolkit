export type DateLog = { id: string; from: string; to: string; changedAt: string; note: string };
export type Calculation = { id: string; type: string; title: string; inputs: Record<string, string>; result: Record<string, string | number>; formula: string; createdAt: string };
export type BudgetLine = { id: string; category: string; label: string; amount: number };
export type BudgetVersion = { id: string; year: number; name: string; revenue: BudgetLine[]; expenses: BudgetLine[]; savedAt: string };
export type BudgetDraft = { year: number; name: string; revenue: BudgetLine[]; expenses: BudgetLine[] };
export type HistoryItem = { id: string; title: string; year: string; category: string; region: string; summary: string; source: string; savedAt: string };
export type OperatorNote = { id: string; title: string; body: string; createdAt: string };
export type HistorySearch = { id: string; term: string; resultCount: number; searchedAt: string };
export type Workspace = { currentDate: string; dateLogs: DateLog[]; calculations: Calculation[]; budgets: BudgetVersion[]; bookmarks: HistoryItem[]; notes: OperatorNote[]; historySearches: HistorySearch[]; budgetDraft?: BudgetDraft };

const KEY = "rossiya-toolkit-workspace-v1";
export const initialWorkspace: Workspace = { currentDate: "1910-01-01", dateLogs: [], calculations: [], budgets: [], bookmarks: [], notes: [], historySearches: [] };
export function readLocalWorkspace(): Workspace {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialWorkspace;
    const parsed = JSON.parse(raw) as Partial<Workspace>;
    return { ...initialWorkspace, ...parsed, currentDate: parsed.currentDate || initialWorkspace.currentDate, historySearches: Array.isArray(parsed.historySearches) ? parsed.historySearches : [] };
  } catch { return initialWorkspace; }
}
export function writeLocalWorkspace(value: Workspace) { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* private browsing may disable storage */ } }
export function uid() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
export function isoDate(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`; }
export function parseDate(value: string) { const [y, m, d] = value.split("-").map(Number); return new Date(y, m - 1, d); }
export function moveDate(value: string, unit: "day" | "week" | "month" | "quarter" | "year", amount: number) {
  const start = parseDate(value);
  if (unit === "day" || unit === "week") { start.setDate(start.getDate() + amount * (unit === "week" ? 7 : 1)); return isoDate(start); }
  const months = amount * (unit === "quarter" ? 3 : unit === "year" ? 12 : 1);
  const day = start.getDate();
  const target = new Date(start.getFullYear(), start.getMonth() + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return isoDate(target);
}
export function koreanDate(value: string, weekday = false) {
  const d = parseDate(value);
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", ...(weekday ? { weekday: "long" as const } : {}) }).format(d);
}
export function money(value: number, currency = "₽") { return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0)} ${currency}`; }
export function persistWorkspace(workspace: Workspace) { writeLocalWorkspace(workspace); }
