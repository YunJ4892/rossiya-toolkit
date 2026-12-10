import { useState, type FormEvent } from "react";
import { Shield, LockKeyhole } from "lucide-react";
import { supabase } from "../lib/supabase";

export function Login({ onDemo }: { onDemo: () => void }) {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const { error: authError } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false); if (authError) setError("로그인 정보를 확인해 주세요.");
  }
  return <main className="login-screen"><section className="login-card"><span className="login-emblem"><Shield size={27}/></span><p className="login-kicker">IMPERIAL RUSSIAN EMPIRE · 1910</p><h1>ROSSIYA TOOLKIT</h1><p className="login-copy">모의전 운영진 전용 업무 도구입니다.<br/>승인된 계정으로 로그인해 주세요.</p>
    {supabase ? <form onSubmit={submit} className="login-form"><label>이메일<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="운영진 이메일"/></label><label>비밀번호<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="비밀번호"/></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button full-button" disabled={busy}><LockKeyhole size={16}/>{busy ? "로그인 중…" : "운영진 로그인"}</button></form> : <div className="login-form"><div className="demo-notice">실제 계정 연결 전 미리보기 모드예요. 기록은 이 브라우저에만 저장됩니다.</div><button className="primary-button full-button" onClick={onDemo}>미리보기 열기</button></div>}
    <p className="login-foot">로그인 접근은 운영진에게만 허용됩니다.</p></section></main>;
}
