import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MessageCircle, ShieldCheck, UserRound, Smartphone } from "lucide-react";
import { api } from "./lib/api.js";
import "./AuthScreen.css";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  const submit = async (event) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (isRegister) {
        const result = await api.register(displayName, email, phone, password);
        onAuthenticated(result.user);
      } else {
        const result = await api.login(email, password); onAuthenticated(result.user);
      }
    } catch (err) { setError(err.message || "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  };


  return <main className="auth-screen">
    <div className="auth-glow auth-glow-one" /><div className="auth-glow auth-glow-two" />
    <section className="auth-card">
      <div className="auth-brand"><div className="auth-logo">O<span /></div><div><strong>ONTORS</strong><span>MESSENGER</span></div></div>
      <div className="auth-welcome"><span className="auth-eyebrow">YOUR CONVERSATIONS, YOUR SPACE</span>
        <h1>{isRegister ? "Create your account." : "Welcome back."}</h1>
        <p>{isRegister ? "Join ONTORS Messenger and make every conversation count." : "Sign in to continue your conversations."}</p>
      </div>
      <div className="auth-mode-switch">
        <button type="button" className={!isRegister ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
        <button type="button" className={isRegister ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <>
          {isRegister && <label className="auth-field"><span>Full name</span><div><UserRound/><input autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name" minLength={2} maxLength={60} required /></div></label>}
          <label className="auth-field"><span>Email address</span><div><Mail/><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required /></div></label>
          {isRegister && <label className="auth-field"><span>Mobile number <small>(optional)</small></span><div><Smartphone/><input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="017XXXXXXXX" maxLength={20} /></div></label>}
          <label className="auth-field"><span>Password</span><div><LockKeyhole/><input type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={isRegister ? "Create a password (6+ characters)" : "Enter your password"} minLength={6} maxLength={128} required /><button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>
        </>
        {error && <div className={error.startsWith("A new code") ? "auth-success" : "auth-error"} role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}<ArrowRight/></button>
      </form>
      <div className="auth-security"><ShieldCheck/><span>Your account is ready immediately. Passwords are securely hashed; we never ask for your email password.</span></div>
      <div className="auth-bottom"><MessageCircle/> ONTORS Messenger <span>•</span> Built for meaningful connections</div>
    </section>
    <p className="auth-footnote">A calmer space for the conversations that matter.</p>
  </main>;
}
