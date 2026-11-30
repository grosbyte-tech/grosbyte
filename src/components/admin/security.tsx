"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api/client";
import { Notice } from "./shared";
function PasswordField({ name, label }: { name: string; label: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <label>
      {label}
      <input
        name={name}
        aria-label={label}
        type={visible ? "text" : "password"}
        required
        autoComplete={
          name === "current_password" ? "current-password" : "new-password"
        }
      />
      <button
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        onClick={() => setVisible(!visible)}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </label>
  );
}
export function SecurityForm({ reset = false }: { reset?: boolean }) {
  const router = useRouter();
  const [challenge, setChallenge] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const root = reset ? "/auth/password/reset" : "/admin/security/password";
  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    try {
      const data = new FormData(form);
      const result = await api<{ challenge_id: string; retry_after: number }>(
        root + "/request",
        {
          method: "POST",
          body: JSON.stringify(
            reset
              ? {}
              : { current_password: String(data.get("current_password")) },
          ),
        },
      );
      setChallenge(result.challenge_id);
      setCooldown(result.retry_after);
      setMessage(
        "If recovery is available, a code has been sent to info@grosbyte.com. It expires in 5 minutes.",
      );
      form.reset();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function complete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("new_password"));
    try {
      const bytes = new TextEncoder().encode(password).length;
      if (bytes < 12 || bytes > 72 || password !== data.get("confirmation"))
        throw new Error("Passwords must match and contain 12–72 UTF-8 bytes.");
      await api(root + "/complete", {
        method: "POST",
        body: JSON.stringify({
          challenge_id: challenge,
          code: String(data.get("code")),
          new_password: password,
          confirmation: String(data.get("confirmation")),
        }),
      });
      form.reset();
      router.replace("/admin/login");
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={reset ? "admin-login" : ""}>
      <h1>{reset ? "Reset password" : "Security / Change password"}</h1>
      <Notice error={error} message={message} />
      <form className="admin-card" onSubmit={requestCode}>
        {!reset && (
          <PasswordField name="current_password" label="Current password" />
        )}
        <button className="primary" disabled={busy || cooldown > 0}>
          {cooldown
            ? `Resend available in ${cooldown}s`
            : challenge
              ? "Resend code"
              : "Send verification code"}
        </button>
      </form>
      {challenge && (
        <form className="admin-card" onSubmit={complete}>
          <label>
            Verification code
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
              required
            />
          </label>
          <PasswordField name="new_password" label="New password" />
          <PasswordField name="confirmation" label="Confirm password" />
          <p>
            Use 12–72 UTF-8 bytes. All existing sessions will be signed out.
          </p>
          <button className="primary" disabled={busy}>
            Update password
          </button>
        </form>
      )}
      <Link href="/admin/login">Back to sign in</Link>
    </section>
  );
}
