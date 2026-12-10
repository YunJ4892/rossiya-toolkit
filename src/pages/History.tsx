import { useState, type FormEvent } from "react";
import { Bookmark, ExternalLink, LoaderCircle, Search } from "lucide-react";
import { uid, type HistoryItem } from "../lib/toolkit";
import { useWorkspace } from "../features/workspace/WorkspaceContext";

type WikiHit = { title: string; pageid: number; snippet: string; timestamp?: string };
type WikiPayload = { query?: { search?: WikiHit[]; searchinfo?: { totalhits?: number } }; error?: { info?: string } };
const sectors = ["전체 분야", "정치", "경제", "군사", "외교", "사회", "문화", "과학", "기술", "기타"];
function cleanSnippet(text: string) { return text.replace(/<[^>]*>/g, "").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">"); }
export default function HistoryPage() {
  const { workspace, update } = useWorkspace();
  const [keyword, setKeyword] = useState(""); const [fromYear, setFromYear] = useState(""); const [toYear, setToYear] = useState(""); const [region, setRegion] = useState(""); const [sector, setSector] = useState("전체 분야"); const [language, setLanguage] = useState("en");
  const [results, setResults] = useState<WikiHit[]>([]); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [searched, setSearched] = useState(false);
  async function search(event: FormEvent) {
    event.preventDefault();
    if (!keyword.trim() && !region.trim() && sector === "전체 분야") { setError("검색어, 국가·지역 또는 분야를 하나 이상 입력해 주세요."); return; }
    const terms = [keyword.trim(), region.trim(), sector !== "전체 분야" ? sector : "", fromYear.trim(), toYear.trim()].filter(Boolean).join(" ");
    const params = new URLSearchParams({ action:"query", list:"search", srsearch:terms, srnamespace:"0", srlimit:"15", srprop:"snippet|timestamp", format:"json", origin:"*" });
    setBusy(true); setError(""); setSearched(true); setResults([]);
    try {
      const response = await fetch(`https://${language}.wikipedia.org/w/api.php?${params}`);
      if (!response.ok) throw new Error("자료원에 연결할 수 없습니다.");
      const data = await response.json() as WikiPayload;
      if (data.error) throw new Error(data.error.info || "검색 요청을 처리하지 못했습니다.");
      const hits = data.query?.search ?? [];
      setResults(hits);
      update(before => ({ ...before, historySearches:[{id:uid(),term:terms,resultCount:hits.length,searchedAt:new Date().toISOString()},...before.historySearches].slice(0,40) }));
    } catch { setError("무료 백과사전 자료원에 연결하지 못했어요. 잠시 후 다시 시도하거나 검색어를 줄여 주세요."); }
    finally { setBusy(false); }
  }
  function save(hit: WikiHit) {
    const item: HistoryItem = { id:uid(), title:hit.title, year:fromYear || toYear || "", category:sector === "전체 분야" ? "분류 확인 필요" : sector, region:region.trim() || "원문에서 확인", summary:cleanSnippet(hit.snippet), source:`https://${language}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replaceAll(" ", "_"))}`, savedAt:new Date().toISOString() };
    update(before => before.bookmarks.some(row => row.source === item.source) ? before : ({ ...before, bookmarks:[item,...before.bookmarks] }));
  }
  function isSaved(hit: WikiHit) { const url = `https://${language}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replaceAll(" ", "_"))}`; return workspace.bookmarks.some(row => row.source === url); }
  return <>
    <div className="page-heading"><div><p className="eyebrow"><span/>공개 역사 자료 조사</p><h1>역사 사건 검색</h1><p className="subheading">검색 결과는 참고 자료입니다. 연도·지역·영향은 원문 출처에서 검증해 주세요.</p></div></div>
    <section className="section-panel"><form className="history-form" onSubmit={search}><div className="history-controls"><label className="search-input-wrap"><span className="sr-only">사건명 및 검색어</span><Search size={15}/><input aria-label="사건명 및 검색어" value={keyword} onChange={e=>setKeyword(e.target.value)} placeholder="사건명, 인물, 단체, 키워드"/></label><label><span className="sr-only">시작 연도</span><input aria-label="시작 연도" type="number" value={fromYear} onChange={e=>setFromYear(e.target.value)} placeholder="시작 연도"/></label><label><span className="sr-only">종료 연도</span><input aria-label="종료 연도" type="number" value={toYear} onChange={e=>setToYear(e.target.value)} placeholder="종료 연도"/></label><label><span className="sr-only">분야</span><select value={sector} onChange={e=>setSector(e.target.value)}>{sectors.map(x=><option key={x}>{x}</option>)}</select></label><label><span className="sr-only">자료 언어</span><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">English Wikipedia</option><option value="ko">한국어 위키백과</option><option value="ru">Русская Википедия</option></select></label><label className="region-field"><span className="sr-only">국가 및 지역</span><input value={region} onChange={e=>setRegion(e.target.value)} placeholder="국가·지역 (예: Russian Empire)"/></label><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={14} className="spin"/> : <Search size={14}/>}검색</button></div></form><div className="source-note"><b>검색 범위 안내:</b> 무료 Wikipedia 검색 API의 제목·본문 일치 검색을 사용합니다. 연도·지역·분야는 검색어에 덧붙여 결과를 좁히는 참고 조건이며, 발생 날짜나 역사적 영향이 검증된 필터는 아닙니다. 결과 요약을 사실로 확정하기 전 원문과 추가 출처를 확인하세요.</div>{error&&<p className="form-error-text" role="alert">{error}</p>}</section>
    <section className="section-panel recent-panel"><div className="panel-heading"><div><h2>검색 결과</h2><p>{searched ? `${results.length}건 표시 · 검색 결과 원문 출처 포함` : "검색 조건을 입력하면 외부 자료가 표시됩니다."}</p></div></div>{busy ? <div className="empty-state"><LoaderCircle size={20} className="spin"/><b>자료를 찾고 있어요</b><span>무료 공개 백과사전 자료원을 검색합니다.</span></div> : results.length ? <div className="history-list">{results.map(hit=>{const saved=isSaved(hit);return <article className="history-card" key={hit.pageid}><h3>{hit.title}</h3><div className="history-meta"><span>외부 역사 자료</span>{fromYear||toYear?<span>검색 연도 {fromYear||"—"}–{toYear||"—"}</span>:null}{region&&<span>검색 지역 {region}</span>}{sector!=="전체 분야"&&<span>분야 검색어 {sector}</span>}</div><p>{cleanSnippet(hit.snippet)}{hit.snippet.length>0&&!hit.snippet.endsWith("…")?"…":""}</p><div className="history-actions"><a href={`https://${language}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replaceAll(" ", "_"))}`} target="_blank" rel="noreferrer">Wikipedia 원문 보기 <ExternalLink size={12}/></a><button disabled={saved} onClick={()=>save(hit)}><Bookmark size={13}/>{saved?"보관됨":"자료 보관함에 저장"}</button></div></article>})}</div> : <div className="empty-state"><Search size={21}/><b>{searched ? "검색 결과가 없어요" : "검색 조건을 기다리고 있어요"}</b><span>{searched ? "다른 언어 또는 간결한 검색어로 다시 찾아보세요." : "사건명이나 인물·국가를 입력해 검색해 보세요."}</span></div>}</section>
    <p className="source-credit">자료 제공: <a href="https://www.mediawiki.org/wiki/API:Search" target="_blank" rel="noreferrer">MediaWiki Action API 검색 문서</a> · 검색된 문서의 내용과 저작권은 각 Wikipedia 문서에 따릅니다.</p>
  </>;
}
