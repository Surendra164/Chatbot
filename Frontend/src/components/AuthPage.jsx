import { useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const specialCharacterPattern = /[~?@.,<>,{}:'!^#()&-+]/;

export default function AuthPage({ mode, theme, onToggleTheme, onNavigate }) {
  const isSignup = mode === "signup";
  const { login, signup } = useAuth();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.currentTarget;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSubmitError("");
  }

  function validate() {
    const nextErrors = {};
    const email = values.email.trim();
    const password = values.password;

    if (isSignup && !values.name.trim()) nextErrors.name = "Enter your name.";
    else if (isSignup && (values.name.trim().length < 3 || values.name.trim().length > 30)) nextErrors.name = "Name must be between 3 and 30 characters.";

    if (!email) nextErrors.email = "Enter your email address.";
    else if (!emailPattern.test(email)) nextErrors.email = "Enter a valid email address.";

    if (!password) nextErrors.password = "Enter your password.";
    else if (password.length < 8 || password.length > 30) nextErrors.password = "Password must be between 8 and 30 characters.";
    else if (!/[A-Z]/.test(password)) nextErrors.password = "Add at least one uppercase letter.";
    else if (!/[a-z]/.test(password)) nextErrors.password = "Add at least one lowercase letter.";
    else if (!/[0-9]/.test(password)) nextErrors.password = "Add at least one number.";
    else if (!specialCharacterPattern.test(password)) nextErrors.password = "Add at least one special character (for example ! or @).";

    if (isSignup && values.confirmPassword !== password) nextErrors.confirmPassword = "Passwords do not match.";
    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError("");
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const email = values.email.trim().toLowerCase();
      if (isSignup) {
        await signup({ name: values.name.trim(), email, password: values.password });
      } else {
        await login({ email, password: values.password });
      }
      onNavigate("/", true);
    } catch (error) {
      if (error.status === 401) setSubmitError("That email and password don’t match. Check them and try again.");
      else setSubmitError(error.message || "We couldn’t complete that request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <a className="auth-brand" href="/login" onClick={(event) => { event.preventDefault(); onNavigate("/login"); }} aria-label="Commons sign in">
          <span className="auth-brand-mark" aria-hidden="true"><BrandMark /></span><span>commons<span className="auth-brand-period">.</span></span>
        </a>
        <button className="auth-theme-button" type="button" onClick={onToggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
          {theme === "light" ? <MoonIcon /> : <SunIcon />}<span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
        </button>
      </header>

      <div className="auth-layout">
        <section className="auth-story" aria-label="About Commons">
          <div className="auth-story-kicker"><span />YOUR IDEAS, IN GOOD COMPANY</div>
          <h1>{isSignup ? <>A little more room<br />for <em>what’s possible.</em></> : <>Good to have<br />you <em>back.</em></>}</h1>
          <p>{isSignup ? "Bring your questions, your half-formed thoughts, your next big thing. Commons is a calm place to explore them." : "Pick up where curiosity left off. Your space for thinking, making, and figuring things out is right here."}</p>
          <div className="auth-story-rule"><span className="story-star">✳</span><span>One thoughtful workspace.<br />Many ways to think.</span></div>
          <div className="auth-story-index"><span>COMMONS / ACCOUNT</span><span>01 — 02</span></div>
        </section>

        <section className="auth-form-side" aria-labelledby="auth-heading">
          <div className="auth-card">
            <div className="auth-card-kicker">{isSignup ? "A GOOD PLACE TO BEGIN" : "YOUR WORKSPACE AWAITS"}</div>
            <h2 id="auth-heading">{isSignup ? "Create your account" : "Welcome back"}</h2>
            <p className="auth-card-intro">{isSignup ? "A few details and you’re on your way." : "Sign in to return to your Commons workspace."}</p>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {isSignup && <FormField label="Name" name="name" value={values.name} onChange={updateField} error={errors.name} autoComplete="name" placeholder="Your name" />}
              <FormField label="Email address" name="email" type="email" value={values.email} onChange={updateField} error={errors.email} autoComplete="email" placeholder="you@example.com" />
              <PasswordField label="Password" name="password" value={values.password} onChange={updateField} error={errors.password} visible={visible.password} onToggle={() => setVisible((current) => ({ ...current, password: !current.password }))} autoComplete={isSignup ? "new-password" : "current-password"} />
              {isSignup && <PasswordField label="Confirm password" name="confirmPassword" value={values.confirmPassword} onChange={updateField} error={errors.confirmPassword} visible={visible.confirmPassword} onToggle={() => setVisible((current) => ({ ...current, confirmPassword: !current.confirmPassword }))} autoComplete="new-password" />}

              {submitError && <p className="auth-submit-error" role="alert">{submitError}</p>}
              <button className="auth-submit-button" type="submit" disabled={submitting}>
                {submitting ? <><span className="auth-spinner" aria-hidden="true" />{isSignup ? "Creating your account…" : "Signing you in…"}</> : <>{isSignup ? "Create account" : "Sign in"}<span aria-hidden="true">↗</span></>}
              </button>
            </form>

            <p className="auth-switch-copy">
              {isSignup ? "Already have a Commons account?" : "New to Commons?"}{" "}
              <a href={isSignup ? "/login" : "/signup"} onClick={(event) => { event.preventDefault(); onNavigate(isSignup ? "/login" : "/signup"); }}>
                {isSignup ? "Sign in" : "Create an account"}
              </a>
            </p>
          </div>
          <p className="auth-private-note"><span aria-hidden="true">◌</span> Your conversations stay in your workspace.</p>
        </section>
      </div>
      <footer className="auth-footer"><span>COMMONS © 2026</span><span>AN OPEN SPACE FOR IDEAS</span></footer>
    </main>
  );
}

function FormField({ label, name, type = "text", value, onChange, error, ...inputProps }) {
  const errorId = `${name}-error`;
  return (
    <label className={`auth-field ${error ? "auth-field-invalid" : ""}`} htmlFor={name}>
      <span>{label}</span>
      <input id={name} name={name} type={type} value={value} onChange={onChange} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...inputProps} />
      {error && <small id={errorId} className="auth-field-error">{error}</small>}
    </label>
  );
}

function PasswordField({ label, name, value, onChange, error, visible, onToggle, autoComplete }) {
  const errorId = `${name}-error`;
  return (
    <label className={`auth-field ${error ? "auth-field-invalid" : ""}`} htmlFor={name}>
      <span>{label}</span>
      <span className="auth-password-wrap">
        <input id={name} name={name} type={visible ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />
        <button className="password-visibility" type="button" onClick={onToggle} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={visible}>{visible ? <EyeOffIcon /> : <EyeIcon />}</button>
      </span>
      {error && <small id={errorId} className="auth-field-error">{error}</small>}
    </label>
  );
}

function BrandMark() { return <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 3.7v22.6M3.7 15h22.6M7 7l16 16M23 7 7 23" /><circle cx="15" cy="15" r="3.2" /></svg>; }
function MoonIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 15.1A8 8 0 0 1 8.9 4.6 8.2 8.2 0 1 0 19.4 15Z" /></svg>; }
function SunIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.8v2M12 19.2v2M4.8 4.8l1.4 1.4m11.6 11.6 1.4 1.4M2.8 12h2m14.4 0h2M4.8 19.2l1.4-1.4M17.8 6.2l1.4-1.4" /></svg>; }
function EyeIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.2-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.2 5.5-9.5 5.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>; }
function EyeOffIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.7A10.8 10.8 0 0 1 12 6.5c6.3 0 9.5 5.5 9.5 5.5a15.6 15.6 0 0 1-3 3.5M6.2 6.9C3.7 8.4 2.5 12 2.5 12s3.2 5.5 9.5 5.5c1 0 1.9-.2 2.7-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>; }
