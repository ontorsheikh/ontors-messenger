import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MessageCircle, ShieldCheck, UserRound, Smartphone, RefreshCw } from "lucide-react";
import { api } from "./lib/api.js";
import "./AuthScreen.css";

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const isRegister = mode === "register";
  const isVerify = mode === "verify";

  const submit = async (event) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (isVerify) {
        const result = await api.verifyEmail(verificationEmail, code);
        onAuthenticated(result.user);
      } else if (isRegister) {
        const result = await api.register(displayName, email, phone, password);
        setVerificationEmail(result.email); setMode("verify"); setCode("");
      } else {
        const result = await api.login(email, password); onAuthenticated(result.user);
      }
    } catch (err) { setError(err.message || "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    setError(""); setResending(true);
    try { await api.resendVerification(verificationEmail); setError("A new code has been sent to your email."); }
    catch (err) { setError(err.message || "Could not resend the code."); }
    finally { setResending(false); }
  };

  return <main className="auth-screen">
    <div className="auth-glow auth-glow-one" /><div className="auth-glow auth-glow-two" />
    <section className="auth-card">
      <div className="auth-brand"><div className="auth-logo">O<span /></div><div><strong>ONTORS</strong><span>MESSENGER</span></div></div>
      <div className="auth-welcome"><span className="auth-eyebrow">YOUR CONVERSATIONS, YOUR SPACE</span>
        <h1>{isVerify ? "Verify your email." : isRegister ? "Create your account." : "Welcome back."}</h1>
        <p>{isVerify ? `We sent a 6-digit code to ${verificationEmail}. Enter it below to activate your account.` : isRegister ? "Join ONTORS Messenger and make every conversation count." : "Sign in to continue your conversations."}</p>
      </div>
      {!isVerify && <div className="auth-mode-switch">
        <button type="button" className={!isRegister ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
        <button type="button" className={isRegister ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
      </div>}
      <form className="auth-form" onSubmit={submit}>
        {isVerify ? <label className="auth-field"><span>6-DIGIT VERIFICATION CODE</span><div><ShieldCheck/><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" minLength={6} maxLength={6} required /></div></label> : <>
          {isRegister && <label className="auth-field"><span>Full name</span><div><UserRound/><input autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name" minLength={2} maxLength={60} required /></div></label>}
          <label className="auth-field"><span>Email address</span><div><Mail/><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required /></div></label>
          {isRegister && <label className="auth-field"><span>Mobile number <small>(optional)</small></span><div><Smartphone/><input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="017XXXXXXXX" maxLength={20} /></div></label>}
          <label className="auth-field"><span>Password</span><div><LockKeyhole/><input type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={isRegister ? "Create a password (6+ characters)" : "Enter your password"} minLength={6} maxLength={128} required /><button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>
        </>}
        {error && <div className={error.startsWith("A new code") ? "auth-success" : "auth-error"} role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : isVerify ? "Verify email" : isRegister ? "Create account" : "Sign in"}<ArrowRight/></button>
      </form>
      {isVerify && <div className="auth-resend"><button type="button" onClick={resend} disabled={resending}><RefreshCw/>{resending ? "Sending…" : "Resend code"}</button><button type="button" onClick={() => { setMode("register"); setError(""); }}>Change details</button></div>}
      <div className="auth-security"><ShieldCheck/><span>Email verification is required. Passwords are securely hashed; we never ask for your email password.</span></div>
      <div className="auth-bottom"><MessageCircle/> ONTORS Messenger <span>•</span> Built for meaningful connections</div>
    </section>
    <p className="auth-footnote">A calmer space for the conversations that matter.</p>
  </main>;
}
