import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Save, Trash2 } from "lucide-react";
import { money, uid, type BudgetDraft, type BudgetLine, type BudgetVersion } from "../lib/toolkit";
import { useWorkspace } from "../features/workspace/WorkspaceContext";

const revenueDefaults = [{category:"tax",label:"조세 수입"},{category:"customs",label:"관세 수입"},{category:"state-enterprise",label:"국영기업 수입"},{category:"other",label:"기타 수입"}];
const expenseDefaults = [{category:"interior",label:"내무부"},{category:"foreign",label:"외무부"},{category:"finance",label:"재무부"},{category:"army-pay",label:"육군 · 장병 급여"},{category:"army-maintenance",label:"육군 · 시설 유지비"},{category:"navy-pay",label:"해군 · 장병 급여"},{category:"navy-maintenance",label:"해군 · 시설 유지비"},{category:"other",label:"기타 부처"}];
function freshLines(rows: {category:string;label:string}[]): BudgetLine[] { return rows.map(row => ({ ...row, id: uid(), amount: 0 })); }
function makeDraft(year: number): BudgetDraft { return { year, name: `${year}년 국가 예산안`, revenue: freshLines(revenueDefaults), expenses: freshLines(expenseDefaults) }; }
function total(lines: BudgetLine[]) { return lines.reduce((sum, line) => sum + (Number.isFinite(line.amount) ? line.amount : 0), 0); }
function download(name: string, content: string, type: string) { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
function csvCell(value: string | number) { let text = String(value); if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; }
export default function BudgetPage() {
  const { workspace, update } = useWorkspace();
  const [draft, setDraft] = useState<BudgetDraft>(() => workspace.budgetDraft ?? makeDraft(Number(workspace.currentDate.slice(0,4))));
  const [toast, setToast] = useState("");
  const income = total(draft.revenue); const expense = total(draft.expenses); const balance = income - expense;
  const previous = useMemo(() => workspace.budgets.filter(row => row.year < Number(draft.year)).sort((a,b) => b.year-a.year || b.savedAt.localeCompare(a.savedAt))[0], [workspace.budgets,draft.year]);
  const previousIncome = previous ? total(previous.revenue) : null; const previousExpense = previous ? total(previous.expenses) : null;
  useEffect(() => { const timer = window.setTimeout(() => update(before => ({ ...before, budgetDraft: draft })), 650); return () => window.clearTimeout(timer); }, [draft, update]);
  function showToast(message: string) { setToast(message); window.setTimeout(() => setToast(""), 2500); }
  function changeLine(kind: "revenue"|"expenses", id: string, patch: Partial<BudgetLine>) { setDraft(before => ({ ...before, [kind]: before[kind].map(line => line.id === id ? { ...line, ...patch } : line) })); }
  function addLine(kind: "revenue"|"expenses") { setDraft(before => ({ ...before, [kind]: [...before[kind], { id: uid(), category:"other", label:"새 항목", amount:0 }] })); }
  function removeLine(kind: "revenue"|"expenses", id: string) { setDraft(before => ({ ...before, [kind]: before[kind].filter(line => line.id !== id) })); }
  function saveVersion() {
    if (!Number.isInteger(Number(draft.year)) || Number(draft.year) < 1) { showToast("연도를 올바르게 입력해 주세요."); return; }
    const version: BudgetVersion = { ...draft, year: Number(draft.year), id: uid(), savedAt: new Date().toISOString() };
    update(before => ({ ...before, budgets: [version, ...before.budgets] })); showToast("새 예산 버전을 저장했어요.");
  }
  function exportFile(kind: "text"|"csv"|"json") {
    const status = balance >= 0 ? `재정 흑자 ${money(balance)}` : `재정 적자 ${money(Math.abs(balance))}`;
    const rows = [...draft.revenue.map(x => ["세입", x.label, x.amount] as const), ...draft.expenses.map(x => ["세출", x.label, x.amount] as const)];
    if (kind === "text") {
      const text = `[${draft.name}]\n\n세입\n${draft.revenue.map(x => `· ${x.label}: ${money(x.amount)}`).join("\n")}\n총세입: ${money(income)}\n\n세출\n${draft.expenses.map(x => `· ${x.label}: ${money(x.amount)}`).join("\n")}\n총세출: ${money(expense)}\n\n${status}`;
      download(`rossiya-budget-${draft.year}-kakao.txt`, text, "text/plain;charset=utf-8");
    } else if (kind === "csv") {
      const csv = [["구분","항목","금액"], ...rows, ["재정수지","흑자/적자",balance]].map(row => row.map(csvCell).join(",")).join("\r\n");
      download(`rossiya-budget-${draft.year}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
    } else {
      download(`rossiya-budget-${draft.year}.json`, JSON.stringify({ exportedAt:new Date().toISOString(), year:Number(draft.year), name:draft.name, revenue:draft.revenue, expenses:draft.expenses, totals:{income,expense,balance}, previousYear:previous ? {year:previous.year,income:previousIncome,expense:previousExpense} : null }, null, 2), "application/json;charset=utf-8");
    }
  }
  const versions = workspace.budgets.filter(row => row.year === Number(draft.year)).sort((a,b) => b.savedAt.localeCompare(a.savedAt));
  function loadVersion(version: BudgetVersion) { setDraft({ year:version.year, name:version.name, revenue:version.revenue.map(x => ({...x})), expenses:version.expenses.map(x => ({...x})) }); showToast("저장된 버전을 편집 초안으로 불러왔어요."); }
  function linesTable(title: string, kind: "revenue"|"expenses", lines: BudgetLine[]) {
    return <section className="section-panel budget-editor"><div className="panel-heading"><div><h2>{title}</h2><p>{kind === "revenue" ? "세입 항목" : "부처별 세출 항목"}</p></div><button className="secondary-button compact-button" onClick={() => addLine(kind)}><Plus size={13}/>항목 추가</button></div><div className="table-wrap"><table className="budget-lines"><thead><tr><th>항목 이름</th><th className="amount-head">금액 (₽)</th><th aria-label="삭제"></th></tr></thead><tbody>{lines.map(line => <tr key={line.id}><td><input aria-label={`${title} 항목명`} value={line.label} onChange={e => changeLine(kind,line.id,{label:e.target.value})}/></td><td><input className="amount-input" type="number" min="0" step="any" aria-label={`${line.label} 금액`} value={line.amount} onChange={e => changeLine(kind,line.id,{amount:Math.max(0,Number(e.target.value)||0)})}/></td><td><button className="icon-button danger" title={`${line.label} 삭제`} onClick={() => removeLine(kind,line.id)}><Trash2 size={13}/></button></td></tr>)}</tbody></table></div><div className="budget-total"><span>{title} 합계</span><strong>{money(total(lines))}</strong></div></section>;
  }
  return <>
    <div className="page-heading"><div><p className="eyebrow"><span/>연도별 편성 · 버전 보존</p><h1>국가 예산</h1><p className="subheading">세입·세출을 입력하면 재정수지와 전년 대비 변화를 계산합니다.</p></div><button className="primary-button" onClick={saveVersion}><Save size={14}/>새 버전 저장</button></div>
    <section className="section-panel budget-meta"><div className="budget-title-fields"><label>예산 연도<input className="field-input" type="number" min="1" max="9999" value={draft.year} onChange={e => setDraft(v => ({...v,year:Number(e.target.value)}))}/></label><label>예산안 이름<input className="field-input" value={draft.name} onChange={e => setDraft(v => ({...v,name:e.target.value}))}/></label><label>같은 연도 버전<select className="field-select" value="" onChange={e => { const found = versions.find(x => x.id === e.target.value); if(found) loadVersion(found); }}><option value="">저장 버전 불러오기</option>{versions.map((v,i) => <option key={v.id} value={v.id}>버전 {versions.length-i} · {new Date(v.savedAt).toLocaleString("ko-KR")}</option>)}</select></label></div><p className="autosave-hint">입력 초안은 잠시 후 자동 저장돼요. ‘새 버전 저장’을 누르면 이전 안을 보존하고 별도 버전을 만듭니다.</p></section>
    <section className="budget-layout">{linesTable("세입", "revenue", draft.revenue)}{linesTable("세출", "expenses", draft.expenses)}</section>
    <section className="section-panel recent-panel"><div className="panel-heading"><div><h2>재정 요약</h2><p>입력한 금액을 기준으로 자동 계산합니다.</p></div></div><div className="budget-summary"><div><span>총세입</span><b>{money(income)}</b></div><div><span>총세출</span><b>{money(expense)}</b></div><div><span>재정수지</span><b className={balance < 0 ? "deficit" : ""}>{balance < 0 ? "적자 " : "흑자 "}{money(Math.abs(balance))}</b></div></div>{previous ? <div className="comparison-row"><b>{previous.year}년 대비 증감</b><span>세입 {previousIncome !== null && previousIncome > 0 ? `${((income-previousIncome)/previousIncome*100).toFixed(2)}%` : "전년 세입 0원 · 증감률 계산 불가"}</span><span>세출 {previousExpense !== null && previousExpense > 0 ? `${((expense-previousExpense)/previousExpense*100).toFixed(2)}%` : "전년 세출 0원 · 증감률 계산 불가"}</span></div> : <p className="comparison-empty">이전 연도 예산안을 저장하면 전년 대비 증감률을 표시합니다.</p>}<div className="budget-tools"><span>내보내기</span><button className="secondary-button" onClick={() => exportFile("text")}><Download size={13}/>카카오톡용 텍스트</button><button className="secondary-button" onClick={() => exportFile("csv")}>CSV</button><button className="secondary-button" onClick={() => exportFile("json")}>JSON</button></div></section>
    <section className="section-panel recent-panel"><div className="panel-heading"><div><h2>저장한 예산 버전</h2><p>저장할 때마다 별도의 기록으로 보관합니다.</p></div></div>{workspace.budgets.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>연도</th><th>예산안</th><th>총세입</th><th>총세출</th><th>재정수지</th><th>저장 시각</th><th></th></tr></thead><tbody>{[...workspace.budgets].sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).map(version => {const rev=total(version.revenue), exp=total(version.expenses), bal=rev-exp;return <tr key={version.id}><td>{version.year}</td><td className="strong-cell">{version.name}</td><td>{money(rev)}</td><td>{money(exp)}</td><td className={bal<0?"negative-cell":""}>{bal<0?"적자 ":"흑자 "}{money(Math.abs(bal))}</td><td>{new Date(version.savedAt).toLocaleString("ko-KR")}</td><td><button className="secondary-button compact-button" onClick={()=>loadVersion(version)}>불러오기</button></td></tr>;})}</tbody></table></div> : <div className="empty-state compact"><Save size={20}/><b>아직 저장된 예산안이 없습니다</b><span>입력을 마친 뒤 새 버전 저장을 눌러 주세요.</span></div>}</section>
    {toast && <div className="toast" role="status">{toast}</div>}
  </>;
}
