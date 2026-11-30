"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { auth } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { Notice } from "./shared";
export function LoginForm({ expired = false }: { expired?: boolean }) {
  const [error, setError] = useState(
    expired ? "Your session has expired. Sign in again to continue." : "",
  );
  const [busy, setBusy] = useState(false);
  const handleLogin: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      await auth.login(String(data.get("email")), String(data.get("password")));
      window.location.replace("/admin");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <main className="admin-login">
      <form className="admin-card" onSubmit={handleLogin}>
        <Image
          src="/images/brand/logo-transparent.png"
          width={52}
          height={52}
          alt="Grosbyte"
        />
        <p className="admin-eyebrow">Grosbyte administration</p>
        <h1>Welcome back</h1>
        <p>Sign in to manage your website and enquiries.</p>
        <Notice error={error} />
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={255}
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            onChange={(e) =>
              e.currentTarget.setCustomValidity(
                new TextEncoder().encode(e.currentTarget.value).length > 72
                  ? "Password must be at most 72 bytes."
                  : "",
              )
            }
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <Link href="/">Back to website</Link>
        <Link href="/admin/forgot-password">Forgot password?</Link>
      </form>
    </main>
  );
}
