import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { endSession } from "../useSession";
import { field, primary, textLink } from "../ui";

export default function Password({ session }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const initial = state?.identifier?.trim() || "";
  const [identifier, setIdentifier] = useState(initial.includes("@") ? initial : "");
  const [sent, setSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const code = useRef(null);
  const revokedToken = useRef(null);
  const contact = session ? session.user.email : identifier.trim();
  const action = session ? "Change password" : "Reset password";

  // Clear the revoked session once we leave the protected route so its
  // login redirect doesn't replace the password confirmation.
  useEffect(() => () => {
    if (revokedToken.current) endSession(revokedToken.current);
  }, []);

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(event, resend = false) {
    event.preventDefault();
    if (busy) return;
    const updating = sent && !resend;
    const payload = session ? {} : { identifier: contact };
    if (updating) {
      const form = new FormData(event.currentTarget);
      if (form.get("password") !== form.get("confirm")) {
        setError("Passwords do not match.");
        return;
      }
      payload.otp = form.get("otp");
      payload.newPassword = form.get("password");
    }

    setBusy(true);
    setError("");
    const path = session
      ? (updating ? "change-password" : "change-password/otp")
      : (updating ? "reset-password" : "forgot-password");
    try {
      const response = await fetch("/api/auth/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session && { Authorization: "Bearer " + session.token }),
        },
        body: JSON.stringify(payload),
      });
      if (session && response.status === 401) return endSession(session.token);
      const data = await response.json();
      if (!response.ok || !data.success) {
        setError(data.message || "Please try again.");
      } else if (updating) {
        revokedToken.current = session?.token;
        navigate("/login", { replace: true, state: { passwordUpdated: true, next: state?.next } });
      } else {
        setSent(true);
        setSeconds(60);
        if (code.current) {
          code.current.value = "";
          code.current.focus();
        }
      }
    } catch {
      setError("Couldn’t reach ecoDrive. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h2 className="text-3xl font-semibold tracking-tight">{action}</h2>
      <p role="status" className="mt-2 mb-6 text-sm leading-relaxed wrap-anywhere text-gray-300">
        {sent ? <>
          {session ? <>We sent a code to {contact}.</> : <>If {contact} is registered, you’ll receive a code shortly.</>}
          {" "}Use the latest code within 10 minutes.
        </> : "Receive a six-digit verification code at your registered email address."}
      </p>
      <form key={sent ? "verify" : "request"} onSubmit={submit} className="space-y-5">
        {!sent ? <>
          {session ? <p className="text-sm wrap-anywhere text-gray-300">Send to {contact}</p> :
            <label className="block text-sm text-gray-300">
              Registered email address
              <input className={field + " mt-2"} type="email" required disabled={busy}
                autoComplete="email" maxLength={254} placeholder="name@example.com"
                value={identifier} onChange={event => setIdentifier(event.target.value)} />
            </label>}
        </> : <>
          <div>
            <label className="block text-sm text-gray-300">
              Verification code (OTP)
              <input ref={code} name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
                maxLength={6} required autoFocus placeholder="000000" className={field + " mt-2 tracking-[0.35em]"} />
            </label>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
              <button type="button" disabled={busy} className={textLink}
                onClick={() => { setSent(false); setError(""); setVisible(false); }}>
                {session ? "Back" : "Change email"}
              </button>
              <button type="button" disabled={busy || seconds > 0} className={textLink + " disabled:text-gray-400"}
                onClick={event => submit(event, true)}>
                {seconds ? `Resend in ${seconds}s` : "Resend code"}
              </button>
            </div>
          </div>
          <label className="block text-sm text-gray-300">
            New password
            <input name="password" type={visible ? "text" : "password"} autoComplete="new-password"
              required minLength={8} placeholder="At least 8 characters" className={field + " mt-2"} />
          </label>
          <label className="block text-sm text-gray-300">
            Confirm new password
            <input name="confirm" type={visible ? "text" : "password"} autoComplete="new-password"
              required minLength={8} placeholder="Re-enter your new password" className={field + " mt-2"} />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" className="size-4 accent-green-400" checked={visible}
              onChange={event => setVisible(event.target.checked)} /> Show passwords
          </label>
          <p className="text-sm text-gray-400">Changing your password signs you out on all devices.</p>
        </>}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button className={primary + " w-full"} disabled={busy} type="submit">
          {busy ? "Please wait…" : sent ? action : "Send OTP"}
        </button>
      </form>
      <div className="mt-6 text-center text-sm">
        {session ? <Link to="/" className={textLink}>Cancel</Link> :
          <Link to="/login" state={{ next: state?.next }} className={textLink}>Back to login</Link>}
      </div>
    </AuthLayout>
  );
}
