import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MessageCircle, ShieldCheck, UserRound, Smartphone, KeyRound } from "lucide-react";
import { api } from "./lib/api.js";
import appLogo from "./assets/ontors-messenger-logo.png";
import "./AuthScreen.css";

const PASSWORD_ITERATIONS = 310000;
function toBase64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" }, key, 256);
  return toBase64(bits);
}

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";

  const submit = async (event) => {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      if (isRegister) {
        const result = await api.register(displayName, email, phone, password);
        onAuthenticated(result.user);
      } else if (isForgot) {
        await api.requestPasswordReset(email);
        setMode("reset");
        setNotice("If an account exists for this email, a 6-digit reset code has been sent. Check your inbox and spam folder.");
      } else if (isReset) {
        if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit code from your email.");
        if (password.length < 6 || password.length > 128) throw new Error("New password must be 6–128 characters.");
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const passwordHash = await hashPassword(password, salt);
        await api.confirmPasswordReset(email, code, passwordHash, toBase64(salt));
        setMode("login"); setPassword(""); setCode("");
        setNotice("Password reset successful. Sign in with your new password.");
      } else {
        const result = await api.login(email, password); onAuthenticated(result.user);
      }
    } catch (err) { setError(err.message || "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  };

  const changeMode = (next) => { setMode(next); setError(""); setNotice(""); setPassword(""); setCode(""); };

  return <main className="auth-screen">
    <div className="auth-glow auth-glow-one" /><div className="auth-glow auth-glow-two" />
    <section className="auth-card">
      <div className="auth-brand"><img className="auth-logo-image" src={appLogo} alt="ONTORS Messenger" /><div><strong>ONTORS</strong><span>MESSENGER</span></div></div>
      <div className="auth-welcome"><span className="auth-eyebrow">YOUR CONVERSATIONS, YOUR SPACE</span>
        <h1>{isRegister ? "Create your account." : isForgot ? "Recover your account." : isReset ? "Choose a new password." : "Welcome back."}</h1>
        <p>{isRegister ? "Join ONTORS Messenger and make every conversation count." : isForgot ? "We’ll email you a secure, one-time reset code." : isReset ? "Enter the code sent to your email and set a new password." : "Sign in to continue your conversations."}</p>
      </div>
      {!isForgot && !isReset && <div className="auth-mode-switch">
        <button type="button" className={!isRegister ? "selected" : ""} onClick={() => changeMode("login")}>Sign in</button>
        <button type="button" className={isRegister ? "selected" : ""} onClick={() => changeMode("register")}>Create account</button>
      </div>}
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <label className="auth-field"><span>Full name</span><div><UserRound/><input autoComplete="name" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name" minLength={2} maxLength={60} required /></div></label>}
        <label className="auth-field"><span>Email address</span><div><Mail/><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required /></div></label>
        {isRegister && <label className="auth-field"><span>Mobile number <small>(optional)</small></span><div><Smartphone/><input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="017XXXXXXXX" maxLength={20} /></div></label>}
        {isReset && <label className="auth-field"><span>6-digit email code</span><div><KeyRound/><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0,6))} placeholder="Enter code" maxLength={6} required /></div></label>}
        {!isForgot && <label className="auth-field"><span>{isReset ? "New password" : "Password"}</span><div><LockKeyhole/><input type={showPassword ? "text" : "password"} autoComplete={isRegister || isReset ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={isRegister || isReset ? "Create a password (6+ characters)" : "Enter your password"} minLength={6} maxLength={128} required /><button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>}
        {!isRegister && !isForgot && !isReset && <button className="auth-forgot-link" type="button" onClick={() => changeMode("forgot")}>Forgot password?</button>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        {notice && <div className="auth-success" role="status">{notice}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : isRegister ? "Create account" : isForgot ? "Send reset code" : isReset ? "Reset password" : "Sign in"}<ArrowRight/></button>
      </form>
      {(isForgot || isReset) && <button className="auth-forgot-link auth-back-link" type="button" onClick={() => changeMode("login")}>Back to sign in</button>}
      <div className="auth-security"><ShieldCheck/><span>Your account is protected. Reset codes expire after 10 minutes and can only be used once.</span></div>
      <div className="auth-bottom"><MessageCircle/> ONTORS Messenger <span>•</span> Built for meaningful connections</div>
    </section>
    <p className="auth-footnote">A calmer space for the conversations that matter.</p>
  </main>;
}
