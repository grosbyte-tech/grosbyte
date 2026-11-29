"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { adminNavigation } from "@/config/admin";
import { auth } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { Notice } from "./shared";
export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const check = () => {
      void auth.me().catch((e) => setError(errorMessage(e)));
    };
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  async function logout() {
    setBusy(true);
    try {
      await auth.logout();
      window.location.replace("/admin/login");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  const title =
    adminNavigation
      .flatMap((g) => g.items)
      .find(([, href]) => href === path)?.[0] ?? "Enquiry details";
  return (
    <div
      className={`admin-shell ${open ? "nav-open" : ""} ${collapsed ? "nav-collapsed" : ""}`}
    >
      <aside className="admin-sidebar" id="admin-navigation">
        <Link href="/admin" className="admin-brand">
          <Image
            src="/images/brand/logo-transparent.png"
            width={36}
            height={36}
            alt=""
          />
          <span>
            Grosbyte<small>Administration</small>
          </span>
        </Link>
        <nav aria-label="Admin navigation">
          {adminNavigation.map((group) => (
            <section key={group.group}>
              <h2>{group.group}</h2>
              {group.items.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={path === href ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  {label}
                </Link>
              ))}
            </section>
          ))}
          <section>
            <h2>Content Management</h2>
            <span aria-disabled="true">
              Blogs <small>Coming soon</small>
            </span>
            <span aria-disabled="true">
              Categories <small>Coming soon</small>
            </span>
          </section>
        </nav>
        <Link href="/" className="admin-public-link">
          View website
        </Link>
      </aside>
      <div className="admin-workspace">
        <header className="admin-header">
          <button
            className="admin-desktop-toggle"
            aria-label="Toggle navigation"
            aria-expanded={!collapsed}
            aria-controls="admin-navigation"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={20} />
          </button>
          <button
            className="admin-mobile-toggle"
            aria-label={open ? "Close navigation" : "Toggle navigation"}
            aria-expanded={open}
            aria-controls="admin-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span>Admin / {title}</span>
          <details className="admin-account">
            <summary>{email}</summary>
            <button disabled={busy} onClick={logout}>
              {busy ? "Signing out…" : "Log out"}
            </button>
          </details>
        </header>
        <main id="main-content" className="admin-main">
          <Notice error={error} />
          {children}
        </main>
      </div>
    </div>
  );
}
