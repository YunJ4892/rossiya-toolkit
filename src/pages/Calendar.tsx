import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, RotateCcw } from "lucide-react";
import { isoDate, koreanDate, moveDate, parseDate, uid } from "../lib/toolkit";
import { useWorkspace } from "../features/workspace/WorkspaceContext";

const steps = [{ label: "−1일", unit: "day", amount: -1 }, { label: "−1주", unit: "week", amount: -1 }, { label: "−1개월", unit: "month", amount: -1 }, { label: "−3개월", unit: "quarter", amount: -1 }, { label: "−1년", unit: "year", amount: -1 }, { label: "+1일", unit: "day", amount: 1 }, { label: "+1주", unit: "week", amount: 1 }, { label: "+1개월", unit: "month", amount: 1 }, { label: "+3개월", unit: "quarter", amount: 1 }, { label: "+1년", unit: "year", amount: 1 }] as const;
export default function CalendarPage() {
  const { workspace, update } = useWorkspace();
  const [target, setTarget] = useState(workspace.currentDate);
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const [shiftError, setShiftError] = useState("");
  const [month, setMonth] = useState(() => parseDate(workspace.currentDate));
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calendarCells = useMemo(() => [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)], [firstWeekday, daysInMonth]);
  function commit(next: string) {
    if (next === workspace.currentDate) return;
    const changeAt = new Date().toISOString();
    const confirmText = `게임 날짜를 변경할까요?\n\n변경 전: ${koreanDate(workspace.currentDate)}\n변경 후: ${koreanDate(next)}\n변경 시각: ${new Date(changeAt).toLocaleString("ko-KR")}`;
    if (!window.confirm(confirmText)) return;
    update(before => ({ ...before, currentDate: next, dateLogs: [{ id: uid(), from: before.currentDate, to: next, changedAt: changeAt, note: note.trim() }, ...before.dateLogs] }));
    setTarget(next); setMonth(parseDate(next)); setNote(""); setShiftError("");
  }
  function restorePrevious() { const previous = workspace.dateLogs.find(log => log.to === workspace.currentDate); if (previous) commit(previous.from); }
  return <>
    <div className="page-heading"><div><p className="eyebrow"><span/>수동 날짜 관리</p><h1>게임 날짜</h1><p className="subheading">날짜는 운영진이 직접 변경할 때만 진행됩니다.</p></div><span className="date-chip"><Clock3 size={15}/>자동 진행 꺼짐</span></div>
    <section className="calendar-layout"><div className="section-panel current-date-panel"><p className="metric-label"><CalendarDays size={15}/>현재 게임 날짜</p><strong className="current-date-value">{koreanDate(workspace.currentDate)}</strong><p className="current-date-note">기본 시작일은 1910년 1월 1일입니다.</p><div className="step-grid">{steps.map(step => <button className="step-button" key={step.label} onClick={() => commit(moveDate(workspace.currentDate, step.unit, step.amount))}>{step.label}</button>)}</div><div className="custom-shift"><label htmlFor="days-shift">원하는 일수만큼 이동</label><div className="inline-control"><input id="days-shift" type="number" step="1" value={days} min={-36500} max={36500} onChange={e => setDays(e.target.value)} /><span>일</span><button className="primary-button" onClick={() => { const amount = Number(days); if (Number.isInteger(amount) && amount !== 0) commit(moveDate(workspace.currentDate, "day", amount)); else setShiftError("0이 아닌 정수를 입력해 주세요."); }}>날짜 이동</button></div>{shiftError&&<p className="form-error-text" role="alert">{shiftError}</p>}</div><div className="custom-shift"><label htmlFor="target-date">날짜 직접 지정</label><div className="inline-control"><input id="target-date" type="date" value={target} onChange={e => setTarget(e.target.value)} /><button className="primary-button" onClick={() => commit(target)}>이 날짜로 변경</button></div></div><label className="field-label" htmlFor="date-note">변경 사유 <span>선택 사항</span></label><input id="date-note" className="text-input" value={note} onChange={e => setNote(e.target.value)} placeholder="예: 정기 진행일 조정" /></div>
      <div className="section-panel mini-calendar"><div className="panel-heading"><div><h2>{month.getFullYear()}년 {month.getMonth()+1}월</h2><p>게임 날짜 기준 달력</p></div><div className="calendar-nav"><button aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()-1, 1))}><ChevronLeft size={17}/></button><button aria-label="다음 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()+1, 1))}><ChevronRight size={17}/></button></div></div><div className="calendar-grid">{"일월화수목금토".split("").map((day, i) => <span className={i === 0 ? "sunday" : ""} key={day}>{day}</span>)}{calendarCells.map((day, i) => day ? <button key={`${i}-${day}`} className={isoDate(new Date(month.getFullYear(), month.getMonth(), day)) === workspace.currentDate ? "selected" : ""} onClick={() => { const value = isoDate(new Date(month.getFullYear(), month.getMonth(), day)); setTarget(value); }}>{day}</button> : <i key={`blank-${i}`} />)}</div><button className="calendar-apply" onClick={() => commit(target)}>선택한 날짜로 변경</button><p className="calendar-hint">달력 날짜를 눌러 선택한 뒤 변경을 확정하세요.</p></div></section>
    <section className="section-panel recent-panel"><div className="panel-heading"><div><h2>날짜 변경 기록</h2><p>변경 시각과 전후 날짜를 보존합니다.</p></div>{workspace.dateLogs.some(log => log.to === workspace.currentDate) && <button className="secondary-button" onClick={restorePrevious}><RotateCcw size={14}/>이전 날짜로 되돌리기</button>}</div>{workspace.dateLogs.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>변경 전</th><th>변경 후</th><th>변경 사유</th><th>변경 시각</th></tr></thead><tbody>{workspace.dateLogs.map(log => <tr key={log.id}><td>{log.from}</td><td className="strong-cell">{log.to}</td><td>{log.note || "—"}</td><td>{new Date(log.changedAt).toLocaleString("ko-KR")}</td></tr>)}</tbody></table></div> : <div className="empty-state compact"><CalendarDays size={20}/><b>날짜 변경 이력이 없습니다</b><span>날짜를 이동하면 이곳에 변경 전후와 시각이 남아요.</span></div>}</section>
  </>;
}
