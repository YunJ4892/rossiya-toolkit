import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { initialWorkspace, readLocalWorkspace, writeLocalWorkspace, type Workspace } from "../../lib/toolkit";
import { supabase } from "../../lib/supabase";

type ContextValue = { workspace: Workspace; update: (change: (before: Workspace) => Workspace) => void; retry: () => void; saveState: "저장됨" | "저장 중" | "오프라인 저장" | "저장 실패" };
const WorkspaceContext = createContext<ContextValue | null>(null);
const SNAPSHOT_ID = "operators-shared";

export function WorkspaceProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
  const [workspace, setWorkspace] = useState(() => supabase && userId ? initialWorkspace : readLocalWorkspace());
  const [ready, setReady] = useState(!supabase || !userId);
  const [saveState, setSaveState] = useState<ContextValue["saveState"]>(supabase && userId ? "저장 중" : "오프라인 저장");
  const [retryKey, setRetryKey] = useState(0);
  const lastSynced = useRef<Workspace | null>(null);

  useEffect(() => {
    if (!supabase || !userId) { setReady(true); setSaveState("오프라인 저장"); return; }
    let alive = true;
    setReady(false); setSaveState("저장 중");
    void supabase.from("workspace_snapshots").select("payload").eq("id", SNAPSHOT_ID).maybeSingle().then(async ({ data, error }) => {
      if (!alive) return;
      if (error) { setSaveState("저장 실패"); return; }
      if (data?.payload) {
        try { const loaded = { ...initialWorkspace, ...(data.payload as Workspace), historySearches:Array.isArray((data.payload as Workspace).historySearches)?(data.payload as Workspace).historySearches:[] }; lastSynced.current = loaded; setWorkspace(loaded); }
        catch { setSaveState("저장 실패"); return; }
      } else {
        const [settings, dates, bookmarks, calculations, budgets] = await Promise.all([
          supabase!.from("game_settings").select("current_date").eq("id", "main").maybeSingle(),
          supabase!.from("date_logs").select("id, previous_date, new_date, note, changed_at").order("changed_at", { ascending: false }),
          supabase!.from("history_bookmarks").select("id, payload, created_at").is("deleted_at", null),
          supabase!.from("calculations").select("id, payload, created_at").is("deleted_at", null),
          supabase!.from("budget_versions").select("id, payload, created_at").order("created_at", { ascending: false }),
        ]);
        if ([settings, dates, bookmarks, calculations, budgets].some(result => result.error)) { setSaveState("저장 실패"); return; }
        const loaded: Workspace = {
          ...initialWorkspace,
          currentDate: settings.data?.current_date ?? initialWorkspace.currentDate,
          dateLogs: (dates.data ?? []).map((row: any) => ({ id: row.id, from: row.previous_date, to: row.new_date, note: row.note, changedAt: row.changed_at })),
          bookmarks: (bookmarks.data ?? []).map((row: any) => ({ ...row.payload, id: row.id, savedAt: row.payload.savedAt ?? row.created_at })),
          calculations: (calculations.data ?? []).map((row: any) => ({ ...row.payload, id: row.id, createdAt: row.payload.createdAt ?? row.created_at })),
          budgets: (budgets.data ?? []).map((row: any) => ({ ...row.payload, id: row.id, savedAt: row.payload.savedAt ?? row.created_at })),
          historySearches: [],
        };
        lastSynced.current = loaded; setWorkspace(loaded);
      }
      setReady(true); setSaveState("저장됨");
    });
    return () => { alive = false; };
  }, [userId, retryKey]);

  useEffect(() => { writeLocalWorkspace(workspace); }, [workspace]);
  useEffect(() => {
    if (!ready || !supabase || !userId) return;
    setSaveState("저장 중");
    const timer = window.setTimeout(() => {
      void (async () => {
        const previous = lastSynced.current;
        const snapshot = await supabase!.from("workspace_snapshots").upsert({ id: SNAPSHOT_ID, payload: workspace, updated_by: userId, updated_at: new Date().toISOString() });
        if (snapshot.error) { setSaveState("저장 실패"); return; }
        const writes: PromiseLike<{ error: { code?: string } | null }>[] = [
          supabase!.from("game_settings").upsert({ id:"main", current_date:workspace.currentDate, updated_by:userId, updated_at:new Date().toISOString() }),
        ];
        if (workspace.dateLogs.length) writes.push(supabase!.from("date_logs").upsert(workspace.dateLogs.map(row => ({ id:row.id, previous_date:row.from, new_date:row.to, note:row.note, changed_by:userId, changed_at:row.changedAt }))));
        if (workspace.bookmarks.length) writes.push(supabase!.from("history_bookmarks").upsert(workspace.bookmarks.map(row => ({ id:row.id, payload:row, created_by:userId, created_at:row.savedAt, deleted_at:null }))));
        if (workspace.calculations.length) writes.push(supabase!.from("calculations").upsert(workspace.calculations.map(row => ({ id:row.id, payload:row, created_by:userId, created_at:row.createdAt, deleted_at:null }))));
        if (workspace.budgets.length) writes.push(supabase!.from("budget_versions").upsert(workspace.budgets.map(row => ({ id:row.id, year:row.year, payload:row, created_by:userId, created_at:row.savedAt }))));
        const oldBookmarks = previous?.bookmarks.map(row=>row.id) ?? [];
        const oldCalculations = previous?.calculations.map(row=>row.id) ?? [];
        const currentBookmarks = new Set(workspace.bookmarks.map(row=>row.id));
        const currentCalculations = new Set(workspace.calculations.map(row=>row.id));
        const removedBookmarks = oldBookmarks.filter(id=>!currentBookmarks.has(id));
        const removedCalculations = oldCalculations.filter(id=>!currentCalculations.has(id));
        if (removedBookmarks.length) writes.push(supabase!.from("history_bookmarks").update({deleted_at:new Date().toISOString()}).in("id",removedBookmarks));
        if (removedCalculations.length) writes.push(supabase!.from("calculations").update({deleted_at:new Date().toISOString()}).in("id",removedCalculations));
        const response = await Promise.all(writes);
        const failed = response.some(result => result.error);
        if (failed) { setSaveState("저장 실패"); return; }
        const added = [
          ...workspace.dateLogs.filter(row=>!(previous?.dateLogs.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"date_changed",details:{from:row.from,to:row.to,note:row.note},actor_id:userId,created_at:row.changedAt})),
          ...workspace.bookmarks.filter(row=>!(previous?.bookmarks.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"history_saved",details:{title:row.title,source:row.source},actor_id:userId,created_at:row.savedAt})),
          ...workspace.calculations.filter(row=>!(previous?.calculations.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"calculation_saved",details:{title:row.title,type:row.type},actor_id:userId,created_at:row.createdAt})),
          ...workspace.budgets.filter(row=>!(previous?.budgets.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"budget_version_saved",details:{name:row.name,year:row.year},actor_id:userId,created_at:row.savedAt})),
          ...workspace.notes.filter(row=>!(previous?.notes.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"operator_note_saved",details:{title:row.title},actor_id:userId,created_at:row.createdAt})),
          ...workspace.historySearches.filter(row=>!(previous?.historySearches.some(old=>old.id===row.id))).map(row=>({id:row.id,action:"history_search",details:{term:row.term,resultCount:row.resultCount},actor_id:userId,created_at:row.searchedAt})),
        ];
        if (added.length) {
          const audit = await supabase!.from("audit_logs").upsert(added,{onConflict:"id",ignoreDuplicates:true});
          if (audit.error) { setSaveState("저장 실패"); return; }
        }
        lastSynced.current = workspace; setSaveState("저장됨");
      })();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [workspace, ready, userId]);

  const update = useCallback((change: (before: Workspace) => Workspace) => setWorkspace(before => change(before)), []);
  const retry = useCallback(() => { if (ready) setWorkspace(before => ({ ...before })); else setRetryKey(value => value + 1); }, [ready]);
  const value = useMemo(() => ({ workspace, update, retry, saveState }), [workspace, update, retry, saveState]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
export function useWorkspace() { const value = useContext(WorkspaceContext); if (!value) throw new Error("WorkspaceProvider가 필요합니다."); return value; }
