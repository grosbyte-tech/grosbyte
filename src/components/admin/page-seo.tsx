"use client";
import { useState } from "react";
import { settings } from "@/lib/api/settings";
import type { PageSeo, PageSeoInput, Settings } from "@/lib/api/types";
import { pageFields } from "@/config/admin";
import { errorMessage } from "@/lib/api/client";
import { Loading, Notice, useResource, useUnsaved } from "./shared";
import { MediaPicker } from "./media-library";
const load = async () => ({
  pages: await settings.pages(),
  global: await settings.get(),
});
const empty: PageSeoInput = {
  title: "",
  meta_description: "",
  canonical_url: "",
  og_title: "",
  og_description: "",
  og_image_id: null,
  robots_index: null,
  robots_follow: null,
};
function Editor({ pages, global }: { pages: PageSeo[]; global: Settings }) {
  const [all, setAll] = useState(pages);
  const [selected, setSelected] = useState(pages[0]);
  const [value, setValue] = useState<PageSeoInput>(pages[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dirty = Object.keys(empty).some(
    (k) => value[k as keyof PageSeoInput] !== selected[k as keyof PageSeoInput],
  );
  useUnsaved(dirty);
  function updated(result: PageSeo) {
    setAll(all.map((p) => (p.page_key === result.page_key ? result : p)));
    setSelected(result);
    setValue(result);
    setMessage(
      "Page SEO saved. Public metadata refreshes within five minutes after the next request.",
    );
  }
  const inherited: Record<string, string> = {
    title: global.site_title,
    meta_description: global.meta_description,
    canonical_url: global.canonical_site_url + selected.path,
    og_title: global.default_og_title || global.site_title,
    og_description: global.default_og_description || global.meta_description,
  };
  const handleSave: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const input = Object.fromEntries(
        Object.keys(empty).map((k) => [k, value[k as keyof PageSeoInput]]),
      ) as unknown as PageSeoInput;
      updated(await settings.savePage(selected.page_key, input));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const handleReset: React.MouseEventHandler<
    HTMLButtonElement
  > = async () => {
    if (
      !confirm(
        "Remove all overrides for this page and inherit global defaults?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await settings.resetPage(selected.page_key);
      updated({ ...selected, ...empty });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <label>
        Website page
        <select
          value={selected.page_key}
          onChange={(e) => {
            if (dirty && !confirm("Discard your unsaved changes?")) return;
            const next = all.find((p) => p.page_key === e.target.value)!;
            setSelected(next);
            setValue(next);
            setError("");
            setMessage("");
          }}
        >
          {all.map((p) => (
            <option key={p.page_key} value={p.page_key}>
              {p.page_key} — {p.path}
            </option>
          ))}
        </select>
      </label>
      <p>
        Empty text and “Inherit” use global defaults. The services index and
        three main service paths redirect to the existing public routes;
        canonical URLs are normalized on the website.
      </p>
      <form className="admin-card" onSubmit={handleSave}>
        <Notice error={error} message={message} />
        <fieldset disabled={busy}>
          <div className="admin-form-grid">
            {pageFields.map(([key, label, max]) => (
              <label key={key}>
                {label}
                <input
                  type={key === "canonical_url" ? "url" : "text"}
                  value={value[key]}
                  maxLength={max}
                  placeholder={inherited[key]}
                  onChange={(e) =>
                    setValue({ ...value, [key]: e.target.value })
                  }
                />
                <small>
                  {value[key]
                    ? "Explicit override"
                    : `Inherited: ${inherited[key]}`}
                </small>
              </label>
            ))}
          </div>
          {(["robots_index", "robots_follow"] as const).map((key) => (
            <label key={key}>
              {key === "robots_index" ? "Indexing" : "Follow links"}
              <select
                value={value[key] === null ? "inherit" : String(value[key])}
                onChange={(e) =>
                  setValue({
                    ...value,
                    [key]:
                      e.target.value === "inherit"
                        ? null
                        : e.target.value === "true",
                  })
                }
              >
                <option value="inherit">
                  Inherit ({global[key] ? "allow" : "disallow"})
                </option>
                <option value="true">Allow</option>
                <option value="false">Disallow</option>
              </select>
            </label>
          ))}
          <MediaPicker
            label="Open Graph image"
            value={value.og_image_id}
            onChange={(id) => setValue({ ...value, og_image_id: id })}
          />
          <div className="admin-preview">
            <small>
              Illustrative search preview — actual rendering may differ
            </small>
            <p>{value.canonical_url || inherited.canonical_url}</p>
            <h3>
              {value.title
                ? global.title_template
                  ? global.title_template.replace("%s", value.title)
                  : value.title
                : global.site_title}
            </h3>
            <p>{value.meta_description || inherited.meta_description}</p>
            <small>Social sharing text</small>
            <h3>{value.og_title || inherited.og_title}</h3>
            <p>{value.og_description || inherited.og_description}</p>
          </div>
          <div className="admin-actions">
            <button className="primary" disabled={busy || !dirty}>
              {busy ? "Saving…" : "Save page SEO"}
            </button>
            <button type="button" disabled={busy} onClick={handleReset}>
              Restore global defaults
            </button>
            {dirty && <span>Unsaved changes</span>}
          </div>
        </fieldset>
      </form>
    </>
  );
}
export function PageSeoManager() {
  const { data, error, loading, reload } = useResource(load);
  return (
    <>
      <p className="admin-eyebrow">Website management</p>
      <h1>Page SEO</h1>
      <Notice error={error} />
      {error && <button onClick={reload}>Retry</button>}
      {loading ? (
        <Loading />
      ) : (
        data && <Editor pages={data.pages} global={data.global} />
      )}
    </>
  );
}
