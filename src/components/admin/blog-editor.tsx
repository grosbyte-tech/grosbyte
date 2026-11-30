"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import {
  blogs,
  categories,
  emptyBlog,
  blogInput,
  validateBlog,
  type AdminBlog,
  type BlogInput,
  type Category,
} from "@/lib/api/blogs";
import { ApiError, errorMessage } from "@/lib/api/client";
import { Loading, Notice, useResource, useUnsaved } from "./shared";
import { MediaPicker } from "./media-library";
import { ArticleEditor } from "./article-editor";
import "@/components/editorial/editorial.css";
export function BlogEditor({ id }: { id?: string }) {
  const load = useCallback(async () => {
    const [post, choices] = await Promise.all([
      id ? blogs.get(id) : Promise.resolve(undefined),
      categories.list(),
    ]);
    return { post, choices };
  }, [id]);
  const { data, error, loading, reload } = useResource(load);
  if (loading) return <Loading />;
  if (error || !data)
    return (
      <>
        <Notice error={error} />
        <button onClick={reload}>Retry</button>
      </>
    );
  return <Editor key={id || "new"} post={data.post} choices={data.choices} />;
}
function Editor({ post, choices }: { post?: AdminBlog; choices: Category[] }) {
  const [saved, setSaved] = useState(post);
  const [form, setForm] = useState<BlogInput>(
    post ? blogInput(post) : emptyBlog,
  );
  const [initial, setInitial] = useState(form);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const dirty = JSON.stringify(initial) !== JSON.stringify(form);
  useUnsaved(dirty);
  function change<K extends keyof BlogInput>(key: K, value: BlogInput[K]) {
    setForm({ ...form, [key]: value });
  }
  async function save(publish = false) {
    if (publish && !confirm("Save changes and publish this article?")) return;
    if (
      !publish &&
      saved?.status === "published" &&
      !confirm("Save these changes to the live article?")
    )
      return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const input = {
        ...form,
        title: form.title.trim(),
        slug: form.slug.trim(),
        excerpt: form.excerpt.trim(),
      };
      validateBlog(input);
      const result = await blogs.save(input, saved?.id);
      setSaved(result);
      const canonical = blogInput(result);
      setInitial(canonical);
      setForm(canonical);
      setMessage("Blog saved.");
      if (!saved)
        window.history.replaceState(null, "", `/admin/blogs/${result.id}/edit`);
      if (publish) {
        const published = await blogs.status(result.id, true);
        setSaved(published);
        setMessage("Blog published.");
      }
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? "This slug is already in use. Choose another slug."
          : e instanceof ApiError && e.code === "invalid_media_reference"
            ? "A selected image no longer exists. Choose another image or clear its selection."
            : errorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }
  async function unpublish() {
    if (
      !saved ||
      !confirm(
        "Unpublish this article? It will no longer be publicly accessible. Unsaved edits will remain in this editor.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      setSaved(await blogs.status(saved.id, false));
      setMessage("Blog unpublished.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-title">
        <h1>{saved ? "Edit blog" : "Create blog"}</h1>
        <Link href="/admin/blogs">All blogs</Link>
      </div>
      <Notice error={error} message={message} />
      {!choices.length && (
        <p>
          Create a <Link href="/admin/categories">category</Link> before saving
          a blog.
        </p>
      )}
      <p>
        Status: {saved?.status || "draft"}
        {dirty ? " · Unsaved changes" : ""}
      </p>
      {saved && (
        <p>
          Published:{" "}
          {saved.published_at
            ? new Date(saved.published_at).toLocaleString()
            : "Never"}{" "}
          · Modified: {new Date(saved.updated_at).toLocaleString()}
        </p>
      )}
      {saved?.original_markdown && (
        <details className="admin-card">
          <summary>Original Markdown (read-only)</summary>
          <pre style={{ whiteSpace: "pre-wrap" }}>
            {saved.original_markdown}
          </pre>
        </details>
      )}
      <fieldset disabled={busy}>
        <div className="admin-card">
          <div className="admin-form-grid">
            {(["title", "slug"] as const).map((key) => (
              <label key={key}>
                {key === "title" ? "Title" : "Slug"}
                <input
                  required
                  maxLength={200}
                  value={form[key]}
                  onChange={(e) => change(key, e.target.value)}
                />
              </label>
            ))}
          </div>
          <label>
            Excerpt
            <textarea
              required
              maxLength={1000}
              value={form.excerpt}
              onChange={(e) => change("excerpt", e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              aria-label="Category"
              required
              value={form.category_id}
              onChange={(e) => change("category_id", e.target.value)}
            >
              <option value="">Select category</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => change("is_featured", e.target.checked)}
            />{" "}
            Featured article
          </label>
        </div>
        <ArticleEditor
          value={form}
          disabled={busy}
          onChange={(fields) =>
            setForm((current) => {
              const next = { ...current, ...fields };
              if (fields.content_format === "tiptap_json_v1")
                delete next.content;
              else delete next.content_json;
              return next;
            })
          }
        />
        <div className="admin-card">
          <MediaPicker
            allowUpload
            label="Cover image"
            value={form.cover_image_id}
            onChange={(value) => change("cover_image_id", value)}
          />
          <h2>Search and sharing</h2>
          <label>
            SEO title
            <input
              maxLength={200}
              value={form.seo_title}
              onChange={(e) => change("seo_title", e.target.value)}
            />
          </label>
          <label>
            SEO description
            <textarea
              maxLength={500}
              value={form.seo_description}
              onChange={(e) => change("seo_description", e.target.value)}
            />
          </label>
          <p>Leave SEO fields empty to inherit the backend defaults.</p>
          <MediaPicker
            allowUpload
            label="Open Graph image"
            value={form.og_image_id}
            onChange={(value) => change("og_image_id", value)}
          />
        </div>
        <div className="admin-actions">
          <button type="button" className="primary" onClick={() => save()}>
            {busy
              ? "Saving…"
              : saved?.status === "published"
                ? "Save changes"
                : "Save draft"}
          </button>
          {saved?.status === "published" ? (
            <button type="button" onClick={unpublish}>
              Unpublish
            </button>
          ) : (
            <button type="button" onClick={() => save(true)}>
              Save and publish
            </button>
          )}
        </div>
      </fieldset>
    </>
  );
}
