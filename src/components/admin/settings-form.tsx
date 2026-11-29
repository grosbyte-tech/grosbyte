"use client";
import { useState } from "react";
import { settings } from "@/lib/api/settings";
import type { Settings, SettingsInput } from "@/lib/api/types";
import { errorMessage } from "@/lib/api/client";
import { generalFields, seoFields } from "@/config/admin";
import {
  Loading,
  Notice,
  useResource,
  useUnsaved,
  changedFields,
} from "./shared";
import { MediaPicker } from "./media-library";
function Editor({ initial, seo }: { initial: Settings; seo: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(saved) !== JSON.stringify(value);
  useUnsaved(dirty);
  function update<K extends keyof SettingsInput>(
    key: K,
    next: SettingsInput[K],
  ) {
    setValue({ ...value, [key]: next });
    setMessage("");
  }
  const handleSave: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (
        seo &&
        value.title_template &&
        value.title_template.split("%s").length !== 2
      )
        throw new Error("Title template must contain exactly one %s.");
      const result = await settings.update(changedFields(saved, value));
      setSaved(result);
      setValue(result);
      setMessage(
        "Settings saved. Public pages refresh within five minutes after their next request.",
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="admin-card" onSubmit={handleSave}>
      <Notice error={error} message={message} />
      <fieldset disabled={busy}>
        <div className="admin-form-grid">
          {(seo ? seoFields : generalFields).map(([key, label, max]) => (
            <label key={key}>
              {label}
              {max === 500 ? (
                <textarea
                  value={value[key]}
                  maxLength={max}
                  onChange={(e) => update(key, e.target.value)}
                />
              ) : (
                <input
                  value={value[key]}
                  maxLength={max}
                  required={[
                    "website_name",
                    "company_name",
                    "site_title",
                    "canonical_site_url",
                    "default_locale",
                  ].includes(key)}
                  type={
                    key === "contact_email"
                      ? "email"
                      : key.endsWith("_url")
                        ? "url"
                        : "text"
                  }
                  pattern={
                    key === "default_locale" ? "[a-z]{2,3}_[A-Z]{2}" : undefined
                  }
                  onChange={(e) => update(key, e.target.value)}
                />
              )}
              {key === "title_template" && (
                <small>
                  Use exactly one %s, for example: %s | Grosbyte. Leave empty to
                  disable.
                </small>
              )}
              {key === "canonical_site_url" && (
                <small>HTTPS origin only, without a path.</small>
              )}
            </label>
          ))}
        </div>
        {seo && (
          <>
            <label>
              Twitter/X card
              <select
                value={value.twitter_card}
                onChange={(e) =>
                  update(
                    "twitter_card",
                    e.target.value as Settings["twitter_card"],
                  )
                }
              >
                <option value="summary">Summary</option>
                <option value="summary_large_image">
                  Summary with large image
                </option>
              </select>
            </label>
            {(["robots_index", "robots_follow"] as const).map((key) => (
              <label key={key}>
                <span>
                  <input
                    type="checkbox"
                    checked={value[key]}
                    onChange={(e) => update(key, e.target.checked)}
                  />{" "}
                  {key === "robots_index"
                    ? "Allow search indexing"
                    : "Allow following links"}
                </span>
              </label>
            ))}
            <MediaPicker
              label="Default Open Graph image"
              value={value.default_og_image_id}
              onChange={(id) => update("default_og_image_id", id)}
            />
            <MediaPicker
              label="Favicon"
              value={value.favicon_id}
              onChange={(id) => update("favicon_id", id)}
            />
            <MediaPicker
              label="Logo"
              value={value.logo_id}
              onChange={(id) => update("logo_id", id)}
            />
            <div className="admin-preview">
              <small>Illustrative search preview</small>
              <p>{value.canonical_site_url}</p>
              <h3>{value.site_title}</h3>
              <p>{value.meta_description}</p>
            </div>
          </>
        )}
        <div className="admin-actions">
          <button className="primary" disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            disabled={!dirty || busy}
            onClick={() => {
              if (confirm("Discard your unsaved changes?")) setValue(saved);
            }}
          >
            Discard changes
          </button>
          {dirty && <span>Unsaved changes</span>}
        </div>
      </fieldset>
    </form>
  );
}
export function SettingsForm({ seo = false }: { seo?: boolean }) {
  const { data, error, loading, reload } = useResource(settings.get);
  return (
    <>
      <p className="admin-eyebrow">Website management</p>
      <h1>{seo ? "Global SEO" : "General settings"}</h1>
      <p>
        {seo
          ? "Set the defaults inherited by your public pages."
          : "Manage the information visitors use to find and contact your business."}
      </p>
      <Notice error={error} />
      {error && <button onClick={reload}>Retry</button>}
      {loading ? <Loading /> : data && <Editor initial={data} seo={seo} />}
    </>
  );
}
