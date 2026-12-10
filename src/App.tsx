import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { AppShell } from "./components/layout/AppShell";
import { WorkspaceProvider } from "./features/workspace/WorkspaceContext";
import { Login } from "./pages/Login";
import { supabase } from "./lib/supabase";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(!supabase);
  const [admin, setAdmin] = useState(false);
  const [demo, setDemo] = useState(false);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecked(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setChecked(true); setAdmin(false); setDenied(false); });
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session || !supabase) return;
    let current = true;
    void supabase.from("profiles").select("role, active").eq("user_id", session.user.id).maybeSingle().then(({ data, error }) => {
      if (!current) return;
      if (error) { setDenied(true); return; }
      if (data?.role === "admin" && data.active) setAdmin(true); else setDenied(true);
    });
    return () => { current = false; };
  }, [session]);
  function signOut() { if (demo) setDemo(false); else void supabase?.auth.signOut(); }
  if (!checked) return <div className="loading-screen">운영진 접근 권한을 확인하고 있어요…</div>;
  if (supabase && session && !admin && !denied) return <div className="loading-screen">운영진 권한을 확인하고 있어요…</div>;
  if (denied) return <main className="login-screen"><section className="login-card"><span className="login-emblem"><span className="denied-mark">!</span></span><h1>접근 권한이 없어요</h1><p className="login-copy">이 계정은 ROSSIYA TOOLKIT 운영진으로 승인되지 않았습니다. 프로젝트 관리자가 계정 권한을 확인해야 합니다.</p><button className="secondary-button full-button" onClick={signOut}>로그아웃</button></section></main>;
  if (!supabase && !demo && !import.meta.env.DEV) return <main className="login-screen"><section className="login-card"><span className="login-emblem"><span className="denied-mark">!</span></span><h1>서비스 설정이 필요해요</h1><p className="login-copy">운영진 로그인 연결이 아직 설정되지 않았습니다. 프로젝트 관리자에게 배포 설정을 요청해 주세요.</p></section></main>;
  if (!session && !demo) return <Login onDemo={() => setDemo(true)} />;
  return <WorkspaceProvider key={session?.user.id ?? "demo"} userId={session?.user.id ?? null}><AppShell onSignOut={signOut} demo={demo}/></WorkspaceProvider>;
}
