"use client";
import { useEffect, useState, useCallback } from "react";
import { errorMessage } from "@/lib/api/client";
export function useResource<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [resolved, setResolved] = useState<{
    loader: () => Promise<T>;
    version: number;
  }>();
  useEffect(() => {
    let active = true;
    loader()
      .then((value) => {
        if (active) {
          setData(value);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setResolved({ loader, version });
        }
      });
    return () => {
      active = false;
    };
  }, [loader, version]);
  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);
  return {
    data,
    error,
    loading:
      loading || resolved?.loader !== loader || resolved?.version !== version,
    reload,
  };
}
export function Notice({
  error,
  message,
}: {
  error?: string;
  message?: string;
}) {
  return error ? (
    <p role="alert" className="admin-notice error">
      {error}
    </p>
  ) : message ? (
    <p role="status" className="admin-notice">
      {message}
    </p>
  ) : null;
}
export function Loading() {
  return (
    <p role="status" className="admin-card">
      Loading…
    </p>
  );
}
export function Pagination({
  page,
  total,
  size = 20,
  onChange,
}: {
  page: number;
  total: number;
  size?: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav className="admin-actions" aria-label="Pagination">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} of {Math.max(1, Math.ceil(total / size))} · {total} results
      </span>
      <button
        type="button"
        disabled={page * size >= total}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const navigate = (e: MouseEvent) => {
      // Clicking a link inside the visual editor selects text; it does not navigate.
      if ((e.target as Element).closest('[contenteditable="true"]')) return;
      const a = (e.target as Element).closest("a");
      if (
        a &&
        a.href !== location.href &&
        !window.confirm("Discard your unsaved changes?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // Navigation API lets supported browsers cancel Back/Forward before React unmounts.
    const navigation = (window as Window & { navigation?: EventTarget })
      .navigation;
    const traverse = (event: Event) => {
      const nav = event as Event & { navigationType?: string };
      if (
        nav.navigationType === "traverse" &&
        event.cancelable &&
        !window.confirm("Discard your unsaved changes?")
      )
        event.preventDefault();
    };
    navigation?.addEventListener("navigate", traverse);
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", navigate, true);
    return () => {
      navigation?.removeEventListener("navigate", traverse);
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty]);
}
export function changedFields<T extends object>(
  initial: T,
  current: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(current).filter(
      ([key, value]) => value !== initial[key as keyof T],
    ),
  ) as Partial<T>;
}
