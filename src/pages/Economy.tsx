import { useMemo, useState } from "react";
import { Calculator, Save, Trash2 } from "lucide-react";
import { uid, type Calculation } from "../lib/toolkit";
import { useWorkspace } from "../features/workspace/WorkspaceContext";

type Field = { key: string; label: string; unit?: string; placeholder?: string };
const calculators: Record<string, { title: string; formula: string; fields: Field[]; result: (v: Record<string,string>) => { label: string; value: number; unit?: string }[] }> = {
  gdp: { title: "GDP 계산", formula: "GDP = 인구 × 1인당 GDP", fields: [{key:"population",label:"인구",unit:"명"},{key:"perCapita",label:"1인당 GDP",unit:"₽"}], result: v => [{label:"GDP",value:+v.population * +v.perCapita,unit:"₽"}] },
  perCapita: { title: "1인당 GDP", formula: "1인당 GDP = GDP ÷ 인구", fields: [{key:"gdp",label:"GDP",unit:"₽"},{key:"population",label:"인구",unit:"명"}], result: v => [{label:"1인당 GDP",value:+v.gdp / +v.population,unit:"₽/명"}] },
  growth: { title: "경제성장률", formula: "(당해 GDP − 전년 GDP) ÷ 전년 GDP × 100", fields: [{key:"current",label:"당해 GDP",unit:"₽"},{key:"previous",label:"전년 GDP",unit:"₽"}], result: v => [{label:"경제성장률",value:(+v.current - +v.previous) / +v.previous * 100,unit:"%"}] },
  population: { title: "인구 증감", formula: "증감 인구 = 현재 인구 − 이전 인구", fields: [{key:"current",label:"현재 인구",unit:"명"},{key:"previous",label:"이전 인구",unit:"명"}], result: v => [{label:"증감 인구",value:+v.current - +v.previous,unit:"명"},{label:"증감률",value:(+v.current - +v.previous) / +v.previous * 100,unit:"%"}] },
  unemployment: { title: "실업률", formula: "실업자 수 ÷ 경제활동인구 × 100", fields: [{key:"unemployed",label:"실업자 수",unit:"명"},{key:"labor",label:"경제활동인구",unit:"명"}], result: v => [{label:"실업률",value:+v.unemployed / +v.labor * 100,unit:"%"}] },
  exchange: { title: "환율 변환", formula: "변환 금액 = 입력 금액 × 적용 환율", fields: [{key:"amount",label:"변환할 금액",unit:"기준 통화"},{key:"rate",label:"적용 환율",unit:"대상 통화 / 기준 통화"}], result: v => [{label:"변환 금액",value:+v.amount * +v.rate,unit:"대상 통화"}] },
  inflation: { title: "물가상승률", formula: "(당기 물가 − 전기 물가) ÷ 전기 물가 × 100", fields: [{key:"current",label:"당기 물가 지수",unit:"지수"},{key:"previous",label:"전기 물가 지수",unit:"지수"}], result: v => [{label:"물가상승률",value:(+v.current - +v.previous) / +v.previous * 100,unit:"%"}] },
  tax: { title: "세수 추산", formula: "예상 세수 = 과세 기준 GDP × 세율 ÷ 100", fields: [{key:"gdp",label:"과세 기준 GDP",unit:"₽"},{key:"rate",label:"세율",unit:"%"}], result: v => [{label:"예상 세수",value:+v.gdp * +v.rate / 100,unit:"₽"}] },
};
const initialValues: Record<string, Record<string,string>> = { gdp:{population:"",perCapita:""}, perCapita:{gdp:"",population:""}, growth:{current:"",previous:""}, population:{current:"",previous:""}, unemployment:{unemployed:"",labor:""}, exchange:{amount:"",rate:""}, inflation:{current:"",previous:""}, tax:{gdp:"",rate:""} };
const types = Object.entries(calculators);
function display(value: number, unit?: string) { return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value)}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`; }
export default function EconomyPage() {
  const { workspace, update } = useWorkspace();
  const [kind, setKind] = useState("gdp"); const [values, setValues] = useState(initialValues.gdp); const [calculated, setCalculated] = useState<{ formula: string; result: {label:string;value:number;unit?:string}[]; title:string } | null>(null); const [error, setError] = useState("");
  const current = calculators[kind];
  function choose(next: string) { setKind(next); setValues(initialValues[next]); setCalculated(null); setError(""); }
  function calculate() {
    const parsed = Object.values(values).map(Number);
    if (parsed.some(v => !Number.isFinite(v) || v < 0)) { setError("0 이상의 숫자를 모두 입력해 주세요."); setCalculated(null); return; }
    const zeroForbidden = kind === "perCapita" ? ["population"] : kind === "growth" || kind === "population" || kind === "inflation" ? ["previous"] : kind === "unemployment" ? ["labor"] : kind === "exchange" ? ["rate"] : kind === "gdp" ? ["population"] : [];
    if (Object.entries(values).some(([key, raw]) => !raw.trim() || (zeroForbidden.includes(key) && Number(raw) === 0))) { setError("비어 있는 값이나 0으로 나눌 수 있는 값을 확인해 주세요."); setCalculated(null); return; }
    const result = current.result(values);
    if (result.some(row => !Number.isFinite(row.value))) { setError("입력값으로 결과를 계산할 수 없습니다."); setCalculated(null); return; }
    setError(""); setCalculated({ title: current.title, formula: current.formula, result });
  }
  function save() {
    if (!calculated) return;
    const result = Object.fromEntries(calculated.result.map(row => [row.label, `${display(row.value, row.unit)}`]));
    const entry: Calculation = { id: uid(), type: kind, title: calculated.title, inputs: { ...values }, result, formula: calculated.formula, createdAt: new Date().toISOString() };
    update(before => ({ ...before, calculations: [entry, ...before.calculations] }));
    setCalculated(null);
  }
  const latest = useMemo(() => workspace.calculations.slice(0, 8), [workspace.calculations]);
  return <>
    <div className="page-heading"><div><p className="eyebrow"><span/>수식 기반 경제 지표</p><h1>경제 계산기</h1><p className="subheading">입력한 값과 계산식을 결과와 함께 저장합니다.</p></div></div>
    <div className="section-panel"><div className="form-grid"><label className="wide">계산 항목<select className="field-select" value={kind} onChange={e => choose(e.target.value)}>{types.map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}</select></label>{current.fields.map(field => <label key={field.key}>{field.label}{field.unit && <span className="field-unit">{field.unit}</span>}<input className="field-input" inputMode="decimal" type="number" min="0" step="any" value={values[field.key] ?? ""} onChange={e => { setValues(v => ({ ...v, [field.key]: e.target.value })); setCalculated(null); }} placeholder={field.placeholder ?? "숫자 입력"}/></label>)}</div><p className="formula-line"><Calculator size={15}/><span>계산식</span>{current.formula}</p>{error && <p className="form-error-text" role="alert">{error}</p>}<div className="form-actions"><button className="secondary-button" onClick={calculate}><Calculator size={14}/>계산하기</button>{calculated && <button className="primary-button" onClick={save}><Save size={14}/>결과 저장</button>}</div>
      {calculated && <div className="calculated-results" aria-live="polite">{calculated.result.map(row => <div className="result-box" key={row.label}><small>{row.label}</small><strong>{display(row.value, row.unit)}</strong><small>수식: {calculated.formula}</small></div>)}</div>}
    </div>
    <section className="section-panel recent-panel"><div className="panel-heading"><div><h2>최근 계산 결과</h2><p>입력값과 공식이 함께 저장돼요.</p></div></div>{latest.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>계산 항목</th><th>계산식</th><th>입력값</th><th>결과</th><th>저장 시각</th><th></th></tr></thead><tbody>{latest.map(item => <tr key={item.id}><td className="strong-cell">{item.title}</td><td>{item.formula}</td><td>{Object.entries(item.inputs).map(([k,v]) => `${k}: ${v}`).join(" · ")}</td><td>{Object.entries(item.result).map(([k,v]) => `${k}: ${v}`).join(" · ")}</td><td>{new Date(item.createdAt).toLocaleString("ko-KR")}</td><td><button className="icon-button danger" title="계산 결과 삭제" onClick={() => update(before => ({ ...before, calculations: before.calculations.filter(x => x.id !== item.id) }))}><Trash2 size={14}/></button></td></tr>)}</tbody></table></div> : <div className="empty-state compact"><Calculator size={20}/><b>저장된 계산 결과가 없습니다</b><span>계산 후 결과 저장을 눌러 보관해 주세요.</span></div>}</section>
  </>;
}
