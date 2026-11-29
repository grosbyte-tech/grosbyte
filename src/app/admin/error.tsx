"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="admin-login">
      <div className="admin-card">
        <h1>Administration unavailable</h1>
        <p>
          We could not load this page or verify your session. Check the backend
          connection and try again.
        </p>
        <button onClick={reset}>Try again</button>
        <a href="/admin/login">Sign in</a>
      </div>
    </main>
  );
}
