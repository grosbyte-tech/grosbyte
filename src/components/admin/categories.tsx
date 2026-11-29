"use client";
import { useState } from "react";
import { categories, type Category, type CategoryInput } from "@/lib/api/blogs";
import { ApiError, errorMessage } from "@/lib/api/client";
import { Loading, Notice, useResource, useUnsaved } from "./shared";
const empty: CategoryInput = { name: "", slug: "", description: "" };
export function Categories() {
  const { data, error, loading, reload } = useResource(categories.list);
  const [editing, setEditing] = useState<Category>();
  const [form, setForm] = useState(empty);
  const [initial, setInitial] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [message, setMessage] = useState("");
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  useUnsaved(dirty);
  function choose(item?: Category) {
    if (dirty && !confirm("Discard unsaved category changes?")) return;
    const value = item
      ? { name: item.name, slug: item.slug, description: item.description }
      : empty;
    setEditing(item);
    setForm(value);
    setInitial(value);
    setFailure("");
    setMessage("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailure("");
    setMessage("");
    try {
      const input = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
      };
      if (!input.name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.slug))
        throw new Error("Enter a name and lowercase hyphenated slug.");
      if (
        data?.some(
          (c) =>
            c.id !== editing?.id &&
            (c.name.toLowerCase() === input.name.toLowerCase() ||
              c.slug === input.slug),
        )
      )
        throw new Error("A category with this name or slug already exists.");
      await categories.save(input, editing?.id);
      setForm(empty);
      setInitial(empty);
      setEditing(undefined);
      setMessage("Category saved.");
      reload();
    } catch (e) {
      setFailure(
        e instanceof ApiError && e.status === 409
          ? "A category with this name or slug already exists."
          : errorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(item: Category) {
    if (
      !confirm(
        `Delete “${item.name}”? Categories used by any draft or published blog must be reassigned first.`,
      )
    )
      return;
    setBusy(true);
    setFailure("");
    try {
      await categories.remove(item.id);
      if (editing?.id === item.id) {
        setEditing(undefined);
        setForm(empty);
        setInitial(empty);
      }
      setMessage("Category deleted.");
      reload();
    } catch (e) {
      setFailure(
        e instanceof ApiError && e.status === 409
          ? "This category contains blogs. Reassign those blogs to another category before deleting it."
          : errorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Categories</h1>
      <Notice error={failure || error} message={message} />
      {error && <button onClick={reload}>Retry</button>}
      <form className="admin-card" onSubmit={save}>
        <h2>{editing ? "Edit category" : "Create category"}</h2>
        <fieldset disabled={busy}>
          <div className="admin-form-grid">
            {(["name", "slug"] as const).map((key) => (
              <label key={key}>
                {key === "name" ? "Name" : "Slug"}
                <input
                  required
                  maxLength={150}
                  pattern={
                    key === "slug" ? "[a-z0-9]+(-[a-z0-9]+)*" : undefined
                  }
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Description
            <textarea
              maxLength={1000}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <div className="admin-actions">
            <button className="primary">
              {busy ? "Saving…" : "Save category"}
            </button>
            {editing && (
              <button type="button" onClick={() => choose()}>
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {loading ? (
        <Loading />
      ) : (
        <div className="admin-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Description</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.slug}</td>
                  <td>{item.description}</td>
                  <td>
                    <div className="admin-actions">
                      <button disabled={busy} onClick={() => choose(item)}>
                        Edit
                      </button>
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => remove(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.length === 0 && <p>No categories yet.</p>}
        </div>
      )}
    </>
  );
}
