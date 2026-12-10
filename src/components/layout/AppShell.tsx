import { NavLink, Outlet } from "react-router";
import { Archive, CalendarDays, Clock3, Compass, FileText, Landmark, LogOut, Search, Shield } from "lucide-react";
import { useWorkspace } from "../../features/workspace/WorkspaceContext";

const items = [["대시보드", "/", Compass], ["역사 사건 검색", "/history", Search], ["날짜 관리", "/calendar", CalendarDays], ["경제 계산기", "/economy", Landmark], ["국가 예산", "/budget", FileText], ["자료 보관함", "/archive", Archive]] as const;
export function AppShell({ onSignOut, demo }: { onSignOut: () => void; demo: boolean }) {
  const { saveState, retry } = useWorkspace();
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><Shield size={20}/></span><span><b>ROSSIYA</b><small>TOOLKIT · 1910</small></span></div>
      <p className="nav-caption">운영 도구</p><nav aria-label="주요 메뉴">{items.map(([label, to, Icon]) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><Icon size={17}/>{label}</NavLink>)}</nav>
      <div className="sidebar-foot"><span className={`save-dot ${saveState === "저장 실패" ? "failed" : ""}`}/><div><b>{demo ? "이 브라우저에 저장" : saveState}</b><small>{demo ? "미리보기 데이터" : "운영진 공동 기록"}</small></div>{saveState === "저장 실패" && <button className="retry-button" onClick={retry}>다시 저장</button>}</div>
    </aside>
    <section className="workspace-area"><header className="topbar"><div className="crumb">운영진 전용 <span>/</span> ROSSIYA TOOLKIT</div><div className="topbar-right"><span className="save-label"><Clock3 size={14}/>{saveState}</span><button className="ghost-button user-button" onClick={onSignOut}><span className="avatar">운</span><span>{demo ? "미리보기" : "운영진"}</span><LogOut size={15}/></button></div></header><main className="page-content"><Outlet/></main><footer className="site-footer"><span>ROSSIYA TOOLKIT · Imperial Russian Empire Game Master Tools</span><span>출처를 확인하고 운영 기록을 보존하세요</span></footer></section>
  </div>;
}
