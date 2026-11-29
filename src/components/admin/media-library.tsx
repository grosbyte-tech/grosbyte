"use client";
import { useCallback, useState } from "react";
import { media, validateImage } from "@/lib/api/media";
import type { Media } from "@/lib/api/types";
import { errorMessage } from "@/lib/api/client";
import { Loading, Notice, Pagination, useResource } from "./shared";
function MediaCard({
  item,
  select,
  reload,
}: {
  item: Media;
  select?: (item: Media) => void;
  reload: () => void;
}) {
  const [alt, setAlt] = useState(item.alt_text);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function action(remove: boolean) {
    if (
      remove &&
      !confirm(
        "Permanently delete this image? Referenced images must be unlinked first.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      if (remove) await media.remove(item.id);
      else await media.update(item.id, alt);
      setMessage("Alternative text saved.");
      reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <figure>
      {/* Remote Cloudinary delivery URLs are displayed without the Next image proxy. */}
      <a href={item.secure_url} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.secure_url} alt={item.alt_text} loading="lazy" />
      </a>
      <figcaption>
        {item.format.toUpperCase()} · {item.width} × {item.height} ·{" "}
        {(item.file_size / 1024).toFixed(1)} KiB
        <br />
        {new Date(item.created_at).toLocaleDateString()}
        <br />
        {item.public_id}
      </figcaption>
      {select ? (
        <button type="button" onClick={() => select(item)}>
          Select image
        </button>
      ) : (
        <>
          <label>
            Alternative text
            <input
              value={alt}
              maxLength={500}
              onChange={(e) => setAlt(e.target.value)}
            />
          </label>
          <div className="admin-actions">
            <button
              disabled={busy || alt === item.alt_text}
              onClick={() => action(false)}
            >
              Save alt text
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => action(true)}
            >
              Delete
            </button>
          </div>
        </>
      )}
      <Notice error={error} message={message} />
    </figure>
  );
}
export function MediaLibrary({
  select,
  allowUpload = !select,
}: {
  select?: (item: Media) => void;
  allowUpload?: boolean;
}) {
  const [page, setPage] = useState(1);
  const load = useCallback(() => media.list(page), [page]);
  const { data, error, loading, reload } = useResource(load);
  const [uploadError, setUploadError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const handleUpload: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = new FormData(form);
    const file = input.get("file") as File;
    setBusy(true);
    setUploadError("");
    setMessage("");
    try {
      await validateImage(file);
      await media.upload(file, String(input.get("alt_text")));
      form.reset();
      setPage(1);
      reload();
      setMessage("Image uploaded.");
    } catch (e) {
      setUploadError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Notice error={error || uploadError} message={message} />
      {error && (
        <button type="button" onClick={reload}>
          Retry
        </button>
      )}
      {allowUpload && (
        <form className="admin-card" onSubmit={handleUpload}>
          <h2>Upload an image</h2>
          <p>
            JPEG or PNG · Up to 5 MiB · Maximum 8192 pixels per side and 16
            million pixels total.
          </p>
          <div className="admin-form-grid">
            <label>
              Image
              <input
                name="file"
                type="file"
                accept="image/jpeg,image/png"
                required
              />
            </label>
            <label>
              Alternative text
              <input name="alt_text" maxLength={500} />
            </label>
          </div>
          <button className="primary" disabled={busy}>
            {busy ? "Uploading…" : "Upload image"}
          </button>
        </form>
      )}
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            {!data.items.length && (
              <p className="admin-card">No images in your library yet.</p>
            )}
            <div className="admin-media-grid">
              {data.items.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  select={select}
                  reload={reload}
                />
              ))}
            </div>
            <Pagination page={page} total={data.total} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
export function MediaPicker({
  label,
  value,
  onChange,
  allowUpload = false,
}: {
  allowUpload?: boolean;
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Media>();
  return (
    <div className="admin-picker">
      <p>
        <strong>{label}</strong>
      </p>
      <p>
        {value
          ? selected?.id === value
            ? selected.alt_text || selected.public_id
            : `Selected image: ${value}`
          : "Inherited / default image"}
      </p>
      <div className="admin-actions">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close library" : "Choose from media library"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)}>
            Use default
          </button>
        )}
      </div>
      {open && (
        <MediaLibrary
          allowUpload={allowUpload}
          select={(item) => {
            onChange(item.id);
            setSelected(item);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
